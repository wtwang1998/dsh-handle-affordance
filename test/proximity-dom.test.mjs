// DOM-integration probe/seam for the proximity effect: drives the real
// component effect with a fake DOM (registry + listeners + rAF) and
// asserts observable writes on handle elements. Scenarios:
//  A) width handle present at mount -> segment Y follows the pointer.
//  B) only outer handles at mount, width handle mounts later (the live
//     bug: stale recollect condition never admits it into the cache).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

globalThis.window = {
  __ModuleLoader__: {
    load(spec) { this._spec = spec; },
  },
};
const clientUrl = pathToFileURL(join(import.meta.dirname, '..', 'client.js')).href;
await import(clientUrl);
const factory = globalThis.window.__ModuleLoader__._spec.factory;

function makeHandle({ left, right, top, widthHandle }) {
  const props = new Map();
  return {
    props,
    isConnected: true,
    hasAttribute: (n) => widthHandle && n === 'data-width-handle',
    toggleAttribute: (n, v) => { if (v) props.set(`attr:${n}`, '1'); else props.delete(`attr:${n}`); },
    style: {
      setProperty: (k, v) => props.set(k, v),
      removeProperty: (k) => props.delete(k),
    },
    getBoundingClientRect: () => ({ left, right, top, width: right - left, height: 800 }),
  };
}

function makeHarness(initialHandles) {
  let registry = [...initialHandles];
  let capturedEffect = null;
  let capturedComponent = null;
  let injectCb = null;
  const fakeReact = {
    createElement: (type, props, child) => ({ type, props, child }),
    useEffect: (fn) => { capturedEffect = fn; },
  };
  const mod = factory((id) => {
    if (id === 'react') return fakeReact;
    throw new Error(`unexpected require: ${id}`);
  });
  mod.apply({
    slots: {
      inject(name, cb) { injectCb = cb; },
      register(opts, component) { capturedComponent = component; return {}; },
    },
  });
  injectCb();
  capturedComponent(); // render: capture effect

  const listeners = {};
  const observers = [];
  let rafCb = null;
  globalThis.document = {
    body: {},
    addEventListener: (t, fn) => { (listeners[t] ??= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
    querySelectorAll: () => [...registry],
  };
  globalThis.MutationObserver = class {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe() {}
    disconnect() {}
  };
  globalThis.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  globalThis.cancelAnimationFrame = () => {};

  const cleanup = capturedEffect();
  return {
    setHandles(next) { registry = [...next]; },
    flushMutations() { for (const o of observers) o.cb([]); },
    move(x, y) {
      for (const fn of listeners.pointermove || []) fn({ clientX: x, clientY: y });
      const cb = rafCb; rafCb = null; cb();
    },
    cleanup,
  };
}

const widthRect = { left: 100, right: 110, top: 200, widthHandle: true };
const outerRect = { left: 520, right: 528, top: 0, widthHandle: false };

test('A: width handle present at mount -> Y follows pointer, far clears', () => {
  const width = makeHandle(widthRect);
  const h = makeHarness([width]);
  h.move(108, 500);
  assert.equal(width.props.get('--dsh-width-handle-pointer-y'), '300px');
  assert.equal(width.props.get('--avr-near'), '1');
  h.move(108, 260);
  assert.equal(width.props.get('--dsh-width-handle-pointer-y'), '60px');
  h.move(400, 260);
  assert.equal(width.props.get('--avr-near'), '0');
  assert.ok(!width.props.has('attr:data-near'));
  h.cleanup();
});

test('B: width handle mounting after outer-only cache still gets followed', () => {
  const outer = makeHandle(outerRect);
  const width = makeHandle(widthRect);
  const h = makeHarness([outer]); // mount-time collect sees only the outer handle
  h.setHandles([outer, width]); // conversation mounts later; outer stays connected
  h.flushMutations(); // MutationObserver delivers the DOM-change signal
  h.move(108, 500);
  assert.equal(width.props.get('--dsh-width-handle-pointer-y'), '300px');
  assert.equal(width.props.get('--avr-near'), '1');
  h.cleanup();
});
