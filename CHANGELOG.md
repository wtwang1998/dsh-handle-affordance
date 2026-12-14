# Changelog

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
