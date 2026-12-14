# Changelog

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
