---
创建日期: 2026-12-23
更新时间: 2026-12-23
title: 03 - React 核心概念
标签:
  - react
  - 声明式 ui
  - 组件化
  - jsx
---
# 03 - React 核心概念

React 的核心可以浓缩成一句话：用组件描述界面，让界面成为状态的函数。本章主要说明：React 是什么、声明式 UI 与命令式 DOM 操作的区别、组件化思想，以及 JSX 的基本语法。文件有 `.jsx` 和 `.tsx` 两种扩展格式，分别对应 JSX 语法和 TSX 语法。

> 后续案例都以 TSX 语法为主

## 1. React 是什么[^1]

### 1.1 定位与核心思想

React 是一个用于构建 Web 和原生交互界面的库。它主要负责应用中的「视图」层：把数据变成 UI，并在数据变化时更新 DOM。路由、全局状态管理、请求缓存等能力由生态补齐，例如：

| 能力 | 常见方案 |
| --- | --- |
| 路由 | React Router |
| 全局状态 | Zustand、Redux |
| 服务端数据请求与缓存 | TanStack Query |

所以，React 的核心思想可以概括为：

> UI = f(state)

界面是状态的函数。你只需要描述「当数据是某个值时，界面应该长什么样」，数据变化后由 React 负责把变化同步到真实 DOM，这就是「声明式 UI」。

### 1.2 虚拟 DOM 与更新流程

React 在内存中维护一棵由 JavaScript 对象组成的树，通常称为虚拟 DOM（Virtual DOM）。大致流程是：

1. 组件返回 JSX，JSX 编译后生成 React 元素（普通 JS 对象）。
2. 状态或 props 变化时，组件重新执行，得到一棵新的元素树。
3. React 对比新旧树（协调 / diff），找出最小变更。
4. 把变更批量更新到真实 DOM。

需要注意：**虚拟 DOM 不一定比手写的最优 DOM 操作更快**。它的价值在于把「算差异、更新 DOM」这件事交给 React，让你可以用声明式的方式写代码，同时保持可预测的更新和跨平台渲染能力（比如 React Native）。

## 2. 声明式 UI[^2]

### 2.1 命令式与声明式

命令式写法关注「怎么做」：找到按钮、绑定事件、取出数字、加一、再写回页面。比如用原生 JS 实现一个计数器，大概要这样：

```js
let count = 0;
// 通过 id 选择器来获取元素
const button = document.querySelector('#count');

button.addEventListener('click', () => {
  count += 1;
  button.textContent = count;
});
```

如果以后界面上还有别的地方要显示 `count`，每加一种展示，就要手动补一次同步；漏掉一处，页面和数据就不一致了。

声明式写法关注「要什么」：只描述数据与界面的对应关系，更新过程交给 React。下面用 `useState`（下一章会细讲），重点看 `return` 部分：

```tsx
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);

  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}
```

这里没有一句操作 DOM 的代码：按钮上显示的就是 `count` 的值；`setCount` 修改状态后，React 重新执行组件函数并更新界面。

### 2.2 渲染要保持纯粹

React 组件应当像纯函数：**相同的 props / state 得到相同的 JSX**，渲染过程中不产生副作用。下面这些事不应该在组件函数执行体里直接做：

- 修改组件外部的变量或对象；
- 直接操作 DOM；
- 发网络请求、开定时器；
- 改变其他组件的状态。

这些副作用应该放到渲染之外，例如事件处理函数或 `useEffect`（后续会说）。开发环境下，`StrictMode` 会故意把组件函数多调用一次，帮助暴露不纯的渲染逻辑。

```tsx
// ✅ 纯渲染：输出只由 props 决定
type GreetingProps = { name: string };

function Greeting({ name }: GreetingProps) {
  return <h1>Hello, {name}</h1>;
}
```

## 3. 组件化思想

### 3.1 组件是什么

React 应用由一棵「组件树」组成。函数组件本质上是一个返回 JSX 的函数：

- 输入：props（父组件传入的数据）；
- 输出：要渲染的 UI（JSX）；
- 组件可以渲染其他组件，这叫组件组合（Composition）。

```tsx
type WelcomeProps = { name: string };

function Welcome({ name }: WelcomeProps) {
  return <h1>Hello, {name}</h1>;
}

function App() {
  return (
    <main>
      <Welcome name="Tom" />
      <Welcome name="Jerry" />
    </main>
  );
}
```

组件名必须使用 PascalCase（大驼峰）。因为 JSX 编译时，小写开头的标签（如 `<div>`、`<button>`）会被当作原生 HTML 标签，大写[^3]开头的标签（如 `<Welcome>`）才会被当作组件变量引用。

### 3.2 拆组件的依据

把整个页面塞进一个组件可以运行，但不利于复用和维护。判断要不要拆组件，可以看三点：

