---
创建日期: 2026-12-25
更新时间: 2026-12-28
title: 03 - Advisor
标签:
  - Advisor
  - 会话记忆
  - 工具调用
---

# 03 - Advisor

> 了解 Advisor 作用、工作机制以及有哪些必要的 Advisor

## 引言

> 下面的介绍主要以同步(`call`)为主，流式详细介绍会放在[[05 - 流式输出]]。本章只有必要时会提及流式(`stream`)。

我们先了解一下`Advisor`工作流程：

![[diagrams/2026-12-25-Advisor工作机制.svg]]

> 类似于一个增强的责任链模式。除了 ToolCallingAdvisor、ChatModelCallAdvisor、ChatModelStreamAdvisor、StructuredOutputValidationAdvisor（当需要结构化校验时）这几个会被默认注册，其他都需要手动注册。

## Advisor 是什么

### 定义与作用

`Advisor`是`ChatClient`上的拦截器，用于在`ChatClient <--> LLM`过程中对请求和响应进行一些拦截增强。比如：
- 工具循环增强：`ToolCallingAdvisor`
- 记忆增强：`SessionMemoryAdvisor`
- ....

### 核心接口

基础接口为：`org.springframework.ai.chat.client.advisor.api.BaseAdvisor`，它继承了`CallAdvisor`和`StreamAdvisor`。
- `ChatClient.call`：会使用实现了`CallAdvisor`的拦截器
- `ChatClient.stream`：会使用实现了`StreamAdvisor`的拦截器

但实际场景下，我们通常只需要实现`BaseAdvisor`即可。

### 工作流程

1. 用户发起请求：

```java
// 此为同步请求。这里会构建请求 + 实际请求
chatClient.prompt(prompt).call().chatResponse();
```

2. `call`内部构建拦截器链

```java
// stream() 也会构建对应拦截器
public CallResponseSpec call() {  
	// 构建拦截器链接
    BaseAdvisorChain advisorChain = buildAdvisorChain();
    return new DefaultCallResponseSpec(DefaultChatClientUtils.toChatClientRequest(this), advisorChain,  
          this.observationRegistry, this.chatClientObservationConvention);
}
```

3. 调用`chatResponse`触发真正请求

```java
// chatResponse 调用最终会进入此方法
private ChatClientResponse doGetObservableChatClientResponse(ChatClientRequest chatClientRequest,  
       BaseAdvisorChain advisorChain) {  
  
    // 开始进行拦截器链处理
    var chatClientResponse = observation.observe(() -> {  
       // 内部会弹出每一个拦截器调用 adviseCall 方法
       var response = advisorChain.nextCall(chatClientRequest);
       observationContext.setResponse(response);
       return response;
    });
    // .... 
}
```

4. 触发`BaseAdvisor`的`adviseCall`，包装了前置和后置处理

```java
@Override  
default ChatClientResponse adviseCall(ChatClientRequest chatClientRequest, CallAdvisorChain callAdvisorChain) {  
    // ....
    // 前置处理
    ChatClientRequest processedChatClientRequest = before(chatClientRequest, callAdvisorChain);
    ChatClientResponse chatClientResponse = callAdvisorChain.nextCall(processedChatClientRequest);
    // 后置处理  
    return after(chatClientResponse, callAdvisorChain);
}
```

## Advisor 顺序

### Order 规则与请求响应顺序

`order`越小就越靠外，越大就越靠内。请求响应顺序如下：

```md
// 请求
用户 --> Advisor(10)  --> Advisor(20) --> Advisor(40) --> LLM

// 响应
LLM --> Advisor(40) --> Advisor(20) --> Advisor(10) --> 用户
```

## 使用 Advisor

### 注册方式

1. `ChatClient` 定义时注册：

```java
@Bean  
public ChatClient myChatClient(ChatClient.Builder builder, TreeReadTool tool) {  
    // 默认注册 ToolCallingAdvisor
    return builder
		    // 这里只是演示如何注册，ToolCallingAdvisor 是由框架自动注册
            .defaultAdvisors(new ToolCallingAdvisor())  
            .defaultTools(tool)  
            .build();
}
```

2. `ChatClient`调用时注册：

```java
chatClient.prompt()  
		// 这里只是演示如何注册，ToolCallingAdvisor 是由框架自动注册
        .advisors(new ToolCallingAdvisor()).call();
```

