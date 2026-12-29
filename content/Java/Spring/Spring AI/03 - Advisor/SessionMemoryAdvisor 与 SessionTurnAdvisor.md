---
创建日期: 2026-12-29
更新时间: 2026-12-29
title: SessionMemoryAdvisor
标签:
  - spring-ai
  - advisor
---

# SessionMemoryAdvisor 与 SessionTurnAdvisor

## 引言

在一个 Agent 中需要存在上下文以及上下文压缩机制，否则多轮对话之后一定会到达上下文限制，所以这套机制是必不可少的。

- `SessionMemoryAdvisor`：负责**记忆读写**。每次模型调用（位于工具循环内）从会话中加载历史视图并拼入提示词，同时把本轮的用户消息、工具结果和模型回复追加回会话。
- `SessionTurnAdvisor`：负责**轮次边界与压缩触发**。每次 `ChatClient` 调用（一轮对话，位于工具循环外）负责会话创建、补齐未应答的工具调用、补存 `returnDirect` / 工具调用超限的结果，并委托 `SessionService` 进行上下文压缩。
- `SessionService`：会话数据的统一入口，向下委托 `SessionRepository`（如 `InMemorySessionRepository`）读写**追加式事件日志**，压缩本身也是往日志追加一个 `COMPACTION` 边界事件和合成的摘要事件。

## 关系与数据流转

三者关系与数据流转见下图：

![[diagrams/2026-12-29-SessionAdvisor数据流转与关系.svg|560]]

## 使用

### 引入依赖

```xml
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-session-advisor</artifactId>
</dependency>
```

### 组合使用

实际项目通常通过 `SessionAdvisors` 把 `SessionTurnAdvisor` 和 `SessionMemoryAdvisor` 一起装配：

```java
// 必须要创建此类，创建、读取、压缩会话都会进入此类
SessionService sessionService = DefaultSessionService.builder()
        .sessionRepository(InMemorySessionRepository.builder().build())
        .build();

ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionAdvisors.builder(sessionService)
                // 可选：配置会话压缩（trigger 和 strategy 必须成对设置）
                .compaction(
                        new TurnCountTrigger(20),
                        WindowCompactionStrategy.builder()
                                .lastTurns(10)
                                .build())
                .build())
        .build();

String sessionId = "session-1";
String answer = chatClient.prompt("我叫小明")
        .advisors(SessionAdvisors.session(sessionId))
        .call()
        .content();
```

### 单独使用

只使用 `SessionMemoryAdvisor` 时，它自己会 `findOrCreate` 会话，也负责历史读写，但没有压缩，也不会补齐未应答工具调用：

```java
ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionMemoryAdvisor.builder(sessionService).build())
        .build();

chatClient.prompt("我叫小明")
        .advisors(a -> a.param(SessionMemoryAdvisor.SESSION_ID_CONTEXT_KEY, sessionId))
        .call()
        .content();
```

只使用 `SessionTurnAdvisor` 时，它只负责创建会话、处理轮次边界与压缩，**自身不保存对话历史**：

```java
ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionTurnAdvisor.builder(sessionService).build())
        .build();
```

因此，如果既要历史记忆又要压缩，请使用 `SessionAdvisors.builder(...)` 组合装配。

### 过滤器配置

**读取侧（`EventFilter`）**：控制哪些会话事件会被拼进下一次模型的提示词。

```java
ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionAdvisors.builder(sessionService)
                .memory(memory -> memory.eventFilter(
                        EventFilter.active().toBuilder()
                                .lastN(10)
                                .build()))
                .build())
        .build();
```

- `EventFilter.lastN(n)` 读取最近 N 个事件，并自动向前对齐到轮次开始，避免把一轮对话从中间切开。

**写入侧（`MessageFilter`）**：控制哪些消息需要持久化到会话。默认是 `MessageFilter.skipEmptyMessages()`，会跳过没有文本、没有工具调用、没有媒体的空助手消息。

```java
ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionAdvisors.builder(sessionService)
                .memory(memory -> memory.messageFilter(
                        MessageFilter.containsText("记")
                                .and(MessageFilter.skipEmptyMessages())))
                .build())
        .build();
```

过滤只影响**是否写入会话**，不影响当前这一次发给模型的实际 prompt；被拒绝的消息下一轮不会再出现。

### 压缩配置（Compaction）

触发器和策略通过 `SessionAdvisors.Builder.compaction(trigger, strategy)` 成对配置：

```java
SessionAdvisors.builder(sessionService)
        .compaction(
                new TurnCountTrigger(20),
                WindowCompactionStrategy.builder()
                        .lastTurns(10)
                        .summarizer(request -> List.of(
                                new UserMessage("[历史摘要] 之前对话的要点"),
                                new AssistantMessage("好的，已了解")))
                        .build())
        .asyncCompaction(true)
        .build();
```

可用的内置实现：

| 类                                                  | 作用                                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `TurnCountTrigger(maxTurns)`                       | 当前视图中非合成的用户轮数 `> maxTurns` 时触发压缩                                                   |
| `TokenCountTrigger.builder().threshold(n).build()` | 当前视图估算 token 数 `>= threshold` 时触发压缩                                                |
| `WindowCompactionStrategy`                         | 按 `lastEvents(n)`、`lastTurns(n)` 或 `tokenBudget(n)` 保留窗口，可配 `CompactionSummarizer` |
| `CompactionSummarizer`                             | 函数式接口，把被覆盖的消息压缩成摘要消息；返回空列表表示放弃本次压缩、视图不变                                            |

### 让会话工具拿到 sessionId

`SessionRecallTools` 提供 `conversation_search` 工具，可以在压缩后从完整日志中按关键词检索历史。它需要从 `ToolContext` 中读取 `sessionId`：

```java
ChatClient chatClient = ChatClient.builder(chatModel)
        .defaultAdvisors(SessionAdvisors.builder(sessionService)
                // 把 sessionId 放进每次模型调用的 toolContext，所有工具都能看到
                .sessionIdInToolContext(true)
                .build())
        .defaultTools(SessionRecallTools.builder(sessionService).build())
        .build();
```