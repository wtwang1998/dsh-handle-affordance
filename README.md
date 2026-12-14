<div align="center">

<p><img src="icon.svg" width="72" alt="dsh-handle-affordance icon"></p>

# dsh-handle-affordance

<p><strong>Always-visible, pointer-following resize handles for DeepSeek Harness</strong><br>
A 1px resting seam and a short segment that follows your cursor — column dividers discoverable, without visual noise.</p>

<p>
  <a href="https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml"><img src="https://github.com/wtwang1998/dsh-handle-affordance/actions/workflows/test.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <a href="https://www.npmjs.com/package/@wtwang1998/dsh-handle-affordance"><img src="https://img.shields.io/npm/v/@wtwang1998%2Fdsh-handle-affordance.svg" alt="npm version"></a>
</p>

<p><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

</div>

## Preview

![Resting and approach states (illustration)](docs/preview.svg)

*Animated illustration: at rest each handle shows only a 1px seam with faded ends; on approach a short segment (highlighted) fades in at the pointer's height and follows it — then drags the seam to resize the column.*

## Behavior

| State | Host default | With this plugin |
| --- | --- | --- |
| At rest | Conversation glow invisible; outer column handles draw nothing at all | A single 1px seam (`border-l2`) with 64px faded ends on both handle types |
| Pointer approaches (≤48px) | Nothing until hover or drag | A short segment fades in at the pointer's Y and follows it; outer column lines deepen to `border-l4` |
| Dragging | Following glow (conversation only) | Same host follow glow; outer column lines stay deepened |

Nothing about drag behavior changes: widths, clamping, and persistence are
all the host's. The trajectory details panel's resize handle is not covered.

## Install

**Plugins page (Web or Desktop):** open **Plugins → Add plugin**, search
`@wtwang1998/dsh-handle-affordance`, and click **Install**.

**CLI:**

```sh
dsh plugin --profile web add @wtwang1998/dsh-handle-affordance
```

**From a local checkout:**

```bash
git clone https://github.com/wtwang1998/dsh-handle-affordance.git
```

then point Plugins → **Add plugin** at that directory.

After installing, hard-refresh the browser (`Ctrl+Shift+R`) in Web, or
restart the Desktop app, so the new client module generation loads.
Disable the plugin on the Plugins page at any time to restore host defaults.

## Verify it works (60 seconds)

1. Open any conversation.
2. Move the pointer slowly toward the left or right edge of the text
   column — a short segment fades in at the pointer's height.
3. Move the pointer up and down along the edge — the segment follows.
4. Move away — the segment fades out, leaving only the faint seam. Doing
   the same after switching sessions also works (handles mounted late are
   recollected automatically).

## How it works

A decoration-style bundle whose client half renders a single `<style>`
element into `shell.overlay`. Attribute selectors (`[data-width-handle]`,
`[data-side='sidebar'|'rightbar']`) target the host handles without
depending on hashed CSS-module class names. A passive, rAF-throttled
`pointermove` effect publishes `--avr-near` (24px full → 48px zero) and the
host's own `--dsh-width-handle-pointer-y`; a `MutationObserver` dirty flag
recollects handles that mount late (conversation phase changes,
navigation). Pure-CSS `:hover` deliberately does not reveal the segment —
its Y would be stale; the segment only appears with a fresh Y from JS
proximity or host dragging. See the design comments in
[`client.js`](client.js).

## Troubleshooting

If the plugin stops loading, or the page shows a client-sync banner, see
[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md). It separates "the file on
disk is wrong" from "the host executed it wrong" — two cases that look
identical in the banner and have completely different fixes.

## Compatibility

Runtime-verified on DeepSeek Harness 0.2.2-rc.1 and 0.2.2-rc.5. The host
surfaces this plugin uses (`data-width-handle`, `data-side`,
`shell.overlay`, border tokens) were also checked present and unchanged in
0.2.2-rc.2–rc.4. If a future host renames those attributes, the plugin
degrades silently to host defaults (no breakage) — please file an issue.

## Development

```bash
node --check client.js
node --test test/proximity.test.mjs test/contract.test.mjs test/proximity-dom.test.mjs test/readme.test.mjs test/manifest.test.mjs
```

- `test/proximity.test.mjs` — the proximity maths (pure functions).
- `test/contract.test.mjs` — the CSS/JS contract (1px `l2` seam, faded
  ends, no resting gripper, no pure-hover reveal).
- `test/manifest.test.mjs` — the package manifest contract (scoped name,
  bundle patch, exports/files coverage, locale detail paths, repository,
  declared `engines.dsh` host requirement).
- `test/proximity-dom.test.mjs` — fake-DOM integration: the segment Y
  follows the pointer, including handles that mount after the outer-only
  initial cache.
- `test/readme.test.mjs` — this documentation stays aligned with the
  repository (install commands, badges, screenshots, test files).

## License

[MIT](LICENSE)
