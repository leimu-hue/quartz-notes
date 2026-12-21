---
创建日期: 2026-12-21
更新时间: 2026-12-21
title: 01 - ArchUnit
标签:
  - ArchUnit
  - 架构与依赖检查
---
# ArchUnit

> 介绍 ArchUnit 是什么以及如何使用

## 背景

现如今代码基本都是靠 Agent 来辅助编写的。我们通常会在文档中编写架构约束，但随着代码膨胀、上下文变长，Agent 可能会被长上下文稀释或者由局部任务为导向去编写违反架构约束的代码。这时候我们就有必要采用工程化、确定性的门禁来约束项目架构。将约束变为在测试期间可以执行的规范性检查，而不是仅仅是由文档来定义的规范。

ArchUnit 它可以将代码依赖检查写为具体的代码，在测试期间就可以检查出类与类的依赖是否正常；是否存在错误的依赖。Agent 编写的代码越多，就越能够体现出此类自动化测试框架的作用。

## 安装
> scope 使用可查看 [[Scope介绍]]
```
<dependency>
    <groupId>com.tngtech.archunit</groupId>
    <artifactId>archunit</artifactId>
    <version>1.5.1</version>
    <!-- 只需要在测试期间导入即可 -->
    <scope>test</scope>
</dependency>
```

## 使用

### 核心：ClassFileImporter

```java
productionClasses = new ClassFileImporter()  
        .withImportOption(new ImportOption.DoNotIncludeTests())  
        .importPackages("com.dayixia");
```

告诉 ArchUnit 后续为哪些 Java 文件应用规则：
- new ImportOption.DoNotIncludeTests()：表示不需要扫描测试类。
- .importPackages("com.dayixia")：将包前缀为`com.dayixia`下的所有类文件加入到检测中（递归扫描，当前包和子包下所有的类文件）

### 匹配符

> 主要用于在 ArchUnit 内定义如何匹配相关包，有无种匹配规则

| 匹配符     | 作用                                                   |
| ------- | ---------------------------------------------------- |
| *       | 表示匹配不为空的一个包名。com.myapp: myapp 就是一个包名。不是匹配到 com.myapp |
| ..      | 表示匹配零个或多个包名                                          |
| (\*\*)  | 表示匹配零个或多个包名。括号表示捕获组，即捕获相关包名给到下一个规则使用                 |
| \[a\|b] | 表示匹配内容为 a 或 b                                        |
| (\*)    | 同\*。括号表示捕获组，即捕获相关包名给到下一个规则使用                         |
#### Examples

| 包路径                    |
| ---------------------- |
| com.myapp.service      |
| com.myapp.service.impl |
| com.myapp.controller   |
| com.myapp.mapper       |
| com.myapp.dto.         |
那么规则编写与匹配内容如下：

| 规则                           | 匹配内容                                            |
| ---------------------------- | ----------------------------------------------- |
| com.myapp.*                  | 此时只会匹配到 com.myapp.service                       |
| com.myapp..                  | 此时会匹配到 com.myapp.service、com.myapp.service.impl |
| ..service                    | 此时只会匹配到 com.myapp.service                       |
| com.myapp.\[dto\|controller] | 此时会匹配到 com.myapp.dto、com.myapp.controller       |
| com.myapp.service.(\*)       | 此时会匹配到 com.myapp.service.impl。捕获组内容为 impl       |
#### 注意

在使用这些匹配符时需要注意，上面介绍都是给包进行使用的。如果要进行类名匹配，需要使用 ArchUnit 提供的专用方法，比如 haveNameMatching 等。

而 haveNameMatching 的匹配规则并不是上面介绍的，而是应当使用正则表达式。比如要查询后缀为`SomeClass`的类，就应该为 `haveNameMatching(".*?SomeClass")`

### 基本规则

> ArchUnit 的规则都在描述同一件事：**哪些类 / 成员，满足什么条件，应该或不应该做什么**。

#### 规则模板

```java
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.*;

ArchRule rule = classes()                          // 1. 选择对象
        .that().resideInAPackage("..service..")    // 2. 过滤条件
        .should().bePublic()                       // 3. 约束条件
        .as("Service 必须是 public")                // 4. 可选：自定义整条规则描述
        .because("Service 需要被跨包调用");          // 5. 可选：追加原因

rule.check(productionClasses);                     // 6. 执行检查
```

