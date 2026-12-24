---
创建日期: 2026-12-24
更新时间: 2026-12-24
title: 06 - Hook 与副作用
标签:
  - react
  - hooks
  - useEffect
  - 副作用
  - 自定义 Hook
---
# 06 - Hook 与副作用

Hook 是 React 提供的一类特殊函数，让函数组件拥有状态、生命周期和复用逻辑的能力；**副作用** 指的是渲染之外、需要和外部系统同步的操作（请求数据、订阅事件、操作 DOM、设置定时器等），在 React 中主要由 `useEffect` 统一处理。

## 1. Hook 基础

### 1.1 Hook 是什么

Hook 是以 `use` 开头的函数，只能在**函数组件或自定义 Hook 的顶层**调用。每个 Hook 都会提供一种能力。

| Hook | 作用 |
| --- | --- |
| `useState` | 声明组件状态 |
| `useEffect` | 把组件同步到外部系统（副作用） |
| `useRef` | 保存引用 / 不触发渲染的值 |
| `useContext` | 读取上下文 |
| `useMemo` / `useCallback` | 缓存计算结果 / 函数引用 |
| `useReducer` | 用 reducer 管理复杂状态 |

### 1.2 Hook 的调用规则

1. 只能在**函数组件顶层**或**自定义 Hook 顶层**调用，不能写在普通函数、事件处理函数里；不能在循环、条件判断、嵌套函数、`return` 语句之后调用；这里原因不再赘述。
2. 自定义 Hook 必须以 `use` 开头，否则 React 无法检查它内部是否遵守规则[^10]；
3. 可以借助 `eslint-plugin-react-hooks` 自动检查上述规则。

