# dsh-handle-affordance

[![CI](https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml/badge.svg)](https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

让 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的拖拽手柄一直可见、且跟随指针——静息时是一条 1px 淡分栏线，指针接近时浮现跟随移动的短段，列边界可察觉、不抢画面。

[English README](README.md)

## 为什么

DSH 的列宽与对话正文宽度拖拽手柄在静息时完全不可见：正文手柄的 glow 只在悬浮/拖拽时出现，外层列宽手柄则什么都不画。复制文字时如果从列边缘附近起手，会误拖到那条看不见的命中带，把 pane 改窄。

这个插件让边界以克制的方式可察觉：

- **静息时**——对话正文手柄与外层列宽手柄都只显示一条 1px 分栏线（宿主 `border-l2` token），两端 64px 渐隐，读起来是正常边框而非条带。
- **接近时**——指针距对话手柄 48px 以内，短段（复用宿主 glow 几何、`border-l4` 实芯）淡入并跟随指针 Y；外层列线加深到 `border-l4`。
- **拖拽时**——短段像宿主原生 glow 一样跟随指针；外层列线保持加深。

拖拽行为本身不变：宽度、钳制、本地持久化全部走宿主逻辑。trajectory 详情面板的列宽手柄不在覆盖范围。关闭插件即恢复宿主原样。

## 安装

在 DSH 的 **Plugins（插件）** 页面添加 `@wtwang1998/dsh-handle-affordance`，或从本地检出安装：

```bash
git clone https://github.com/wtwang1998/dsh-handle-affordance.git
```

然后在 Plugins → **Add plugin（添加插件）** 中选择该目录安装。安装后请刷新一次 DSH 窗口，使新的客户端模块代数生效。

## 实现原理

装饰型 bundle：客户端只往 `shell.overlay` 槽渲染一个 `<style>` 元素。用属性选择器（`[data-width-handle]`、`[data-side='sidebar'|'rightbar']`）命中宿主手柄，不依赖哈希过的 CSS Module 类名。passive + rAF 节流的 `pointermove` 效果发布 `--avr-near`（24px 内全亮 → 48px 处为零）与宿主同名的 `--dsh-width-handle-pointer-y`；`MutationObserver` 脏标记负责找回迟到挂载的手柄（如对话阶段切换、页面导航后新出现的手柄）。纯 CSS `:hover` 故意不点亮短段——它的 Y 会是旧值。细节见 [`client.js`](client.js) 的设计注释。

## 开发与测试

```bash
node --check client.js
node --test test/proximity.test.mjs test/contract.test.mjs test/proximity-dom.test.mjs
```

- `test/proximity.test.mjs`——接近判断的纯函数测试。
- `test/contract.test.mjs`——CSS/JS 契约（1px l2 细线、两端渐隐、无常驻抓柄、无纯 hover 点亮）。
- `test/proximity-dom.test.mjs`——假 DOM 集成测试：短段 Y 跟随指针，包括手柄迟到挂载的时序场景。

## 许可证

[MIT](LICENSE)