| 方法                          | 作用       | 说明                                                           |
| --------------------------- | -------- | ------------------------------------------------------------ |
| `classes()` / `noClasses()` | 选择对象与正反向 | `classes()` 表示所有满足条件的类都要满足约束；`noClasses()` 表示不允许存在同时满足前后条件的类 |
| `that()`                    | 过滤       | 省略 `that()` 表示对所有导入的类生效；多个条件之间可以用 `and()` / `or()` 连接        |
| `should()`                  | 约束       | 描述类应该具备的性质；多个约束可以用 `andShould()` / `orShould()` 连接           |
| `because(...)`              | 追加原因     | 会拼接到失败信息里的规则描述后面                                             |
| `as(...)`                   | 覆盖描述     | 完全替换自动生成的规则描述，适合规则较复杂、需要更清晰语义的场景                             |
| `check(classes)`            | 执行       | 违反规则时抛出 `AssertionError`，失败信息包含规则描述、违规的类 / 方法以及行号            |

> `as()` 会覆盖整条规则描述；如果同时使用 `as()` 和 `because()`，先写 `as()` 再写 `because()`，原因才会追加到自定义描述后面。

 关于选择粒度以及可以使用的方法后续有需要可以查阅官方文档。我们只需要特别注意，在定义规则时，一般要先写 that、再写 should。方法定义为：
 - that 方法是用来从定义的集合中去筛选符合条件的类
 - should 方法则是对我们定义的集合去应用规则
我们并不会对所有类都应用同一个规则。比如写为 `classes().should().bePublic`，则会对所有的类都定义必须为 public 的规则，这样明显是不合理的。我们需要拆分规则，对不同作用的包应用不同的规则。

#### 正向规则与反向规则

- `classes().that(A).should(B)`：满足 A 的**所有**类都必须满足 B。
- `noClasses().that(A).should(B)`：**不存在**满足 A 的类同时满足 B，也就是满足 A 的类都不允许满足 B。

比如：

```md
dog 不允许访问 cat
cat 允许访问 fish
```

**dog 不允许访问 cat**：

```java
noClasses().that().resideInAPackage("..dog..")
        .should().dependOnClassesThat().resideInAnyPackage("..cat..")
        .check(productionClasses);
```

**cat 只允许访问 fish**（白名单写法）：

```java
classes().that().resideInAPackage("..cat..")
        .should().onlyDependOnClassesThat()
        .resideInAnyPackage("..fish..", "..cat..", "java..")
        .check(productionClasses);
```

- onlyDependOnClassesThat：表示只允许依赖什么。

`dependOnClassesThat()` 的依赖范围包括继承 / 实现、字段与方法签名中出现的类型，以及方法调用、字段访问、构造器调用等；如果只想限制真正的代码访问（调用、字段访问、构造），可以使用 `accessClassesThat()`。
- `accessClassesThat()` 表示可以拥有定义，但是不允许调用相关方法、字段等。类似于`@Bean`注解，拥有相关类定义，但是并不调用，只是将其注入到 Spring 容器中。
- `dependOnClassesThat()` 表示连定义都不可以拥有

#### 组合多个规则

**同一个规则里的条件组合**：

```java
// that() 内部用 and() / or() 连接过滤条件
noClasses()
        .that().resideInAPackage("..service..")
        .or().resideInAPackage("..persistence..")
        .should().dependOnClassesThat().resideInAPackage("..ui..");

// should() 内部用 andShould() / orShould() 连接约束
classes()
        .that().resideInAPackage("..controller..")
        .should().bePublic()
        .andShould().haveSimpleNameEndingWith("Controller");
```

> 条件组合是从左到右结合的，没有 `&&` / `||` 那样的优先级；逻辑较复杂时，建议拆成多条规则，或者使用 `ArchCondition` 的 `and(..)` / `or(..)` 显式分组。

**多条独立规则合并**：

```java
ArchRule noDogToCat = noClasses().that().resideInAPackage("..dog..")
        .should().dependOnClassesThat().resideInAnyPackage("..cat..");

ArchRule catOnlyFish = classes().that().resideInAPackage("..cat..")
        .should().onlyDependOnClassesThat()
        .resideInAnyPackage("..fish..", "..cat..", "java..");

ArchRule rules = CompositeArchRule.of(noDogToCat).and(catOnlyFish);
rules.check(productionClasses);
```

实际项目里拆成多个 `@Test` 通常更利于定位失败；`CompositeArchRule` 适合需要把多条规则合并成一条输出或复用的场景。

