---
创建日期: 2026-12-29
更新时间: 2026-12-29
title: SafeGuardAdvisor
标签:
  - spring-ai
  - advisor
---

# SafeGuardAdvisor

## 引言

敏感词拦截 Advisor：检查提示词中各条消息的文本，命中预设敏感词时不调用模型，直接返回固定的拒绝响应。它只做简单的子串匹配，可以作为基础的安全防线。

## 使用

```java
@Test  
public void testSafeGuard() {  
    String content = chatClient.prompt("你好呀")  
            .advisors(new SafeGuardAdvisor(List.of("你好")))  
            .call().content();  
  
    System.out.println(content);  
}
```

使用较为简单，但是我们并不会直接这样使用。可以参考此实现方式去另作实现，比如说接入本地部署大模型、接入第三方网站或自部署方案来进行敏感词识别。

自定义实现的话必须注意，它的`order`需要比`ToolCallingAdvisor`大，否则就无法检测工具调用之后的工具结果。