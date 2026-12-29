---
创建日期: 2026-12-29
更新时间: 2026-12-29
title: ToolSearchToolCallingAdvisor
标签:
  - spring-ai
  - advisor
---
# ToolSearchToolCallingAdvisor

> 作用是什么、如何使用、实现原理以及相关缺陷

## 引言

按需发现工具：不再一次性把全部工具定义发给模型，而是让模型先通过内置的 `toolSearchTool` 按自然语言描述搜索所需工具，再加载匹配到的工具定义并执行。主要流程如下：

![[diagrams/2026-12-29-ToolSearchToolCallingAdvisor流程图.svg]]

## 使用

```java
ChatClient client = chatClient.mutate()  
        .defaultSystem(LIVE_TEST_SYSTEM_PROMPT)  
        .defaultTools(new WeatherTools(), new OrderTools(), new TimeTools())  
        .defaultAdvisors(ToolSearchToolCallingAdvisor.builder()  
                .toolIndex(new RegexToolIndex())  
                .build(), recorder)  
        .build();
```

这样就可以使用动态工具搜索来注入工具了。

## 原理步骤

我们可以先来看看`ToolSearchToolCallingAdvisor`、`ToolSearchTool`、`ToolIndex`之间的关系，它们三者缺一不可。

![[diagrams/2026-12-29-ToolSearchToolCallingAdvisor-时序.svg|554]]

### 注册搜索工具

```java
protected ToolSearchToolCallingAdvisor(/**.....**/) {
    // ....
    this.toolSearchToolCallback = MethodToolCallbackProvider.builder()  
       .toolObjects(new ToolSearchTool(toolIndex, maxResults))  
       .build()  
       .getToolCallbacks()[0];
}
```

这一步较为重要，因为`ToolSearchToolCallingAdvisor`只负责组装、注册相关工具。搜索会进入到`ToolSearchTool`工具中并最终由`ToolIndex`负责。

### 初始化（initializeSession）

它主要负责建立缓存、失效多余缓存以及追加提示词

```java
private ChatClientRequest initializeSession(ChatClientRequest chatClientRequest) {  
    ToolCallingChatOptions toolOptions = (ToolCallingChatOptions) chatClientRequest.prompt().getOptions();  
  
    String sessionId = this.getSessionId(chatClientRequest.context());  
    
    // 根据缓存策略失效缓存，默认是 1000 个。超过 1000 个就会将多余的失效
    this.evictionStrategy.onAccess(sessionId).forEach(this::doEvict);  

	// 使用 ToolCallingManager 将工具定义转换为 ToolReference
	List<ToolReference> toolReferences = this.toolCallingManager  
       .resolveToolDefinitions(Objects.requireNonNull(toolOptions))  
       .stream()  
       .map(toolDef -> ToolReference.builder().toolName(toolDef.name()).summary(toolDef.description()).build())  
       .toList();  
  
	// 建立指纹，防止每次都新建缓存。toolIndex 去建立缓存
    String fingerprint = computeFingerprint(toolReferences);  
    this.indexedSessionFingerprints.compute(sessionId, (id, current) -> {  
       if (!fingerprint.equals(current)) {  
          this.toolIndex.clearIndex(id);  
          this.toolIndex.indexTools(id, toolReferences);  
       }  
       return fingerprint;  
    });  
    // 根据工具名称来映射工具
    ConcurrentHashMap<String, ToolCallback> cachedResolvedToolCallbacks = new ConcurrentHashMap<>();  
    if (!CollectionUtils.isEmpty(toolOptions.getToolCallbacks())) {  
       toolOptions.getToolCallbacks()  
          .forEach(tc -> cachedResolvedToolCallbacks.putIfAbsent(tc.getToolDefinition().name(), tc));  
    }
    
    // 设置上下文给到后续的回调方法使用
    chatClientRequest.context()
	    .put(CACHED_TOOL_CALLBACKS_KEY, cachedResolvedToolCallbacks);
	chatClientRequest.context()
	    .put(ToolSearchTool.TOOL_SEARCH_TOOL_SESSION_ID_KEY, sessionId);  
	
	// 追加提示词, 如果用户填写了就使用用户的，否则就使用默认的。
    return chatClientRequest.mutate()  
       .prompt(chatClientRequest.prompt()  
          .copy()  
          .augmentSystemMessage(systemMessage -> systemMessage.copy()  
             .mutate()
             .text(systemMessage.getText() + this.systemMessageSuffix)  
             .build()))  
       .build();  
}
```