#### 执行方式与结果处理

```java
class ArchitectureTest {

    private static final JavaClasses productionClasses = new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("com.dayixia");

    @Test
    void dog_should_not_access_cat() {
        // 违规时直接抛出 AssertionError
        noClasses().that().resideInAPackage("..dog..")
                .should().dependOnClassesThat().resideInAnyPackage("..cat..")
                .check(productionClasses);
    }
}
```

如果不想让规则直接抛异常，可以用 `evaluate(classes)` 拿到结果自行处理（例如汇总所有规则的违规再统一输出）：

```java
EvaluationResult result = rule.evaluate(productionClasses);
if (result.hasViolation()) {
    System.out.println(result.getFailureReport());
}
```

`check()` 失败时的信息大致如下，可以直接看到违反规则的类、调用位置和行号：

```text
Architecture Violation [Priority: MEDIUM] - Rule 'no classes that reside in a package '..dog..' should depend on classes that reside in any package ['..cat..']' was violated (1 times):
Method <com.dayixia.dog.DogService.bark()> calls method <com.dayixia.cat.CatService.meow()> in (DogService.java:14)
```

**注意空匹配**：默认情况下，如果 `that()` 没有匹配到任何类（例如包名写错、类被重命名），规则会直接判定失败，避免规则悄悄失效。如果确实允许匹配不到类，可以在规则末尾加 `.allowEmptyShould(true)`，或在 `archunit.properties` 中全局配置：

```properties
archRule.failOnEmptyShould=false
```

#### 常见场景示例

```java
// 1. 按命名约束包位置：所有 Controller 必须位于 ..controller..
classes().that().haveSimpleNameEndingWith("Controller")
        .should().resideInAPackage("..controller..");

// 2. 按接口约束命名：OrderService 的实现类必须以 Impl 结尾
classes().that().implement(OrderService.class)
        .should().haveSimpleNameEndingWith("Impl");

// 3. 访问边界：Service 只能被 Controller 和 Service 访问
classes().that().resideInAPackage("..service..")
        .should().onlyBeAccessed().byAnyPackage("..controller..", "..service..");

// 4. 禁止跨层依赖：Controller 不允许直接依赖 Repository
noClasses().that().resideInAPackage("..controller..")
        .should().dependOnClassesThat().resideInAPackage("..repository..");

// 5. 成员规则：Controller 中的 public 方法必须带 @Secured
methods().that().arePublic()
        .and().areDeclaredInClassesThat().resideInAPackage("..controller..")
        .should().beAnnotatedWith(Secured.class);
```

#### 预置的整体架构规则

除了逐条组合类规则，ArchUnit 的 Library API 还提供了一些成体系的规则。

**分层架构**：

```java
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;

layeredArchitecture()
        .consideringAllDependencies()
        .layer("Controller").definedBy("..controller..")
        .layer("Service").definedBy("..service..")
        .layer("Persistence").definedBy("..persistence..")
        .whereLayer("Controller").mayNotBeAccessedByAnyLayer()
        .whereLayer("Service").mayOnlyBeAccessedByLayers("Controller")
        .whereLayer("Persistence").mayOnlyBeAccessedByLayers("Service")
        .check(productionClasses);
```

- `layer("名称").definedBy("包匹配符")`：定义一层包含哪些包。
- `whereLayer("Service").mayOnlyBeAccessedByLayers("Controller")`：Service 层只能被 Controller 层访问。
- `whereLayer("Controller").mayNotBeAccessedByAnyLayer()`：Controller 层不能被任何层访问。

**存量违规冻结**：项目已有大量违规、无法一次性清理时，可以把规则冻结，只阻止新增违规：

```java
import com.tngtech.archunit.library.freeze.FreezingArchRule;

ArchRule frozenRule = FreezingArchRule.freeze(
        noClasses().that().resideInAPackage("..dog..")
                .should().dependOnClassesThat().resideInAnyPackage("..cat..")
);
frozenRule.check(productionClasses);
```

首次运行时会把当前所有违规记录为基线；之后只报告新增的违规，已经修复的违规会自动从基线中移除。默认基线以文本文件保存，可以在 `archunit.properties` 中用 `freeze.store.default.path` 指定目录并提交到版本库。

> 以上写法只需要 `archunit` 核心依赖，配合 JUnit 的 `@Test` 即可运行。


## 引用

- [ArchUnit User Guide](https://www.archunit.org/userguide/html/000_Index.html#)