> [[04 - 数据与状态#^17cbe2|Hook 的顺序在多次渲染之间必须保持一致]]。

## 2. useState 回顾

`useState` 在前面已经用过，它返回 `[值, setter]`，初始值只在首次渲染时生效，更新时传函数可基于旧值计算。作为 Hook，这里再强调三点：

- 状态是**快照**：调用 setter 后当前渲染里的变量不会立刻改变；
- **相同值会跳过更新**：新值与旧值按 `Object.is` 相等时，React 不会为了这次更新重新渲染；
- **初始化惰性**：初始状态计算代价高时，传一个函数进去，只在首次渲染时执行：

```tsx
const [filter, setFilter] = useState(() => expensiveInitialValue());
```

## 3. useEffect 与副作用

> [demos ~ useEffect](https://github.com/leimu-hue/demos/blob/main/web/react/03-hook-test-practice-demo/src/components/01-test-useEffect.tsx)

### 3.1 什么是副作用

组件的核心职责是「根据数据返回 UI」，这是纯计算。除此之外的操作都属于**副作用**：

- 发请求获取数据；
- 订阅事件、添加 `setTimeout` / `setInterval`；
- 写入浏览器存储、日志等外部状态。

这类操作不应放在渲染函数里直接执行，否则每次渲染都会重复做一遍。`useEffect` 让它们在**渲染并提交到屏幕之后**执行，并通过依赖数组控制什么时候重新执行。

### 3.2 基本用法与依赖数组

```tsx
import { useEffect, useState } from 'react';

function Timer() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer); // 清理函数
  }, []);

  return <p>已运行 {seconds} 秒</p>;
}
```

依赖数组的三种写法决定了执行时机，React 用 `Object.is` 逐项比较依赖：

```tsx
// 1. 不传依赖数组：每次渲染后都会执行
useEffect(() => {
  console.log('每次渲染后执行');
});

// 2. 空数组：只在挂载后执行一次（开发环境下 StrictMode 会执行两次）
useEffect(() => {
  console.log('挂载后执行');
}, []);

// 3. 有依赖：挂载后执行一次，之后依赖变化时重新执行
useEffect(() => {
  console.log('count 变化后执行：', count);
}, [count]);
```

### 3.3 清理函数

`useEffect` 的回调可以返回一个**清理函数**：

- 组件卸载时调用一次；
- 依赖下次变化、上一次 Effect 即将重新运行之前也会调用。

清理函数要能「撤销」上一次 Effect 做过的事，订阅与取消订阅、定时器与清除定时器、监听与移除监听都成对出现：

```tsx
useEffect(() => {
  function handleResize() {
    setWidth(window.innerWidth);
  }

  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, []);
```

### 3.4 请求数据与竞态

`useEffect` 的回调不能直接写成 `async`（那样会返回 Promise，而不是清理函数），要在内部定义异步函数并处理竞态：上一次请求可能比新请求晚返回，覆盖掉新结果。典型做法是用一个 `ignore` 标志配合清理函数丢弃过期结果：

```tsx
interface User {
  id: number;
  name: string;
}

function UserProfile({ userId }: { userId: number }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let ignore = false;
    setLoading(true);

    async function load() {
      try {
        const res = await fetch(`/api/users/${userId}`);
        const data: User = await res.json();
        if (!ignore) setUser(data);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true; // 依赖变化或卸载时，丢弃本次请求的结果
    };
  }, [userId]);

  if (loading) return <p>加载中...</p>;
  return <p>{user?.name ?? '暂无用户'}</p>;
}
```

## 4. useRef

> [demos ~ useRef](https://github.com/leimu-hue/demos/blob/main/web/react/03-hook-test-practice-demo/src/components/02-test-useRef.tsx)

`useRef` 返回一个形如 `{ current: ... }` 的对象，在多次渲染之间保持同一个引用。它有两个典型用途：

**1）保存 DOM 引用**

```tsx
import { useRef } from 'react';

function SearchBox() {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleClick() {
    inputRef.current?.focus(); // 访问真实 DOM 节点
  }

  return (
    <>
      <input ref={inputRef} placeholder="搜索" />
      <button onClick={handleClick}>聚焦输入框</button>
    </>
  );
}
```

**2）保存不需要触发渲染的值**

```tsx
function Counter() {
  const [count, setCount] = useState(0);
  const renderCount = useRef(0);

  useEffect(() => {
    renderCount.current += 1;
  });

  return <button onClick={() => setCount(c => c + 1)}>点击 {count} 次</button>;
}
```

`useRef` 与 `useState` 的区别：

| | `useState` | `useRef` |
| --- | --- | --- |
| 修改后是否重新渲染 | 会 | 不会 |
| 适合存放 | 驱动 UI 的数据 | DOM 引用、定时器 ID、只需记录的值 |
| 读取时机 | 每次渲染拿到快照 | 随时读写最新的 `.current` |

> 不要在渲染过程中读写 `ref.current`（惰性初始化除外），修改 ref 应该放在事件处理函数或 Effect 中。

## 5. useContext 回顾

Context 用于跨层传递主题、当前用户等数据。`useContext(Context)` 读取最近一层 Provider 的值，Provider 的 value 变化时，所有消费该 Context 的组件也会重新渲染。完整示例见 [[04 - 数据与状态#4.1 Context：跨层传递|04 - 数据与状态]]。

```tsx
const theme = useContext(ThemeContext);
```

## 6. useMemo 与 useCallback

> [demos ~ useMemo](https://github.com/leimu-hue/demos/blob/main/web/react/03-hook-test-practice-demo/src/components/03-test-useMemo.tsx)
> [demos ~ useCallback](https://github.com/leimu-hue/demos/blob/main/web/react/03-hook-test-practice-demo/src/components/04-test-useCallback.tsx)

这两个 Hook 都用于**缓存**，避免每次渲染都产生新的结果或新的引用：

- `useMemo(fn, deps)`：缓存 `fn` 的计算结果，依赖不变时直接返回上次的值；
- `useCallback(fn, deps)`：缓存函数本身，等价于 `useMemo(() => fn, deps)`。

通常配合 `React.memo` 包裹的子组件使用：如果传给子组件的函数或对象每次都是新引用，`memo` 的比较会失效，子组件照样重新渲染。

## 7. useReducer

> [demos ~ useReducer](https://github.com/leimu-hue/demos/blob/main/web/react/03-hook-test-practice-demo/src/components/05-test-useReducer.tsx)

当状态包含多个互相关联的字段、更新逻辑复杂、需要根据「动作类型」决定怎么变化时，用 `useReducer` 把状态变化集中到一个纯函数里，比散落的多个 `setState` 更好维护。


## 8. 自定义 Hook

自定义 Hook 就是一个以 `use` 开头的普通函数，内部可以调用其他 Hook，用来**复用组件之间的状态逻辑**。

```tsx
import { useEffect, useState } from 'react';

function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : initialValue;
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}

// 使用
function Settings() {
  const [theme, setTheme] = useLocalStorage('theme', 'light');

  return (
    <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      当前主题：{theme}
    </button>
  );
}
```

- 函数名必须以 `use` 开头，内部同样遵守 Hook 调用规则；
- Custom Hook 可以返回任何值，不一定非得是数组；也可以接受参数；
- 它只是把重复逻辑抽出来，不会共享数据——两个组件各自调用，各自拥有独立状态；
- 抽 Hook 的判断标准是「多处重复使用同样的状态逻辑」，而不是「代码行数多」。

## 总结

我们日常开发过程中使用通常也只会使用到上面几个`Hook`，其他钩子函数有需要可以查看官网[^11]。

实际上案例上所有的坑点都可以总结为下面两点：
1. 使用 useMemo、useCallBack、useEffect 这些 Hook 时，忘记填写让其监控的依赖
2. React 是对比引用来判断数据是否发生变化的。（基础类型是对比值，对象、数组这些是对比引用）

[^1]: [React 官方文档：使用 Effect 同步](https://zh-hans.react.dev/learn/synchronizing-with-effects)
[^2]: [React 官方文档：你可能不需要 Effect](https://zh-hans.react.dev/learn/you-might-not-need-an-effect)
[^3]: [React 官方文档：使用 ref 引用值](https://zh-hans.react.dev/learn/referencing-values-with-refs)
[^4]: [React 官方文档：useMemo](https://zh-hans.react.dev/reference/react/useMemo)
[^5]: [React 官方文档：useCallback](https://zh-hans.react.dev/reference/react/useCallback)
[^6]: [React 官方文档：useReducer](https://zh-hans.react.dev/reference/react/useReducer)
[^7]: [React 官方文档：自定义 Hook](https://zh-hans.react.dev/learn/reusing-logic-with-custom-hooks)
[^8]: [React 官方文档：Hook 规则](https://zh-hans.react.dev/reference/rules/rules-of-hooks)
[^9]: [React 官方文档：移除 Effect 依赖](https://zh-hans.react.dev/learn/removing-effect-dependencies)
[^10]: [使用自定义 Hook 复用逻辑 – React 中文文档](https://zh-hans.react.dev/learn/reusing-logic-with-custom-hooks#hook-names-always-start-with-use)
[^11]: [React 内置 Hook – React 中文文档](https://zh-hans.react.dev/reference/react/hooks)
