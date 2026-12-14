# Changelog

## 1.0.3 — 2026-12-14

### 变更

- 新增排查手册 [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md) 与
  [`docs/TROUBLESHOOTING.zh.md`](docs/TROUBLESHOOTING.zh.md)：把「磁盘上的文件有问题」
  与「宿主执行方式有问题」区分开——这两者在页面横幅里长得一模一样，处理方式却完全不同。
  手册还记录了经典脚本共享全局作用域导致的注册死局（1.0.2 修复的那个）、`rev` 由
  `stat` 派生导致重装后新旧 `rev` 并存的 404、以及 `immutable` 缓存造成的
  「改了代码没变化」。
- 两份 README 各自链接对应语言的手册。
- 新增契约测试：手册存在、各语言 README 链到自己的那份、三个事故锚点不丢失。

### 无代码变更

`client.js` 与 1.0.2 逐字节一致，无视觉变化；本次只是让排查文档随包分发，用户在自己
的 `node_modules` 里就能读到。

### 发布链路

- 已存在的版本会校验其 provenance 提交与本次标签是否一致，不一致即失败——避免给错误的
  提交挂 Release 说明。
- npm 传播等待窗口放宽为 30×15s（1.0.2 实测约 4 分钟才进入 `dist-tags.latest`）。

### 升级

无需刷新缓存，也没有迁移动作；但如果你正是为了排查横幅问题而来，升级后仍建议硬刷新一次
页面（`Ctrl+Shift+R`）。

## 1.0.2 — 2026-12-14

### 症状

插件页面横幅报 `loaded without registering … via __ModuleLoader__.load`，
点「重试本页面同步」永远无效。此时磁盘上的 `client.js` 正常、服务端返回 200
且正文与磁盘逐字节一致——文件本身没有任何问题。

### 根因

宿主把一批客户端插件拼接成**一条经典脚本**执行，而经典脚本共享页面的全局
词法环境。1.0.1 的 `client.js` 在 `__ModuleLoader__.load` 之前声明了 6 个顶层
`const`（`NEAR_INNER_PX`、`NEAR_OUTER_PX`、`horizontalGap`、`nearLevel`、
`pointerOffsetY`、`factory`），这些绑定在脚本实例化阶段就进入全局词法环境，
且**不会随插件条目被移除而消失**。

一次普通的插件重装即可触发：页面加载时插件注册成功、顶层 `const` 留在全局；
随后移除并重新安装，加载器 `drop()` 删掉工厂并把重取目标设为单资源 URL；
重放这份脚本时在**解析阶段**抛
`SyntaxError: Identifier 'NEAR_INNER_PX' has already been declared`，一条语句
都没执行，`load` 从未被调用。重试重放同一 URL，因此永远重复同一错误。

### 修复

- 整个模块体包进 IIFE，**顶层零绑定**，脚本可被安全重放；用注释固化该不变量，
  防止后续改动把声明移回顶层。
- 新增回归测试：以经典脚本执行两次不得抛错（旧版在该测试上必然失败）。

### 验证

- 全量测试 32/32 通过；阴性对照确认旧版重放报 `SyntaxError`、新版正常。
- 本机经 `link:` 验证后切回 registry 安装，重启宿主后页面正常、横幅消失、
  分隔条手柄可正常显示与拖动。

### 发布链路

- 发布工作流新增「已存在版本的来源校验」：标签指向的提交与该版本实际发布自的
  提交不一致时失败，避免给错误提交挂 Release 说明。
- npm 传播等待窗口由 6×10s 放宽为 30×15s（1.0.2 实测约 4 分钟才出现在
  `dist-tags.latest`）。

### 上游

宿主侧两个脆弱点已上报：批次脚本与单资源回退脚本共享全局词法域；`rev` 由
`ctime` 派生导致内容未变的重装出现旧 `rev` 可用、新 `rev` 404。
见 deepseek-ai/deepseek-harness Discussion #15580。

## 1.0.1 — 2026-12-14

- Declare the host requirement (`engines.dsh`: `DSH >=0.2.2-rc.1`) so
  dsh-market shows compatibility instead of "undeclared". No code changes.

## 1.0.0 — 2026-12-11

Initial public release.

- Resting 1px seam with 64px faded ends on conversation-width and outer
  column resize handles (`border-l2`), no resting gripper.
- Pointer-approach feedback: within 48px (full at 24px) a short segment
  fades in and follows the pointer Y; published via the host's own
  `--dsh-width-handle-pointer-y` custom property.
- Drag feedback reuses the host's following glow; outer column lines
  deepen to `border-l4` on approach, hover, or drag.
- Late-mounted handles are recollected via a `MutationObserver` dirty
  flag, so handles appearing after navigation or phase changes are found.
- Pure-CSS `:hover` deliberately does not reveal the segment (its Y would
  be stale); segment shows only with a fresh Y from JS proximity or
  host dragging.