提示词会默认从工具自带的文件中获取`DEFAULT_SYSTEM_PROMPT_SUFFIX.md`，内容为：

```md
You have access to a special tool called `toolSearchTool` that allows you to discover relevant tools on-demand. When you need to perform an action but don't see an appropriate tool in your current context, use `toolSearchTool` to search for it.
```

### 组装工具（prepareIteration）

进行工具组装，并将工具放入到请求中

```java
private ChatClientRequest prepareIteration(ChatClientRequest chatClientRequest) {  
    ToolCallingChatOptions toolOptions = Objects  
       .requireNonNull((ToolCallingChatOptions) chatClientRequest.prompt().getOptions());  
  
	// 缓存搜索的工具
    Set<ToolCallback> selectedToolCallbacks = new HashSet<>(List.of(this.toolSearchToolCallback));  
	
	// initializeSession 阶段设置的工具
    var cachedToolCallbacks = (Map<String, ToolCallback>) chatClientRequest.context()  
       .get(CACHED_TOOL_CALLBACKS_KEY);  
  
    if (cachedToolCallbacks != null) {
		// extractToolNameReferences 方法较为重要，它会解析上一轮工具调用是否存在“搜索工具”的返回，存在就会解析返回的名称去 cachedToolCallbacks 集合搜索工具
       this.extractToolNameReferences(chatClientRequest.prompt()
	       .getInstructions()).forEach(toolName -> {
		       if (cachedToolCallbacks.containsKey(toolName)) {  
        selectedToolCallbacks.add(cachedToolCallbacks.get(toolName));  
          }  
       });  
    }  
  
	// 新建工具参数，将搜索过的工具集合 + 会话独有工具加入
    ToolCallingChatOptions toolOptionsCopy = ((ToolCallingChatOptions.Builder<?>) toolOptions.mutate())  
       .toolCallbacks(new ArrayList<>(selectedToolCallbacks))  
       .toolContext(ToolSearchTool.TOOL_SEARCH_TOOL_SESSION_ID_KEY,  
             Objects.requireNonNull(  
                   chatClientRequest.context()
                   .get(ToolSearchTool
                   .TOOL_SEARCH_TOOL_SESSION_ID_KEY))).build();
  
    return chatClientRequest.mutate()  
       .prompt(chatClientRequest
	       .prompt().mutate().chatOptions(toolOptionsCopy).build())  
       .build();  
}
```

#### extractToolNameReferences

```java
private List<String> extractToolNameReferences(List<Message> messages) {
       List<List<ToolResponse>> toolSearchResponsesPerTurn = messages.stream()
       .filter(m -> m.getMessageType() == MessageType.TOOL)  
       .map(m -> ((ToolResponseMessage) m).getResponses()  
          .stream()
          // 过滤`ToolSearchTool`工具的返回，防止处理到其他的工具返回
          .filter(r -> r.name().equalsIgnoreCase(this.toolSearchToolCallback.getToolDefinition().name()))  
          .toList())  
       .filter(responses -> !responses.isEmpty())  
       .toList();  
  
    if (toolSearchResponsesPerTurn.isEmpty()) {  
       return List.of();  
    }
    // ... 其他就是组装数据进行返回的 
}
```

## 当前缺陷：动态注入工具导致提示词缓存失效

GitHub issue [#7381](https://github.com/spring-projects/spring-ai/issues/7381) 讨论了这个缺陷：`ToolSearchToolCallingAdvisor` 在搜索到新工具后会改写顶层 `tools` 数组（例如从 `[toolSearchTool]` 变成 `[get_weather, toolSearchTool]`）。Prompt Cache 匹配的是请求前缀，而工具定义位于前缀最前面，因此从 `tools` 段开始的内容都会变化，后面的 system/developer 消息和多轮历史无法继续复用缓存，在多轮 agent 场景中会明显放大缓存重建成本。[^1]

**所以除非必要，不要轻易使用此工具**。

[^1]: https://developers.openai.com/zh-Hans/api/docs/guides/prompt-caching
[^2]: https://github.com/spring-projects/spring-ai/issues/7381
