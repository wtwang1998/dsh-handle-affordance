<div align="center">

<p><img src="icon.svg" width="72" alt="dsh-handle-affordance 图标"></p>

# dsh-handle-affordance

<p><strong>让拖拽手柄一直可见、且跟随指针——DeepSeek Harness 插件</strong><br>
静息时是一条 1px 淡分栏线，指针接近时浮现跟随移动的短段：列边界可察觉，不抢画面。</p>

<p>
  <a href="https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml"><img src="https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="许可证：MIT"></a>
  <a href="https://www.npmjs.com/package/@wtwang1998/dsh-handle-affordance"><img src="https://img.shields.io/npm/v/@wtwang1998%2Fdsh-handle-affordance.svg" alt="npm 版本"></a>
</p>

<p><a href="README.md">English</a> · <strong>简体中文</strong></p>

</div>

## 效果预览

![静息与接近两态（示意图）](docs/preview.svg)

*动画示意图：静息时每条手柄只有两端渐隐的 1px 细线；指针接近时短段（图中高亮）在指针高度淡入并跟随，最后按住细线拖动改变列宽。*

## 行为对照

| 状态 | 宿主默认 | 安装本插件后 |
| --- | --- | --- |
| 静息 | 对话 glow 不可见；外层列手柄完全不画 | 两类手柄都显示一条 1px 分栏线（`border-l2`），两端 64px 渐隐 |
| 指针接近（≤48px） | 悬浮或拖拽前什么都没有 | 短段在指针高度淡入并跟随；外层列线加深到 `border-l4` |
| 拖拽中 | 跟随 glow（仅对话手柄） | 同款跟随 glow；外层列线保持加深 |

拖拽行为本身不变：宽度、钳制、本地持久化全部走宿主逻辑。trajectory 详情面板的列宽手柄不在覆盖范围。

## 安装

**插件页（Web 或桌面版）：** 打开 **Plugins → Add plugin（添加插件）**，在搜索框填写 `@wtwang1998/dsh-handle-affordance`，点击 **Install（安装）**。

**命令行：**

```sh
dsh plugin --profile web add @wtwang1998/dsh-handle-affordance
```

**从本地检出安装：**

```bash
git clone https://github.com/wtwang1998/dsh-handle-affordance.git
```

然后在 Plugins → **Add plugin（添加插件）** 中选择该目录安装。

安装后，Web 版请硬刷新浏览器（`Ctrl+Shift+R`），桌面版请重启应用，使新客户端模块生效。随时可在插件页禁用本插件，恢复宿主默认表现。

## 验证生效（60 秒）

1. 打开任意对话。
2. 把鼠标缓缓移向正文列的左或右边缘——短段会在指针高度淡入。
3. 沿边缘上下移动鼠标——短段跟随移动。
4. 移远后短段淡出，只留淡线。切换会话后再悬停同样有效（迟到挂载的手柄会自动找回）。

## 工作原理

装饰型 bundle：客户端只往 `shell.overlay` 槽渲染一个 `<style>` 元素。用属性选择器（`[data-width-handle]`、`[data-side='sidebar'|'rightbar']`）命中宿主手柄，不依赖哈希过的 CSS Module 类名。passive + rAF 节流的 `pointermove` 效果发布 `--avr-near`（24px 内全亮 → 48px 处为零）与宿主同名的 `--dsh-width-handle-pointer-y`；`MutationObserver` 脏标记负责找回迟到挂载的手柄（对话阶段切换、页面导航后新出现的手柄）。纯 CSS `:hover` 故意不点亮短段——它的 Y 会是旧值；短段只由 JS 接近（新鲜 Y）或宿主拖拽点亮。细节见 [`client.js`](client.js) 的设计注释。

## 排查与故障处理

插件加载失败、或页面出现同步横幅时，见
[docs/TROUBLESHOOTING.zh.md](docs/TROUBLESHOOTING.zh.md)。它把「磁盘上的文件有问题」
和「宿主执行方式有问题」区分开——这两者在横幅里长得一模一样，但处理方式完全不同。

## 兼容性

运行时实测版本：DeepSeek Harness 0.2.2-rc.1 与 0.2.2-rc.5。插件依赖的宿主表面（`data-width-handle`、`data-side`、`shell.overlay`、边框 token）经静态对照确认在 0.2.2-rc.2 至 rc.4 同样存在且一致。若未来宿主改名这些属性，插件会静默失效退回宿主默认（不破坏界面），届时请提 issue。

## 开发与测试

```bash
node --check client.js
node --test test/proximity.test.mjs test/contract.test.mjs test/proximity-dom.test.mjs test/readme.test.mjs test/manifest.test.mjs
```

- `test/proximity.test.mjs`——接近判断纯函数测试。
- `test/contract.test.mjs`——CSS/JS 契约（1px `l2` 细线、两端渐隐、无常驻抓柄、无纯 hover 点亮）。
- `test/manifest.test.mjs`——包清单契约（作用域包名、bundle patch、exports/files 覆盖、locale detail 路径、repository、已声明的 `engines.dsh` 宿主要求）。
- `test/proximity-dom.test.mjs`——假 DOM 集成测试：短段 Y 跟随指针，包括手柄迟到挂载（初始仅外层手柄）的时序场景。
- `test/readme.test.mjs`——文档契约：双份 README 与仓库现实保持一致（安装命令、徽章、截图、测试文件清单）。

## 许可证

[MIT](LICENSE)