1. **是否复用**：同一块 UI 在多处出现，例如按钮、头像、列表项。
2. **是否职责单一**：一个组件同时做搜索、列表渲染、分页，往往可以拆开。
3. **是否有独立状态或行为**：例如下拉菜单管理自己的展开状态、表单项管理自己的校验。

也不要拆得过细：没有复用价值、逻辑也很简单的标签，直接写在父组件里更直观。

一个待办页面可能拆成：`App` → `Header`、`TodoInput`、`TodoList`（子项 `TodoItem`）、`Footer`。

组件还可以用 `children` 接收父组件夹在标签中间的内容，适合做布局壳或卡片：

```tsx
import type { ReactNode } from 'react';

interface CardProps {
  title: string;
  children: ReactNode;
}

function Card({ title, children }: CardProps) {
  return (
    <section className="card">
      <h3>{title}</h3>
      <div className="card-body">{children}</div>
    </section>
  );
}

// 使用
<Card title="本周待办">
  <TodoList />
</Card>;
```

## 4. JSX 语法

### 4.1 JSX 是什么

JSX 是 JavaScript 的语法扩展，允许在 JS 代码里写类似 HTML 的标记。

### 4.2 基本规则

| 规则 | 示例 | 说明 |
| --- | --- | --- |
| 插入表达式 | `<h1>{name}</h1>` | 用 `{}` 包裹，只能放表达式，不能放 `if`、`for` 语句 |
| class 属性 | `className="box"` | `class` 是 JS 保留字，JSX 中改用 `className` |
| 事件属性 | `onClick={handleClick}` | 使用小驼峰命名 |
| 内联样式 | `style={{ color: 'red', fontSize: 14 }}` | 传入对象，属性名用驼峰 |
| 标签闭合 | `<img src={url} />` | 所有标签必须闭合，空标签可自闭合 |
| 单一根节点 | `<><A /><B /></>` | 多个并列元素用 Fragment 包裹 |
| 组件标签 | `<Button />` | 组件名大写，原生标签小写 |
| 注释 | `{/* 注释 */}` | 不能写 HTML 注释或 `//` |
| 属性展开 | `<Button {...props} />` | 把对象中的属性批量传入 |

一个完整的例子：

```tsx
interface User {
  name: string;
  avatar: string;
}

const user: User = { name: 'Tom', avatar: 'tom.png' };

function Profile({ user }: { user: User }) {
  return (
    <div className="profile" style={{ padding: 16 }}>
      <img src={user.avatar} alt={user.name} />
      <h2>{user.name}</h2>
    </div>
  );
}
```

### 4.3 JSX 中值的渲染与安全

JSX 中的表达式渲染规则：

- 字符串、数字会正常显示；
- `null`、`false`、`undefined`、`true` 会被忽略，不显示内容；
- 数字 `0` 会被渲染成文本 `0`（条件渲染时容易踩坑，见下一章）。

JSX 中 `{}` 渲染的文本默认会被 React 转义，因此 `{userInput}` 不会直接变成可执行的 HTML / 脚本，这有助于防止 XSS。只有显式使用 `dangerouslySetInnerHTML` 时才会绕过转义，所以不要对不可信内容使用它。

## 5. TSX

### 5.1 TSX 是什么

TSX 就是「TypeScript + JSX」，文件扩展名为 `.tsx`。它在 JSX 的基础上加入类型检查：编译器会在运行前检查 props、state 和事件对象的使用是否正确，编辑器也能提供补全和错误提示。实际项目开发中主要使用 TSX。

TSX 中最常写类型的三个位置：

- **组件 props**：用 `interface` 或 `type` 描述结构；
- **`useState` 初始值**：通常能自动推导，推导不出来时再写泛型，如 `useState<Todo[]>([])`；
- **事件处理函数**：给参数标注事件类型，如 `ChangeEvent<HTMLInputElement>`、`MouseEvent<HTMLButtonElement>`。

```tsx
import { useState, type ChangeEvent } from 'react';

interface Todo {
  name: string;
  status: boolean;
}

interface TestComponentProps {
  initialTodo: Todo;
}

function TestComponent({ initialTodo }: TestComponentProps) {
  const [value, setValue] = useState('');

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setValue(e.currentTarget.value);
  }

  return (
    <div>
      <p>{initialTodo.name}</p>
      <input value={value} onChange={handleChange} />
    </div>
  );
}
```

## 案例

[demos/web/react/01-react-base-practice-demo](https://github.com/leimu-hue/demos/tree/main/web/react/01-react-base-practice-demo)

[^1]: [React 官方文档：学习 React](https://zh-hans.react.dev/learn)
[^2]: [React 官方文档：描述 UI](https://zh-hans.react.dev/learn/describing-the-ui)
[^3]: [demos/web/react/01-react-base-practice-demo/src/errorComponents/01-lowerComponent.tsx at main · leimu-hue/demos](https://github.com/leimu-hue/demos/blob/main/web/react/01-react-base-practice-demo/src/errorComponents/01-lowerComponent.tsx)
