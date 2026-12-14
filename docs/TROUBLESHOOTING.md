# Troubleshooting

Real failures this plugin has hit, and how to tell them apart. Every command
below is safe to run against a local Host.

## The banner says the plugin never registered

Symptom: the page shows

```
client-modules: could not load "@wtwang1998/dsh-handle-affordance": …:
loaded without registering "@wtwang1998/dsh-handle-affordance" via __ModuleLoader__.load
```

and pressing **Retry this page's sync** changes nothing.

First, establish whether the file on disk is actually wrong:

```bash
node --check node_modules/@wtwang1998/dsh-handle-affordance/client.js
grep -n "__ModuleLoader__.load" node_modules/@wtwang1998/dsh-handle-affordance/client.js
```

If both pass, the file is fine and the failure is in *how it was executed*.

### Why this happens

The Host concatenates a batch of client plugins into **one classic script**.
Classic scripts share the page's global lexical environment, so a top-level
`const` or `let` in a plugin lands in that shared scope and stays there even
after the plugin's entry is removed.

Removing and reinstalling the plugin makes the loader drop the factory and
re-fetch the plugin through its one-resource URL. That replay re-executes the
same file in the same page, and if the file declares top-level bindings the
replay dies during parsing:

```
SyntaxError: Identifier 'NEAR_INNER_PX' has already been declared
```

Parsing fails, so not a single statement runs, `__ModuleLoader__.load` is never
called, and every retry repeats exactly the same parse error. The plugin cannot
recover by itself.

### Fix

Upgrade to 1.0.2 or newer: the module body now lives inside an IIFE with no
top-level bindings, so a replay is harmless. After upgrading, hard-refresh the
page (`Ctrl+Shift+R`).

If you are maintaining a client plugin of your own: never declare a top-level
`const`/`let`/`class` in the built `client.js`. Wrap the body, or inline the
factory as the official template does.

## The Host answers 404 for the plugin script

Confirm which `rev` the page is asking for and which ones the Host still serves:

```bash
# the URL from the banner, or from __DSH_BOOT__
curl -s -o /dev/null -w '%{http_code}\n' \
  'http://127.0.0.1:<port>/plugins/??@wtwang1998/dsh-handle-affordance/client.js&rev=<rev>'
```

The `rev` in that URL is **not** a content hash. The Host derives it from the
file's `mtime`, `ctime` and `size`, and `ctime` changes on any reinstall even
when the bytes are identical. So a reinstall of the same content produces a new
`rev`, while the running Host may still answer only the old one — old `rev`
returns 200, the freshly computed one returns 404.

This is harmless for the page (it keeps using the `rev` it was given) and
harmless for correctness (the served bytes are identical). Restart the Host if
you want the bookkeeping to settle.

## I changed the code and the page did not change

Bundle responses carry `cache-control: public, max-age=31536000, immutable` and
are addressed by a `rev`-bearing URL. The same URL will not be re-fetched.

- Real code change → `rev` changes → new URL → the page picks it up on reload.
- Same bytes → same `rev` → same URL → the browser legitimately reuses its copy.

Hard-refresh (`Ctrl+Shift+R`) before concluding that a change did nothing.

## Related

- [DETAIL.md](DETAIL.md) — what the plugin renders and which host surfaces it uses.
- Upstream reports of the two host-side fragilities above:
  [deepseek-harness#15580](https://github.com/deepseek-ai/deepseek-harness/discussions/15580).
