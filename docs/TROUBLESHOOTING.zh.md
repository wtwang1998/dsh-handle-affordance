# 排查与故障处理

这里记录本插件真实踩过的故障、如何区分它们。下面所有命令都可以安全地对本机 Host 执行。

## 横幅显示插件「从未注册」

症状：页面显示

```
client-modules: could not load "@wtwang1998/dsh-handle-affordance": …:
loaded without registering "@wtwang1998/dsh-handle-affordance" via __ModuleLoader__.load
```

点「重试本页面同步」没有任何变化。

第一步：先确认磁盘上的文件本身有没有问题。

```bash
node --check node_modules/@wtwang1998/dsh-handle-affordance/client.js
grep -n "__ModuleLoader__.load" node_modules/@wtwang1998/dsh-handle-affordance/client.js
```

两条都通过，说明文件没问题，故障出在**它被怎么执行**上。

### 为什么会出现

宿主把一批客户端插件拼接成**一条经典脚本**执行。经典脚本共享页面的全局词法环境，
所以插件顶层的 `const`／`let` 会落进这个共享作用域，**即使插件条目被移除也不会消失**。

把插件卸载再重装时，加载器会删掉它的工厂，并通过**单资源 URL** 重新拉取。这次重放
在同一个页面里再执行一遍同一份文件；只要文件声明了顶层绑定，重放就会在**解析阶段**失败：

```
SyntaxError: Identifier 'NEAR_INNER_PX' has already been declared
```

解析失败意味着一条语句都没执行，`__ModuleLoader__.load` 从未被调用，而每次重试都会
精确重复同一个解析错误——插件无法自行恢复。

### 修复

升级到 1.0.2 或更新版本：模块体已包进 IIFE、顶层零绑定，重放无害。升级后硬刷新页面
（`Ctrl+Shift+R`）。

如果你在维护自己的客户端插件：产出的 `client.js` **不要在顶层声明**
`const`／`let`／`class`。把模块体包起来，或按官方模板把工厂内联进 `load({...})`。

## 宿主对该插件脚本返回 404

先确认页面请求的是哪个 `rev`，以及宿主还在应答哪些：

```bash
# URL 来自横幅，或来自 __DSH_BOOT__
curl -s -o /dev/null -w '%{http_code}\n' \
  'http://127.0.0.1:<port>/plugins/??@wtwang1998/dsh-handle-affordance/client.js&rev=<rev>'
```

URL 里的 `rev` **不是内容哈希**。宿主用文件的 `mtime`、`ctime` 与 `size` 派生它，而
`ctime` 在任何重装时都会变——即使字节完全相同。所以「内容没变的重装」会产生新 `rev`，
而运行中的宿主可能仍在应答旧的那一个：旧 `rev` 返回 200，现算出来的新 `rev` 返回 404。

这对页面无害（它一直用被下发的那个 `rev`），对正确性也无害（吐出的字节完全一致）。
想让账本归零，重启宿主即可。

## 改了代码，页面却没变化

脚本响应带 `cache-control: public, max-age=31536000, immutable`，并且按带 `rev` 的 URL
寻址。同一个 URL 不会被重新拉取。

- 代码真的变了 → `rev` 变 → 新 URL → 刷新即生效；
- 字节没变 → 同一个 `rev` → 同一个 URL → 浏览器复用自己的副本完全合理。

下结论前先硬刷新（`Ctrl+Shift+R`）。

## 相关

- [DETAIL.zh.md](DETAIL.zh.md) —— 插件渲染了什么、依赖哪些宿主表面。
- 上述两个宿主侧脆弱点的上游报告：
  [deepseek-harness#15580](https://github.com/deepseek-ai/deepseek-harness/discussions/15580)。
