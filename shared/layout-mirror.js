/*
 * TinyTranslate — layout mirror for page direction flips.
 *
 * Flipping `dir` from ltr to rtl (or back) mirrors text flow, flex/grid order
 * and logical CSS properties automatically, but physical properties such as
 * `margin-left`, `padding-right`, `left`, `border-left` or `float: right` stay
 * on the same physical side.  On a left-to-right designed page that leaves
 * gaps on the wrong side and can make text run under floating or positioned
 * images once the page is shown right-to-left (and the other way around).
 *
 * `TTMirror.create(document)` snapshots every element's computed physical
 * spacing before the first direction change.  Afterwards it mirrors
 * left↔right values (as inline overrides) for exactly those elements whose
 * resolved direction differs from their original direction, and puts their
 * original inline styles back when an element is flipped back or the page is
 * restored.  Because the mirror is derived from the resolved original values,
 * pages written with logical properties (padding-inline-start, …) mirror
 * correctly too and are never flipped twice.
 */
(function (global) {
  'use strict';

  // Element subtrees that never contain page layout boxes we should touch.
  const DESCEND_SKIP_TAGS = new Set([
    'HEAD', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'TITLE', 'BASE', 'DATALIST',
    'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'OBJECT', 'EMBED', 'MATH',
  ]);

  // [left inline property, right inline property, computed left key, computed right key]
  const SIDED_PAIRS = [
    ['margin-left', 'margin-right', 'marginLeft', 'marginRight'],
    ['padding-left', 'padding-right', 'paddingLeft', 'paddingRight'],
    ['border-left-width', 'border-right-width', 'borderLeftWidth', 'borderRightWidth'],
    ['border-left-style', 'border-right-style', 'borderLeftStyle', 'borderRightStyle'],
    ['border-left-color', 'border-right-color', 'borderLeftColor', 'borderRightColor'],
    ['border-top-left-radius', 'border-top-right-radius', 'borderTopLeftRadius', 'borderTopRightRadius'],
    ['border-bottom-left-radius', 'border-bottom-right-radius', 'borderBottomLeftRadius', 'borderBottomRightRadius'],
  ];

  // Physical keyword values that point to a side and therefore need swapping.
  const KEYWORD_FLIPS = {
    float: { left: 'right', right: 'left' },
    clear: { left: 'right', right: 'left' },
    'text-align': { left: 'right', right: 'left' },
  };
  const KEYWORD_KEYS = { float: 'float', clear: 'clear', 'text-align': 'textAlign' };

  /**
   * Whether a computed `transform` shifts the element horizontally.  Elements
   * centered/moved with `transform: translateX(...)` (e.g. the common
   * `left: 50%; transform: translateX(-50%)` centering trick) must keep their
   * physical `left`/`right` offsets: moving them to the other side without
   * flipping the transform would push them off-centre.
   */
  function hasHorizontalTranslate(transform) {
    if (!transform || transform === 'none') return false;
    let m = /^matrix\(([^)]+)\)$/.exec(transform);
    if (m) {
      const v = m[1].split(',');
      return Math.abs(parseFloat(v[4]) || 0) > 0.01;
    }
    m = /^matrix3d\(([^)]+)\)$/.exec(transform);
    if (m) {
      const v = m[1].split(',');
      return Math.abs(parseFloat(v[12]) || 0) > 0.01;
    }
    return false;
  }

  /**
   * Compute the inline overrides that mirror an element's computed physical
   * layout.  Returns an empty array for the common symmetric element.
   */
  function buildPatch(cs) {
    const patch = [];
    const push = (prop, value, priority) => {
      patch.push({ prop, value, priority });
    };
    const swapPair = (propL, propR, valL, valR) => {
      if (valL === valR) return;
      push(propL, valR, 'important');
      push(propR, valL, 'important');
    };

    for (const [propL, propR, keyL, keyR] of SIDED_PAIRS) {
      swapPair(propL, propR, cs[keyL], cs[keyR]);
    }
    if (cs.position !== 'static' && !hasHorizontalTranslate(cs.transform)) {
      swapPair('left', 'right', cs.left, cs.right);
    }
    for (const prop of Object.keys(KEYWORD_FLIPS)) {
      const map = KEYWORD_FLIPS[prop];
      const next = map[cs[KEYWORD_KEYS[prop]]];
      if (!next) continue;
      // `text-align` stays normal-priority so the injected
      // `[data-tt-justify="fa"]{text-align:justify !important}` rule keeps
      // winning on translated Persian blocks.
      push(prop, next, prop === 'text-align' ? '' : 'important');
    }
    return patch;
  }

  /**
   * Create a mirror controller bound to one document.
   */
  function create(doc) {
    const view = (doc && doc.defaultView) || global;
    let state = null; // { entries: Array<Entry> }
    let queued = false;

    function computed(elm) {
      try {
        return view.getComputedStyle(elm);
      } catch (err) {
        return null;
      }
    }

    function resolvedDir(el) {
      const cs = computed(el);
      if (!cs) return null;
      return cs.direction === 'rtl' ? 'rtl' : 'ltr';
    }

    function captureElement(elm, entries) {
      const cs = computed(elm);
      if (!cs) return;
      const patch = buildPatch(cs);
      if (!patch.length) return;
      const style = elm.style;
      const saved = patch.map((item) => ({
        prop: item.prop,
        value: style.getPropertyValue(item.prop),
        priority: style.getPropertyPriority(item.prop),
      }));
      entries.push({
        el: elm,
        dir: cs.direction === 'rtl' ? 'rtl' : 'ltr',
        patch,
        saved,
        hadStyle: elm.hasAttribute('style'),
        applied: false,
      });
    }

    /**
     * Snapshot the original (pre-translation) geometry of the whole page.
     * Safe to call repeatedly: only the first call does the work.
     */
    function capture() {
      if (state) return;
      const root = doc && doc.documentElement;
      if (!root) return;
      const entries = [];
      const walk = (elm) => {
        // The extension's own shadow host (and anything opted out) stays put.
        if (elm.hasAttribute && elm.hasAttribute('data-tt-skip')) return;
        captureElement(elm, entries);
        if (DESCEND_SKIP_TAGS.has(elm.tagName)) return;
        for (const child of elm.children) walk(child);
      };
      walk(root);
      state = { entries };
    }

    function setApplied(entry, applied) {
      if (entry.applied === applied) return;
      const style = entry.el.style;
      if (applied) {
        for (const item of entry.patch) {
          style.setProperty(item.prop, item.value, item.priority);
        }
      } else if (!entry.hadStyle) {
        // The page had no inline style attribute: drop every override (and
        // the attribute itself) to return to the exact original state.
        // Chromium keeps the mutated inline declaration pending, and a plain
        // removeAttribute() would leave an empty style="" behind; setting the
        // attribute to "" first flushes that pending state.
        entry.el.setAttribute('style', '');
        entry.el.removeAttribute('style');
      } else {
        // Restore only the declarations we touched; other inline styles the
        // page had (or added meanwhile) stay as they are.
        for (const item of entry.saved) {
          if (item.value) style.setProperty(item.prop, item.value, item.priority);
          else style.removeProperty(item.prop);
        }
      }
      entry.applied = applied;
    }

    /**
     * Reconcile inline mirror overrides with the elements' current resolved
     * direction.  Elements whose direction differs from the snapshot get the
     * mirrored values; the rest get their original inline styles back.
     */
    function sync() {
      const cur = state;
      if (!cur || !cur.entries.length) return;
      const entries = cur.entries;
      const want = new Array(entries.length);
      // Read all directions first, write afterwards: interleaving reads and
      // inline-style writes would force a style recalculation per element.
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const dir = entry.el.isConnected ? resolvedDir(entry.el) : null;
        want[i] = dir != null && dir !== entry.dir;
      }
      for (let i = 0; i < entries.length; i++) setApplied(entries[i], want[i]);
    }

    /** Coalesce syncs requested during one synchronous block (one DOM task). */
    function schedule() {
      if (!state || queued) return;
      queued = true;
      const run = () => {
        if (!queued) return;
        queued = false;
        sync();
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(run);
      else Promise.resolve().then(run);
    }

    /** Apply any pending sync right now. */
    function flush() {
      queued = false;
      sync();
    }

    /** Undo every mirror override and forget the snapshot. */
    function restore() {
      const cur = state;
      state = null;
      queued = false;
      if (!cur) return;
      for (const entry of cur.entries) setApplied(entry, false);
    }

    return { capture, sync, schedule, flush, restore };
  }

  const api = { create, buildPatch };
  global.TTMirror = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
