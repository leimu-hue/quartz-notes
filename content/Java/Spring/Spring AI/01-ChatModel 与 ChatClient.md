---
创建日期: 2026-12-25
更新时间: 2026-12-25
title: 01-ChatModel 与 ChatClient
标签:
  - ChatClient
  - ChatModel
---
# 01-ChatModel 与 ChatClient

	下面都以 openai 协议为例，不同协议的模型需要引入不同的依赖

Spring AI 会替我们自动构建两个东西：真正负责请求模型的 `ChatModel`，以及更上层的 `ChatClient.Builder`。

## 一、两步完成接入

### 1. 引入依赖

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-bom</artifactId>
            <version>2.1.0</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-model-openai</artifactId>
    </dependency>
</dependencies>
```

`spring-ai-starter-model-openai` 会拉入 
`spring-ai-openai` 核心组件、官方 `openai-java` SDK以及一组自动配置类。

### 2. 配置参数

```yaml
spring:
  ai:
    openai:
      api-key: ${AI_API_KEY}
      # 根地址，必须带版本前缀；不配置时默认 https://api.openai.com/v1
      base-url: ${AI_BASE_URL:https://api.openai.com/v1}
      chat:
        model: ${AI_MODEL:gpt-4o-mini}
```

| 参数           | 要点       |
| ------------ | -------- |
| `base-url`   | 请求的根地址   |
| `api-key`    | 请求的密钥    |
| `chat.model` | 对话所使用的模型 |

#### 额外配置

```yaml
spring:  
  application:  
    name: test-use-tools  
  ai:  
    model:
      image: none  
      moderation: none  
      embedding: none  
      decision: none  
      audio:  
        transcription: none  
        speech: none  
    openai:
        chat:
          base-url: ${BASE-URL}  
          api-key: ${API-KEY}  
          model: ${MODEL}
```

- `spring.ai.model.image=none`：这种代表是不同的模型端点，用来生成图片。但我们一般都不需要，只需要`chat`即可。所以就需要将除了 chat 之外的全部禁用掉，否则项目无法启动。
- `spring.ai.openai.chat.base-url`和`spring.ai.openai.base-url`的区别在于，前者是针对某一个端点的。我们想要对不同端点配置不同模型就需要使用对应端点内部的配置。


## 二、注入 ChatModel

自动配置注册的 bean 类型是 `OpenAiChatModel`（实现了 `ChatModel` 与 `StreamingChatModel`），单模型场景按接口注入即可。

```java
@Service
public class ChatService {

    private final ChatModel chatModel;

    public ChatService(ChatModel chatModel) {
        this.chatModel = chatModel;
    }

    public String ask(String question) {
        return this.chatModel.call(question);   // call(String) 是便捷重载，等价于 call(new Prompt(...))
    }
}
```

接入多个厂商（例如同时有 OpenAI 和 Ollama）时，容器里会有多个 `ChatModel`，此时要按 bean 名限定：

```java
public ChatService(@Qualifier("openAiChatModel") ChatModel chatModel) { ... }
```

### 动态使用 ChatModel

在真实场景，我们并不会将连接配置写死在配置文件中，而是可以让用户进行动态添加、修改大模型相关连接配置。这时候就需要我们禁用自动注入并声明自己的 ChatModel。

禁用配置为：
```properties
spring.ai.model.chat=none
```

声明 `ChatModel`:

```java
@Configuration  
public class MyConfiguration {  
  
    @Bean  
    public ChatModel newChatModel() {  
        return OpenAiChatModel.builder()  
                .options(OpenAiChatOptions.builder()  
                        .apiKey(System.getenv("OPENAI_API_KEY"))  
                        .baseUrl("https://your-custom-endpoint.com")
                        .model("gpt-4o-mini")  
                        .temperature(0.4)  
                        .maxTokens(200)  
                        .build())  
                .build();  
    }  
  
}
```

## 三、注入 ChatClient（业务代码首选）

### 方式一：构造器里 build

```java
@RestController
class MyController {

    private final ChatClient chatClient;

    public MyController(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder.build();
    }

    @GetMapping("/ai")
    String generation(String userInput) {
        return this.chatClient.prompt()
                .user(userInput)
                .call()
                .content();
    }
}
```

### 方式二：定义成 Bean（推荐）

需要统一挂系统提示词、工具、advisor 时，把 `ChatClient` 定义成 Bean 更合适；`ChatClient.Builder` 是 prototype 作用域，每个注入点拿到的是新克隆实例，所以可以定义多个：

```java
@Configuration
class ChatClientConfig {

    @Bean
    ChatClient defaultChatClient(ChatClient.Builder builder) {
        return builder.build();
    }

    @Bean
    ChatClient codeReviewChatClient(ChatClient.Builder builder) {
        return builder.defaultSystem("你是一位严格的 Java 代码审查员").build();
    }
}
```

### 调用

```java
String answer = chatClient.prompt()
        .system("用一句话回答")        // 可选，覆盖 Bean 上的默认系统提示词
        .user("Spring AI 是什么？")
        .call()
        .content();
// 流式调用
Flux<String> stream = chatClient.prompt()
        .user("讲一个程序员笑话")
        .stream()
        .content();
```

- `ChatClient.Builder` 的解析依赖容器里**唯一**的 `ChatModel`。此时如果接入另外一个厂商的 starter 后，只要有地方注入 `ChatClient.Builder`，就会出现`NoUniqueBeanDefinitionException`。
- 多模型时的正规做法：给主 `ChatClient` / 主 `ChatModel` 标 `@Primary`。
- `spring.ai.chat.client.enabled=false` 表示关闭
- `spring.ai.chat.client.tool-calling.enabled=false` 可关闭自动注册的 `ToolCallingAdvisor`，实现自己的工具调用监听。

## 四、为什么不直接用 ChatModel 请求

各个 `ChatModel` 实现内部的工具执行循环被移除了：`chatModel.call(prompt)` 只返回模型的原始响应，工具调用**不会**自动执行（1.x 会自动跑完整个循环）。下面代码演示了使用 `ChatModel` 处理工具的过程：

```java
@SpringBootTest(classes = SpringAiTestApplication.class)  
public class ChatModelTest {  
  
    @Autowired  
    private ChatModel chatModel;  
  
    @Test  
    public void testChatModel() {  
        OpenAiChatOptions chatOptions = OpenAiChatOptions.builder()  
                .toolCallbacks(ToolCallbacks.from(new ReadTool()))  
                .model("deepseek-flash")  
                .build();  
  
        Prompt prompt = new Prompt("帮我调用工具阅读 D:\\a.txt 的内容", chatOptions);  
  
        ChatResponse call = chatModel.call(prompt);  
  
        // 工具调用管理  
        ToolCallingManager manager = ToolCallingManager.builder().build();  
        while (call.hasToolCalls()) {  
            ToolExecutionResult toolExecutionResult = manager.executeToolCalls(prompt, call);  
            if (toolExecutionResult.returnDirect()) {  
                break;  
            }  
            prompt = new Prompt(toolExecutionResult.conversationHistory(), chatOptions);  
            call = chatModel.call(prompt);  
        }  
        System.out.printf("执行完成" + call.getResult().getOutput().getText());  
    }    
}

// ReadTool.java
public class ReadTool {  
  
    @Tool(name = "readFile", description = "阅读文件内容")  
    public String readFile(@ToolParam(required = true, description = "文件路径") String file) {  
        return "文件内容是这个";  
    }  
  
}
```

如果只使用`ChatModel`在进行工具调用时就需要写工具的循环调用，更何况还有一些会话、上下文等功能的处理，会导致我们编码十分复杂。所以除非需要进行特殊处理，一般不推荐直接使用 `ChatModel`（大部分情况都用不上！）

而用 `ChatClient`，自动注册的 `ToolCallingAdvisor` 会替你把「模型 → 工具调用 → 执行工具 → 回传结果 → 再调模型」这一圈跑完，业务代码只需要`.prompt().tools(...).call()`。此外 `ChatClient` 还提供 advisor 链、默认系统提示词、结构化输出（`.entity()`）、观测等能力。


## 五、ChatModel 从哪来：OpenAiChatAutoConfiguration

```java
@AutoConfiguration
@EnableConfigurationProperties({ OpenAiCommonProperties.class, OpenAiChatProperties.class })
@Import(OpenAiConnectionDetailsConfiguration.class)
@ConditionalOnProperty(name = SpringAIModelProperties.CHAT_MODEL, havingValue = SpringAIModels.OPENAI,
        matchIfMissing = true)
public class OpenAiChatAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    @ConditionalOnProperty(name = OpenAiChatProperties.CONFIG_PREFIX + ".api", havingValue = "chat-completions",
            matchIfMissing = true)
    public OpenAiChatModel openAiChatModel(OpenAiConnectionDetails connectionDetails,
            OpenAiCommonProperties commonProperties, OpenAiChatProperties chatProperties,
            ToolCallingManager toolCallingManager, ObjectProvider<ObservationRegistry> observationRegistry,
            ObjectProvider<MeterRegistry> meterRegistry,
            ObjectProvider<ChatModelObservationConvention> observationConvention,
            ObjectProvider<OpenAiHttpClientBuilderCustomizer> httpClientBuilderCustomizers) {

        // 省略：合并 connectionDetails、通用属性与 chat 专属属性，再基于合并结果
        // 分别构建同步 / 异步的 OpenAIClient，并处理指标与 HTTP 定制器
        // （下面的 openAiClient、openAiClientAsync、meterRegistryToUse 都来自被省略的部分）

        var chatModel = OpenAiChatModel.builder()
                .openAiClient(openAiClient)
                .openAiClientAsync(openAiClientAsync)
                .options(chatProperties.toOptions())
                .toolCallingManager(toolCallingManager)
                .observationRegistry(observationRegistry.getIfUnique(() -> ObservationRegistry.NOOP))
                .meterRegistry(meterRegistryToUse)
                .build();

        // 源码在 return 前还有：observationConvention.ifAvailable(chatModel::setObservationConvention);
        return chatModel;
    }
}
```

## 六、ChatClient.Builder 从哪来：ChatClientAutoConfiguration

类上的条件：`@ConditionalOnClass(ChatClient.class)`、`@EnableConfigurationProperties(ChatClientBuilderProperties.class)`、`@ConditionalOnProperty(prefix = "spring.ai.chat.client", name = "enabled", havingValue = "true", matchIfMissing = true)`。

```java
@Bean
@Scope("prototype")
@ConditionalOnMissingBean
ChatClient.Builder chatClientBuilder(ChatClientBuilderProperties properties,
        ChatClientBuilderConfigurer chatClientBuilderConfigurer, ChatModel chatModel,
        ObjectProvider<ObservationRegistry> observationRegistry,
        ObjectProvider<ChatClientObservationConvention> chatClientObservationConvention,
        ObjectProvider<AdvisorObservationConvention> advisorObservationConvention,
        ObjectProvider<ToolCallingAdvisor.Builder<?>> toolCallingAdvisorBuilder) {
    ChatClient.Builder builder = ChatClient.builder(chatModel,
            observationRegistry.getIfUnique(() -> ObservationRegistry.NOOP),
            chatClientObservationConvention.getIfUnique(), advisorObservationConvention.getIfUnique(),
            toolCallingAdvisorBuilder.getIfAvailable());
    if (!properties.getToolCalling().isEnabled()) {
        builder.defaultAdvisors(AdvisorParams.toolCallingAdvisorAutoRegister(false));
    }
    return chatClientBuilderConfigurer.configure(builder);
}
```

- 这里创建的是 `ChatClient.Builder`，不是 `ChatClient`——真正的 `ChatClient` 要自己 `.build()`（或在 Bean 里 build 后暴露出去）。
- `@Scope("prototype")` 让每个注入点拿到新实例，所以可以按用途定义多个 `ChatClient`。
- `ChatClientBuilderConfigurer` 负责把容器里的 `ChatClientBuilderCustomizer` 和观测组件装到 builder 上，这也是自定义默认配置的正规入口。
- 为什么只给 Builder：Builder 是可变且 prototype 的，框架并不知道你的系统提示词、工具、advisor；而且一个应用往往要多个 `ChatClient`。直接给单例 `ChatClient` 反而没法按场景定制。

