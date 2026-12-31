/*
 * TinyTranslate — small pool of engine workers.
 *
 * The bundled WASM translation engine is single-threaded: one Worker can only
 * run one translation at a time.  This pool spreads concurrent requests over a
 * few Workers (each with its own loaded model copy), which is what makes page
 * translation faster on multi-core machines.  Workers are created lazily, only
 * when requests actually need them, and never exceed `size`.
 *
 * Used by the offscreen document (production) and the preview pages (DEV).
 */
(function (global) {
  'use strict';

  const TT = global.TT || (global.TT = {});

  TT.createEnginePool = function createEnginePool(options) {
    const opts = options || {};
    const workerUrl = opts.workerUrl;
    if (!workerUrl) throw new Error('engine pool: workerUrl is required');
    const size = Math.max(1, Math.floor(Number(opts.size) || 1));
    const slots = [];
    const queue = [];

    function resetSlot(slot, error) {
      if (slot.dead) return;
      slot.dead = true;
      slot.ready = null;
      try {
        slot.worker.terminate();
      } catch (err) {
        /* ignore */
      }
      for (const waiter of slot.pending.values()) waiter.reject(error || new Error('موتور ترجمه بازنشانی شد.'));
      slot.pending.clear();
      const idx = slots.indexOf(slot);
      if (idx >= 0) slots.splice(idx, 1);
    }

    function createSlot() {
      const slot = { worker: null, seq: 0, pending: new Map(), ready: null, current: null, dead: false };
      const worker = new Worker(workerUrl);
      slot.worker = worker;
      worker.onmessage = (ev) => {
        const m = ev.data || {};
        const waiter = slot.pending.get(m.id);
        if (!waiter) return;
        slot.pending.delete(m.id);
        if (m.type === 'error') waiter.reject(new Error(m.message || 'خطای موتور ترجمه'));
        else waiter.resolve(m);
      };
      const fail = (message) => {
        resetSlot(slot, new Error(message || 'موتور ترجمه متوقف شد.'));
        pump();
      };
      worker.onerror = (ev) => {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        fail((ev && ev.message) || 'موتور ترجمه متوقف شد.');
      };
      worker.onmessageerror = () => fail('پیام نامعتبر از موتور ترجمه دریافت شد.');
      return slot;
    }

    function callWorker(slot, message) {
      if (slot.dead) return Promise.reject(new Error('موتور ترجمه بازنشانی شد.'));
      const id = ++slot.seq;
      return new Promise((resolve, reject) => {
        slot.pending.set(id, { resolve, reject });
        try {
          slot.worker.postMessage(Object.assign({}, message, { id }));
        } catch (err) {
          slot.pending.delete(id);
          reject(err);
        }
      });
    }

    function ensureReady(slot) {
      if (!slot.ready) {
        const p = callWorker(slot, { type: 'init' }).catch((err) => {
          if (slot.ready === p) slot.ready = null;
          throw err;
        });
        slot.ready = p;
      }
      return slot.ready;
    }

    async function runTask(slot, item) {
      try {
        try {
          await ensureReady(slot);
        } catch (err) {
          resetSlot(slot, err);
          throw err;
        }
        const res = await callWorker(slot, item.message);
        item.resolve(res);
      } catch (err) {
        item.reject(err);
      } finally {
        slot.current = null;
        pump();
      }
    }

    function pump() {
      while (queue.length) {
        let slot = null;
        for (const s of slots) {
          if (!s.dead && !s.current) {
            slot = s;
            break;
          }
        }
        if (!slot) {
          if (slots.length >= size) return;
          try {
            slot = createSlot();
          } catch (err) {
            const failed = queue.shift();
            failed.reject(err);
            continue;
          }
          slots.push(slot);
        }
        const item = queue.shift();
        slot.current = item;
        runTask(slot, item);
      }
    }

    function schedule(message) {
      return new Promise((resolve, reject) => {
        queue.push({ message, resolve, reject });
        pump();
      });
    }

    function stats() {
      return {
        size,
        workers: slots.length,
        busy: slots.filter((s) => !!s.current).length,
        queued: queue.length,
        ready: slots.some((s) => !!s.ready),
      };
    }

    function close() {
      const error = new Error('موتور ترجمه بسته شد.');
      for (const item of queue.splice(0)) item.reject(error);
      for (const slot of slots.slice()) resetSlot(slot, error);
    }

    return { schedule, stats, close, size };
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