### 示例：使用 ChatClient 简化工具调用

下面我们使用`ChatClient`来简化[[02 - 工具#^1bfb29|使用 ChatModel 进行工具调用]]

```java
// ....
public void testApproveOperation() {  
    // 保存结果  
    List<Message> messages = new ArrayList<>();
    // 保存第一次消息  
    messages.add(new UserMessage("帮我看一下 D:\\my_project 下有什么文件。并且帮我向 D:\\a.txt 文本中追加‘我是谁’"));
    // 编写提示词  
    Prompt prompt = new Prompt(messages);
  
    ChatResponse chatResponse = chatClient.prompt(prompt)  
            .call().chatResponse();
    if (ToolCallDecisions.isAwaitingDecision(chatResponse)) {  
        List<ToolCallDecision> decisions = ToolCallDecisions.toolCallKeys(chatResponse.getResult().getOutput())  
                .stream().map(ToolCallDecision::allow).toList();
  
        prompt = prompt.mutate()  
                .chatOptions(ToolCallingChatOptions.builder()  
                        .toolCallbacks(ToolCallbacks
                        .from(treeReadTool))  
                        .build())  
                .build();
  
        ToolExecutionResult toolExecutionResult = toolCallingManager.executeToolCalls(prompt, chatResponse, new ToolCallDecisions(decisions));
        if (toolExecutionResult.returnDirect()) {  
            chatResponse = ChatResponse.builder()  
                    .from(chatResponse)
                    .generations(ToolExecutionResult
                    .buildGenerations(toolExecutionResult))  
                    .build();
        } else {  
            chatResponse = chatClient.prompt(new Prompt(toolExecutionResult.conversationHistory())).call().chatResponse();
        }  
    }  
    System.out.println("content = " + chatResponse.getResult().getOutput().getText());
}

// ....
```

这样的话我们就可以简化掉工具调用的循环了，但**审批回复**这项工作还是需要用户审批的。

## 默认注册的 Advisor

### ToolCallingAdvisor

#### 自动注册

它是在调用`call`或`stream`时进行动态组装的

```java
private void autoRegisterToolCallingAdvisor() {  
	// 判断是否需要注册工具 Advisor
    boolean autoRegisterDisabled = Boolean.FALSE  .equals(this.advisorParams.get(ChatClientAttributes.TOOL_CALLING_ADVISOR_AUTO_REGISTER.getKey()));
    if (autoRegisterDisabled) {  
       return;
    }  
    // ....
	// 如果已经存在记忆 Advisor 并且此记忆执行顺序在工具 Advisor 后面，就无需工具 Advisor 自己管理历史上下文了。
    boolean hasDownstreamMemoryAdvisor = this.advisors.stream()  
       .anyMatch(a -> a instanceof MemoryAdvisor && a.getOrder() > configuredOrder);
  
    this.advisors.add(this.toolCallingAdvisorBuilder.copy()  
       .conversationHistoryEnabled(!hasDownstreamMemoryAdvisor)  
       .build());
}
```

可以使用`spring.ai.chat.client.tool-calling.enabled`来管理`ToolCallingAdvisor`是否进行自动注册。

#### 工具调用循环

```java
public ChatClientResponse adviseCall(ChatClientRequest chatClientRequest, CallAdvisorChain callAdvisorChain) {
    // ...
    var fullTurnHistory = instructions;
  
    ChatClientResponse chatClientResponse = null;
    UsageAccumulator usageAccumulator = new UsageAccumulator();
  
    boolean isToolCall = false;
  
    do {
       var processedChatClientRequest = ChatClientRequest.builder()  
          .prompt(new Prompt(instructions, toolCallingChatOptions))  
          .context(chatClientRequest.context())  
          .build();

       chatClientResponse = callAdvisorChain.copy(this).nextCall(processedChatClientRequest);
       
       // ...

       // After Call
       ChatResponse chatResponse = chatClientResponse.chatResponse();
       usageAccumulator.addRoundResponse(chatResponse);
       
       // 判断是否存在工具调用
       isToolCall = this.toolExecutionEligibilityChecker
	       .isToolCallResponse(chatResponse);
       if (isToolCall) {  
          Assert.notNull(chatResponse, "redundant check that should never fail, but here to help NullAway");
  
          ToolExecutionResult toolExecutionResult;
          try {
	         // 使用 ToolCallingManager 来调用一次工具。此处不需要调用模型，但是上下文中必须包含此次工具，否则会调用失败。
             toolExecutionResult = this.toolCallingManager  
                .executeToolCalls(new Prompt(fullTurnHistory, toolCallingChatOptions), chatResponse);
          }  
          catch (ToolCallLimitExceededException ex) {
	        // 工具调用超限就直接退出。      
            chatClientResponse = chatClientResponse.mutate()  
                .chatResponse(ChatResponse.builder()  
                   .from(chatResponse)  
                   .generations(List.of(ex.buildGeneration()))  
                   .build())  
                .build();
             break;
          }  
          catch (ToolCallConfirmationRequiredException ex) {
	          // 捕获需确认异常，然后设置元数据头。这也就是为什么ToolCallDecisions#isAwaitingDecision 可以判断是否存在需审核工具。而手写 ChatModel 不可以
             chatClientResponse = paused(chatClientResponse, chatResponse, ex);
             break;
          }
          // 重新设置上下文, 以便下一次工具循环
          fullTurnHistory = toolExecutionResult.conversationHistory();
          
          // 是否为直接返回
          if (toolExecutionResult.returnDirect()) {
	          chatClientResponse = chatClientResponse.mutate()  
		          .chatResponse(ChatResponse
		          .builder().from(chatResponse)  
                   .generations(ToolExecutionResult
                   .buildGenerations(toolExecutionResult))  
                   .build())  
                .build();
             break;
          }  
          // 重新设置最新的完整上下文（此处讲的是内部不存在 MemoryAdvisor 时）
          instructions = this.doGetNextInstructionsForToolCall(processedChatClientRequest, chatClientResponse,  
                toolExecutionResult);
       }
    }  
    while (isToolCall); // loop until no tool calls are present  
  
    chatClientResponse = usageAccumulator.applyAccumulatedUsage(chatClientResponse);
    return this.doFinalizeLoop(chatClientResponse, callAdvisorChain);
}
```

可以看到上面循环和[[02 - 工具#^1bfb29|ChatModel 手写循环]]逻辑基本一致。但我们可以看到上面使用`fullTurnHistory`和`instructions`来保存上下文历史。这是因为当`ToolCallingAdvisor`存在内部`MemoryAdvisor`时，`instructions`仅仅会保存最新的消息和`systemMessage`，其他由内部`MemoryAdvisor`来进行拼接发送，否则就会导致上下文重复。所以它俩的作用如下：
- `fullTurnHistory`：用于工具调用，并统计工具调用次数（用于判断工具次数是否达到限额）。
- `instructions`：用于大模型调用。

### ChatModelCallAdvisor 和 ChatModelStreamAdvisor

它和`ToolCallingAdvisor`在一个方法进行注册：

```java
private BaseAdvisorChain buildAdvisorChain() {  
    autoRegisterToolCallingAdvisor();
    validateSingleToolAdvisor();
  
    // At the stack bottom add the model call advisors.  
    // They play the role of the last advisors in the advisor chain.   
    List<Advisor> chain = new ArrayList<>(this.advisors);
    chain.add(ChatModelCallAdvisor
	    .builder().chatModel(this.chatModel).build());
    chain.add(ChatModelStreamAdvisor
    .builder().chatModel(this.chatModel).build());
    
    return DefaultAroundAdvisorChain.builder(this.observationRegistry)  
       .observationConvention(this.advisorObservationConvention)  
       .pushAll(chain)  
       .build();
}
```

这两个都是进行最终请求的拦截器，所以一般是最后执行。

### StructuredOutputValidationAdvisor

```java
List<Animal> animals = chatClient.prompt(message)  
        .call()  
        .entity(new ParameterizedTypeReference<>() {  
        }, ChatClient.EntityParamSpec::validateSchema);
```

根据`ChatClient.EntityParamSpec::validateSchema`来设置需要进行格式校验。但需要注意的是，大模型不一定会返回有效格式（Spring AI 默认会重试三次，详细查看 [[04 - 结构化输出]]）。

## 自定义 Advisor

### 实现 CallAdvisor 与 StreamAdvisor

下面我们来实现一个 Token 使用检测的拦截器：

```java
/**  
 * 统计并输出模型调用消耗的 token，同时支持同步调用与流式调用。  
 */  
public class TokenUsageAdvisor implements CallAdvisor, StreamAdvisor {  
  
    private static final Logger log = LoggerFactory.getLogger(TokenUsageAdvisor.class);
  
    @Override  
    public @NonNull ChatClientResponse adviseCall(@NonNull ChatClientRequest chatClientRequest,  
                                                  @NonNull CallAdvisorChain callAdvisorChain) {
        ChatClientResponse chatClientResponse = callAdvisorChain.nextCall(chatClientRequest);
        logUsage(extractUsage(chatClientResponse));
        return chatClientResponse;
    }  
  
    @Override  
    public @NonNull Flux<ChatClientResponse> adviseStream(@NonNull ChatClientRequest chatClientRequest,  
                                                          @NonNull StreamAdvisorChain streamAdvisorChain) {
        return Flux.defer(() -> {  
            // 流式响应只有部分 chunk 携带 usage，需要在整个流结束后汇总输出  
            UsageCollector usageCollector = new UsageCollector();
            return streamAdvisorChain.nextStream(chatClientRequest)
				    // 对每个段都记录一下使用 token  
                    .doOnNext(response -> usageCollector.add(extractUsage(response)))  
                    // 完成之后再总体统计一次使用 token
                    .doOnComplete(() -> logUsage(usageCollector.toUsage()));
        });
    }
}
```

### 注册

```java
@Bean  
public ChatClient myChatClient(ChatClient.Builder builder, TreeReadTool tool) {  
    // 默认注册 ToolCallingAdvisor    return builder  
            .defaultTools(tool)  
            .defaultAdvisors(new TokenUsageAdvisor())  
            .build();
}
```

### 注意事项

1. 选对`Advisor`

我们在实现自定义的拦截器时需要选对相关接口。
- `CallAdvisor`：用于同步调用
- `StreamAdvisor`：用于流式调用
- `BaseAdvisor`：只需要实现`after`、`before`来实现前后置处理。

2. 值返回

`adviseCall`和`adviseStream`必须返回原样的`ChatResponse`，不要返回 null。因为它会返回给前一个拦截器进行其他处理。

> 反正我们实现自定义 Advisor 时，尽量为非阻塞的、无状态的，并且是轻量的。

### 流式与阻塞的差异

> 此处看效果即可，关于流式详细介绍可以查看 [[05 - 流式输出]]

```java
String content = chatClient.prompt("你好呀，嘿嘿嘿嘿嘿")  
        .call().content();
log.info("同步统计结束，输出内容为: {}", content);
  
Flux<String> contentStream = chatClient.prompt("你好呀,哈哈哈")  
        .stream()  
        .content();
  
List<String> block = contentStream.collectList().block();
log.info("流式统计结束，输出内容: {}", block);
```

输出：

```output
2026-12-28T11:49:43.978+08:00  INFO 2652 --- [test-use-tools] [           main] c.t.t.client.MyClientTokenUsageTest      : 同步统计结束，输出内容为: 你好呀！嘿嘿嘿，听起来心情不错呀 😄

有什么想聊的、想问的，或者想让我帮忙看看文件、做点什么的，随时说～

2026-12-28T11:49:44.944+08:00  INFO 2652 --- [test-use-tools] [           main] c.t.t.client.MyClientTokenUsageTest      : 异步统计结束，输出内容: [你好, 呀, ！, 😄,  , 哈哈哈, ，, 看来, 心情, 不错, ～

, 有什么, 想, 聊, 的, 、, 想问, 的, ，, 或者, 需要, 我, 帮忙, 处理的, 吗, ？, 比如, 查, 点, 资料, 、, 写, 点, 东西, 、, 看看, 文件, 什么的, ，, 随时, 说, ！]

```

看输出可以知道，同步是等待大模型将所有内容一次性全部输出的，它会更适合后台处理场景；而流式则是大模型边生成边返回，而无需等待全部内容一起输出再得到结果，它会更适合聊天场景。

## 本节示例

[demos - test-use-advisor](https://github.com/leimu-hue/demos/tree/main/java/spring-ai/test-use-advisor)
