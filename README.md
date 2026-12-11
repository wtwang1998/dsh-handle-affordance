# dsh-handle-affordance

[![CI](https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml/badge.svg)](https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Always-visible, pointer-following resize handles for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — a 1px resting seam and a short segment that follows your cursor, so column dividers are discoverable without visual noise.

[中文说明](README.zh-CN.md)

## Why

DSH's column and conversation-width drag handles are invisible at rest: the
conversation-width glow only appears on hover/drag, and the outer column
handles draw nothing at all. When you start a text selection near a column
edge, you can accidentally grab the invisible strip and resize a pane you
only meant to read.

This plugin makes those boundaries perceivable, quietly:

- **At rest** — a single 1px seam (`--dsw-alias-border-l2`) with 64px faded
  ends on both the conversation-width handles and the outer column handles.
  It reads as a normal divider, not a bar.
- **On approach** — within 48px of a conversation handle, a short segment
  (the host's own glow geometry, `border-l4` core) fades in and follows
  your pointer's Y. Outer column lines deepen to `border-l4`.
- **While dragging** — the segment follows the pointer exactly like the
  host's native drag glow; outer lines stay deepened.

Nothing about drag behavior changes: widths, clamping, and persistence are
all the host's. The trajectory details panel's resize handle is not covered.
Disable the plugin to restore host defaults.

## Install

In DSH, open **Plugins** and add `@wtwang1998/dsh-handle-affordance`, or
install from a local checkout:

```bash
git clone https://github.com/wtwang1998/dsh-handle-affordance.git
```

then point Plugins → **Add plugin** at that directory. After installing,
refresh the DSH window once so the new client module generation loads.

## How it works

A decoration-style bundle whose client half renders a single `<style>`
element into `shell.overlay`. Attribute selectors (`[data-width-handle]`,
`[data-side='sidebar'|'rightbar']`) target the host handles without
depending on hashed CSS-module class names. A passive, rAF-throttled
`pointermove` effect publishes `--avr-near` (24px full → 48px zero) and the
host's own `--dsh-width-handle-pointer-y`; a `MutationObserver` dirty flag
recollects handles that mount late (conversation phase changes, navigation).
Pure-CSS `:hover` deliberately does not reveal the segment — its Y would be
stale. See the design comments in [`client.js`](client.js).

## Development

```bash
node --check client.js
node --test test/proximity.test.mjs test/contract.test.mjs test/proximity-dom.test.mjs
```

- `test/proximity.test.mjs` — the proximity maths (pure functions).
- `test/contract.test.mjs` — the CSS/JS contract (1px `l2` seam, faded
  ends, no resting gripper, no pure-hover reveal).
- `test/proximity-dom.test.mjs` — fake-DOM integration: the segment Y
  follows the pointer, including handles that mount after the outer-only
  initial cache.

## License

[MIT](LICENSE)
