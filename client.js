// Pure proximity maths (no DOM), unit-tested in test/proximity.test.mjs.
//
// Everything below lives inside one IIFE on purpose. The host concatenates a
// batch of client plugins into a SINGLE classic script, and classic scripts
// share the page's global lexical environment. A top-level `const`/`let` here
// therefore (a) collides with any other plugin reusing the name and (b)
// survives an interrupted batch, so the loader's one-resource fallback would
// re-execute this file and die with
//   SyntaxError: Identifier 'NEAR_INNER_PX' has already been declared
// before `__ModuleLoader__.load` runs, leaving the plugin unregistered with no
// way to recover — every retry replays the same parse error.
// Keep this wrapper: nothing in this file may declare a top-level binding.
(function () {
const NEAR_INNER_PX = 24;
const NEAR_OUTER_PX = 48;

function horizontalGap(rect, x) {
  return Math.max(rect.left - x, x - rect.right, 0);
}

function nearLevel(gap, inner = NEAR_INNER_PX, outer = NEAR_OUTER_PX) {
  if (gap <= inner) return 1;
  if (gap >= outer) return 0;
  return 1 - (gap - inner) / (outer - inner);
}

function pointerOffsetY(clientY, rectTop) {
  return clientY - rectTop;
}

const factory = function (require) {
  const React = require('react');
  const h = React.createElement;

  // Design (grilling rounds 1-2, Apple-style restraint):
  // - Resting: a single 1px l2 seam with 64px faded ends; no grabber.
  // - Conversation segment (::before) reuses the host glow geometry
  //   (16px l4 core, fading 36px either side of the pointer Y) and only
  //   appears when JS proximity publishes --avr-near or while the host
  //   is dragging (both with a fresh Y); pure CSS :hover deliberately
  //   does not reveal it, because that Y would be stale. The effect
  //   below publishes the same --dsh-width-handle-pointer-y the host
  //   uses while dragging.
  // - Outer column handles: resting seam only; deepen to l4 on
  //   hover/near/drag. No grabber ever.
  // Attribute selectors (not hashed CSS-module classes) keep this working
  // across host class renames; the extra element in each selector
  // outranks host resting rules without !important.
  // Assumption: a div with data-side='sidebar'/'rightbar' is only the
  // AppFrame DragHandle; re-check this when the host upgrades.
  const CSS = `
div[data-width-handle]::after {
  width: 1px;
  background: linear-gradient(to bottom, transparent 0, var(--dsw-alias-border-l2) 64px, var(--dsw-alias-border-l2) calc(100% - 64px), transparent 100%);
  opacity: 1;
}
div[data-width-handle]::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  border-radius: 2px;
  background: linear-gradient(
    to bottom,
    transparent calc(var(--dsh-width-handle-pointer-y, 50%) - 36px),
    var(--dsw-alias-border-l4) calc(var(--dsh-width-handle-pointer-y, 50%) - 8px),
    var(--dsw-alias-border-l4) calc(var(--dsh-width-handle-pointer-y, 50%) + 8px),
    transparent calc(var(--dsh-width-handle-pointer-y, 50%) + 36px)
  );
  opacity: var(--avr-near, 0);
  transition: opacity 120ms ease;
  pointer-events: none;
}
div[data-width-handle='left']::before { right: 4px; }
div[data-width-handle='right']::before { left: 4px; }
div[data-width-handle][data-dragging]::before { opacity: 1; }
div[data-side='sidebar']::after,
div[data-side='rightbar']::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(50% - 0.5px);
  width: 1px;
  background: linear-gradient(to bottom, transparent 0, var(--dsw-alias-border-l2) 64px, var(--dsw-alias-border-l2) calc(100% - 64px), transparent 100%);
  opacity: 1;
  pointer-events: none;
}
div[data-side='sidebar']:hover::after,
div[data-side='rightbar']:hover::after,
div[data-side='sidebar'][data-near]::after,
div[data-side='rightbar'][data-near]::after,
div[data-side='sidebar'][data-dragging]::after,
div[data-side='rightbar'][data-dragging]::after {
  background: linear-gradient(to bottom, transparent 0, var(--dsw-alias-border-l4) 64px, var(--dsw-alias-border-l4) calc(100% - 64px), transparent 100%);
  opacity: 1;
}
`;

  function AlwaysVisibleResizeHandles() {
    React.useEffect(() => {
      let raf = null;
      let px = -9999;
      let py = -9999;
      let handles = [];
      let dirty = false;
      let observer = null;
      const collect = () => {
        handles = Array.from(document.querySelectorAll(
          "[data-width-handle],[data-side='sidebar'],[data-side='rightbar']",
        ));
      };
      const tick = () => {
        raf = null;
        if (dirty || handles.length === 0 || handles.some((el) => !el.isConnected)) {
          collect();
          dirty = false;
        }
        for (const el of handles) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;
          const level = nearLevel(horizontalGap(rect, px));
          el.toggleAttribute('data-near', level > 0);
          if (el.hasAttribute('data-width-handle')) {
            el.style.setProperty('--avr-near', String(level));
            if (level > 0) {
              el.style.setProperty('--dsh-width-handle-pointer-y', `${pointerOffsetY(py, rect.top)}px`);
            }
          }
        }
      };
      const onMove = (event) => {
        px = event.clientX;
        py = event.clientY;
        if (raf === null) raf = requestAnimationFrame(tick);
      };
      try {
        document.addEventListener('pointermove', onMove, { passive: true });
        collect();
        try {
          if (typeof MutationObserver === 'function' && document.body) {
            // Handles mount lazily (conversation phase, navigation); the
            // cache must admit late arrivals even while cached outer
            // handles stay connected. Observer only sets the dirty flag;
            // recollect happens on the next pointermove tick.
            observer = new MutationObserver(() => { dirty = true; });
            observer.observe(document.body, { childList: true, subtree: true });
          }
        } catch {
          observer = null; // disconnect-check recollect still applies
        }
      } catch {
        return undefined; // proximity degraded; resting seam still applies
      }
      return () => {
        if (observer) observer.disconnect();
        document.removeEventListener('pointermove', onMove);
        if (raf !== null) cancelAnimationFrame(raf);
        for (const el of handles) {
          el.toggleAttribute('data-near', false);
          el.style.removeProperty('--avr-near');
          el.style.removeProperty('--dsh-width-handle-pointer-y');
        }
      };
    }, []);
    return h('style', null, CSS);
  }

  return {
    inject: ['slots'],
    apply(ctx) {
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: 'always-visible-resize-handles', order: 5,
      }, AlwaysVisibleResizeHandles));
    },
  };
};

window.__ModuleLoader__.load({
  id: '@wtwang1998/dsh-handle-affordance',
  factory,
});

// Exposed for the node test seam only; the host loader ignores extra props.
// Guarded: if the loader froze the factory, a throw here must not fail
// module registration (styles matter more than the test seam).
try {
  factory.proximity = { horizontalGap, nearLevel, pointerOffsetY };
} catch {
  // ignore: proximity helpers unavailable, plugin still styles handles
}
})();
