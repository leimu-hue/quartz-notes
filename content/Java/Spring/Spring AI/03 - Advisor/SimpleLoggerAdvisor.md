---
创建日期: 2026-12-29
更新时间: 2026-12-29
title: SimpleLoggerAdvisor
标签:
  - spring-ai
  - advisor
---
# SimpleLoggerAdvisor

## 引言

调试用日志 Advisor：在请求发往模型前和模型响应返回后记录请求与响应内容，便于排查交互问题。

## 使用

配置：

```yaml
logging:  
  level:  
    org:  
      springframework:  
        ai:  
          chat:  
            client:  
              advisor: DEBUG
```

代码：

```java
String content = chatClient.prompt("哈哈哈，我想测试一下")  
        .advisors(new SimpleLoggerAdvisor())  
        .call().content();  
System.out.println(content);
```

输出：

```java
o.s.a.c.c.advisor.SimpleLoggerAdvisor    : request: ChatClientRequest[prompt=Prompt{messages=[UserMessage{content='哈哈哈，我想测试一下', parts=[TextPart[text=哈哈哈，我想测试一下, payload=null, attributes={}]], metadata={messageType=USER}, messageType=USER}], modelOptions=org.springframework.ai.openai.OpenAiChatOptions@2ac927e6}, context={}]
2026-12-29T09:48:35.153+08:00 DEBUG 10536 --- [test-use-other-advisors] [           main] o.s.a.c.c.advisor.SimpleLoggerAdvisor    : response: {
  "metadata" : {
    "empty" : false,
    "id" : "d3cdeb2e-c5b6-44c0-b0aa-b3645f2e1664",
    "model" : "deepseek-flash",
    "promptMetadata" : [ ],
    "rateLimit" : {
      "requestsLimit" : 0,
      "requestsRemaining" : 0,
      "requestsReset" : "PT0S",
      "tokensLimit" : 0,
      "tokensRemaining" : 0,
      "tokensReset" : "PT0S"
    },
    "usage" : {
      "promptTokens" : 35,
      "completionTokens" : 240,
      "totalTokens" : 275,
      "cacheReadInputTokens" : 0,
      "nativeUsage" : {
        "completion_tokens" : 240,
        "prompt_tokens" : 35,
        "total_tokens" : 275,
        "completion_tokens_details" : {
          "reasoning_tokens" : 95,
          "valid" : true,
          "safety_tokens" : 0
        },
        "prompt_tokens_details" : {
          "cached_tokens" : 0,
          "valid" : true
        },
        "valid" : true,
        "prompt_cache_hit_tokens" : 0,
        "prompt_cache_miss_tokens" : 35
      }
    }
  },
  "result" : {
    "metadata" : {
      "contentFilters" : [ ],
      "empty" : true,
      "finishReason" : "STOP",
      "finishReasonCategory" : "COMPLETED"
    },
    "output" : {
      "media" : [ ],
      "messageType" : "ASSISTANT",
      "metadata" : {
        "role" : "assistant",
        "messageType" : "ASSISTANT",
        "finishReason" : "STOP",
        "refusal" : "",
        "annotations" : [ { } ],
        "index" : 0,
        "id" : "d3cdeb2e-c5b6-44c0-b0aa-b3645f2e1664",
        "reasoningContent" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。"
      },
      "parts" : [ {
        "type" : "reasoning",
        "text" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。",
        "summary" : null,
        "payload" : null,
        "attributes" : { }
      }, {
        "type" : "text",
        "text" : "哈哈哈，没问题！测试成功的话记得给我发个“通过”证书哦～ 😄 你想测试哪方面呢？比如：\n\n1. **逻辑推理**：出个谜题或数学题考考我？\n2. **知识问答**：随便问个冷知识或专业问题？\n3. **创意生成**：让我写段故事、诗或者编个段子？\n4. **实用建议**：需要帮忙规划旅行、写邮件或解决生活问题？\n5. **闲聊模式**：纯粹想看看我会不会接梗、讲笑话？\n\n或者你直接抛问题/任务过来，我随时接招！ (๑•̀ㅂ•́)و✧",
        "payload" : null,
        "attributes" : { }
      } ],
      "reasoning" : [ {
        "type" : "reasoning",
        "text" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。",
        "summary" : null,
        "payload" : null,
        "attributes" : { }
      } ],
      "text" : "哈哈哈，没问题！测试成功的话记得给我发个“通过”证书哦～ 😄 你想测试哪方面呢？比如：\n\n1. **逻辑推理**：出个谜题或数学题考考我？\n2. **知识问答**：随便问个冷知识或专业问题？\n3. **创意生成**：让我写段故事、诗或者编个段子？\n4. **实用建议**：需要帮忙规划旅行、写邮件或解决生活问题？\n5. **闲聊模式**：纯粹想看看我会不会接梗、讲笑话？\n\n或者你直接抛问题/任务过来，我随时接招！ (๑•̀ㅂ•́)و✧",
      "toolCalls" : [ ]
    }
  },
  "results" : [ {
    "metadata" : {
      "contentFilters" : [ ],
      "empty" : true,
      "finishReason" : "STOP",
      "finishReasonCategory" : "COMPLETED"
    },
    "output" : {
      "media" : [ ],
      "messageType" : "ASSISTANT",
      "metadata" : {
        "role" : "assistant",
        "messageType" : "ASSISTANT",
        "finishReason" : "STOP",
        "refusal" : "",
        "annotations" : [ { } ],
        "index" : 0,
        "id" : "d3cdeb2e-c5b6-44c0-b0aa-b3645f2e1664",
        "reasoningContent" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。"
      },
      "parts" : [ {
        "type" : "reasoning",
        "text" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。",
        "summary" : null,
        "payload" : null,
        "attributes" : { }
      }, {
        "type" : "text",
        "text" : "哈哈哈，没问题！测试成功的话记得给我发个“通过”证书哦～ 😄 你想测试哪方面呢？比如：\n\n1. **逻辑推理**：出个谜题或数学题考考我？\n2. **知识问答**：随便问个冷知识或专业问题？\n3. **创意生成**：让我写段故事、诗或者编个段子？\n4. **实用建议**：需要帮忙规划旅行、写邮件或解决生活问题？\n5. **闲聊模式**：纯粹想看看我会不会接梗、讲笑话？\n\n或者你直接抛问题/任务过来，我随时接招！ (๑•̀ㅂ•́)و✧",
        "payload" : null,
        "attributes" : { }
      } ],
      "reasoning" : [ {
        "type" : "reasoning",
        "text" : "哦，用户只是简单说想测试一下，没有具体说明测试什么。这种情况下需要主动引导用户明确需求，避免回应过于笼统。可以用开放式的提问来邀请用户提供更多细节，同时保持轻松友好的语气，因为用户开头用了“哈哈哈”显得比较随意。想到了用几个例子来启发用户，比如逻辑题、创意写作、实用建议等，覆盖不同可能性。最后加个表情符号保持亲切感，但不要过度热情。",
        "summary" : null,
        "payload" : null,
        "attributes" : { }
      } ],
      "text" : "哈哈哈，没问题！测试成功的话记得给我发个“通过”证书哦～ 😄 你想测试哪方面呢？比如：\n\n1. **逻辑推理**：出个谜题或数学题考考我？\n2. **知识问答**：随便问个冷知识或专业问题？\n3. **创意生成**：让我写段故事、诗或者编个段子？\n4. **实用建议**：需要帮忙规划旅行、写邮件或解决生活问题？\n5. **闲聊模式**：纯粹想看看我会不会接梗、讲笑话？\n\n或者你直接抛问题/任务过来，我随时接招！ (๑•̀ㅂ•́)و✧",
      "toolCalls" : [ ]
    }
  } ]
}
```