---
title: OpenCodeReview
type: tool
created: 2026-09-18
updated: 2026-09-18
tags:
  - tool
  - code-review
  - ai
  - alibaba
---

# OpenCodeReview
- GitHub: [alibaba/open-code-review](https://github.com/alibaba/open-code-review)
- 官网: [open-codereview.ai](https://open-codereview.ai)
- 前置：Git >= 2.41

---

## 安装

```bash
npm install -g @alibaba-group/open-code-review
```

---

## 集成 Agent

>我通常会代理模式来使用 opencode review，这样就无需生成多一份 API Key 给到 ocr工具。Agent 负责大模型调用分析，而 ocr 负责文件与规则输入。
>这里不讲解原生模式，原生模式需要进行额外配置供应商、模型和密钥，可在官网查看如何配置

```

```bash
bash> npx skills add alibaba/open-code-review

│ ❯ ○ Select All (0/2)
│   ────────────────────────────────────
│   ○ open-code-review
│   ○ open-code-review-delegate
```

- open-code-review：“原生模式”，使用 ocr 来进行文件规则解析以及大模型调用分析会使用此 skill
- open-code-review-delegate：“委托模式”，使用 Agent 来进行大模型调用分析会使用此 skill
> 两个不需要全部安装，安装其中一个即可。

## 规则文件

它告诉 OCR 应该关注什么文件，以及什么文件应该应用哪些检查规则。优先级如下：

| 优先级   | 来源          | 路径                                    | 说明                |
| ----- | ----------- | ------------------------------------- | ----------------- |
| 1（最高） | `--rule` 参数 | 用户指定                                  | CLI 覆盖；只要提供就总是生效。 |
| 2     | 项目配置        | `<repoDir>/.opencodereview/rule.json` | 项目级规则——可安全提交。     |
| 3     | 全局配置        | `~/.opencodereview/rule.json`         | 用户级偏好。            |
| 4（最低） | 系统默认        | 内嵌 `system_rules.json`                | 覆盖常见语言的内置规则。      |

下面以我项目的规则文件来讲解里面字段的作用：
```json
{
  "exclude": [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/*.test.{ts,tsx,js,jsx}",
    "**/*.spec.{ts,tsx,js,jsx}",
    "**/*.stories.{ts,tsx}",
    "**/__mocks__/**"
  ],
  "rules": [
    {
      "path": "**/*.{tsx,jsx}",
      "rule": "React 组件审查重点：1) 禁止使用 dangerouslySetInnerHTML 直接渲染用户输入，必须配合 DOMPurify 等库消毒；2) 列表渲染必须使用稳定唯一的 key，禁止用数组 index 作为动态列表的 key；3) 错误边界是否覆盖关键路由或复杂组件区块，fallback UI 是否提供可操作选项（重试/返回）；4) 交互元素（按钮、表单控件）必须使用语义化 HTML 或补充 aria-label/role/tabIndex，确保键盘可操作；5) 组件职责是否单一，避免在同一个组件内混合数据请求、复杂业务逻辑与 UI 渲染。",
      "merge_system_rule": true
    },
    {
      "path": "**/*.{ts,js,tsx,jsx}",
      "rule": "Hooks 与状态审查重点：1) useEffect/useMemo/useCallback 依赖数组必须完整，禁止用 eslint-disable 掩盖缺失依赖；2) useEffect 中涉及订阅、定时器、事件监听时必须有 cleanup 函数，防止内存泄漏；3) 禁止在条件语句或循环中调用 Hooks；4) 服务端数据请求优先使用 React Query/SWR 等库，避免在 useEffect 中手动 fetch + useState 管理加载/错误状态；5) useRef 仅用于不需要触发渲染的可变值（DOM 引用、定时器 ID），不得替代应触发 UI 更新的 state。",
      "merge_system_rule": true
    },
    {
      "path": "**/*.{ts,tsx}",
      "rule": "TypeScript 类型安全审查重点：1) 禁止使用 any，必须为 props、事件处理函数、API 响应定义明确类型；2) 事件处理函数参数需显式标注类型（如 React.ChangeEvent<HTMLInputElement>）；3) 泛型组件应正确使用类型参数，避免用类型断言（as）绕过类型检查；4) 运行时入参（表单输入、API 返回）应使用 zod/yup 等库做校验，不能仅依赖编译期类型。",
      "merge_system_rule": true
    },
    {
      "path": "src/**/*.{ts,tsx,js,jsx}",
      "rule": "性能审查重点：1) 昂贵计算（大数组排序/过滤/聚合）应使用 useMemo 缓存；2) 传递给子组件的回调函数在必要时使用 useCallback，避免子组件不必要的重渲染；3) 长列表（超过 100 项）应考虑虚拟化方案；4) 路由级组件使用 React.lazy + Suspense 做代码分割；5) 图片使用懒加载并指定合适尺寸，避免首屏加载过大资源。",
      "merge_system_rule": true
    },
    {
      "path": "src/**/*.{ts,tsx,js,jsx}",
      "rule": "安全审查重点：1) 禁止在前端代码中硬编码 API 密钥、token、密码等敏感信息；2) 用户输入在渲染前必须消毒，尤其是通过 dangerouslySetInnerHTML 或富文本编辑器输出的内容；3) 错误提示不得暴露堆栈信息、服务器路径或数据库细节，应展示通用友好信息；4) 认证 token 避免存放在 localStorage（XSS 可窃取），优先使用 httpOnly cookie。",
      "merge_system_rule": true
    },
    {
      "path": "**/*.java",
      "rule": "后端 Java 审查重点：1) 空值安全：对入参、数据库返回值、外部调用结果做 null 检查；2) 事务边界：@Transactional 方法内避免捕获异常后不重新抛出；3) 资源泄漏：IO/数据库连接是否在 finally 或 try-with-resources 中关闭；4) 日志中禁止打印密码、token、身份证号等敏感信息；5) 循环内避免 N+1 查询。",
      "merge_system_rule": true
    },
    {
      "path": "**/*.go",
      "rule": "后端 Go 审查重点：1) 错误处理：每个 err 是否被检查，禁止用 _ 忽略关键错误；2) 并发安全：goroutine 中对共享 map/slice 的访问是否有锁保护；3) context 传递：HTTP handler 和数据库调用是否传递了 request context；4) defer 使用：资源释放是否在错误路径上也生效；5) 入参校验：对外接口是否校验了必填字段和边界值。",
      "merge_system_rule": true
    },
    {
      "path": "**/*{mapper,dao}*.xml",
      "rule": "MyBatis SQL 审查重点：1) 禁止使用 ${} 拼接用户输入，必须用 #{} 参数绑定；2) 检查 SQL 注入风险，尤其是 ORDER BY、LIKE、IN 子句；3) 确认 UPDATE/DELETE 语句有 WHERE 条件，避免全表操作；4) 检查结果映射是否完整，避免字段遗漏。",
      "merge_system_rule": true
    },
    {
      "path": "**/controller/**/*.java",
      "rule": "Controller 层审查重点：1) 所有对外接口是否做了参数校验（@Valid/@NotNull）；2) 是否检查了权限/鉴权注解；3) 异常是否统一处理并返回合理的 HTTP 状态码；4) 禁止在 Controller 中直接拼接 SQL 或调用未封装的 DAO。",
      "merge_system_rule": true
    },
    {
      "path": "**/service/**/*.java",
      "rule": "Service 层审查重点：1) 事务方法内是否吞掉了异常；2) 跨服务调用是否有超时和降级处理；3) 业务逻辑中是否混入了 HTTP 层关注点（如 request/response 对象）；4) 金额计算是否使用 BigDecimal 而非 double。",
      "merge_system_rule": true
    }
  ]
}
```

	不要复制粘贴我的规则，你应该代码做好分层，然后对不同层的规则使用不同的约束。因为对于 rules 来说，是按照声明顺序去匹配应用约束的。

- `include`——可选。glob 模式，用于绕过内置的默认排除模式（测试文件排除——见 下文）**以及扩展名允许列表**。它不是白名单：不匹配任何 `include` 模式的 文件仍会经过 `unsupported_ext` 和 `default_path` 检查，可能仍被评审。
- `exclude`——可选。OCR 不予评审的文件 glob 模式。在用户配置的过滤规则中优先级最高。
- `rules`—— 按照顺序匹配规则文本给到 LLM。
	- path: 表示匹配的文件条目
	- rule: 表示匹配到文件条目所需要应用的约束
	- merge_system_rule：是否需要合并系统内置规则。open code review 会内置一些文件的检查规则，如果需要保留并合并就为 true。**它并不是用来合并用户规则的**

在实际场景中，必须要配置`exclude`。`rules` 只是描述匹配文件应用的规则，而 `exclude` 则是忽略的文件，完全不加入评审以及后续 LLM 调用，可以达到减少 token 使用的目的。

## 结尾

- 遥测与会话查看器此章不涉及，因为采用的是委托模式。而它们都是为原生设计的，所以并不会起效。