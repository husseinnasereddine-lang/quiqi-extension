// "Message courier": keeps Freshchat working at normal speed in a hidden tab, while the order page stays
// in front. Chrome slows a hidden tab's timers to one a second and stops its screen updates, which
// Freshchat's fields wait for. A worker's timers keep their speed. background.js adds this early.

if (!window.__quiqiTimer) {
  const waiting = new Map();
  let worker = null, n = 0;
  try {
    worker = new Worker(URL.createObjectURL(new Blob(["onmessage = (e) => setTimeout(() => postMessage(e.data[0]), e.data[1]);"])));
    worker.onmessage = (e) => { const f = waiting.get(e.data); waiting.delete(e.data); if (f) f(); };
  } catch (e) { /* normal timers only */ }
  // Runs f once after ms, by whichever timer answers first.
  window.__quiqiTimer = (f, ms) => {
    let done = false;
    const once = () => { if (!done) { done = true; f(); } };
    setTimeout(once, ms);
    if (worker) { waiting.set(++n, once); worker.postMessage([n, ms]); }
  };
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window), cancelled = new Set();
  window.requestAnimationFrame = (f) => {
    let done = false;
    const id = raf((t) => { if (!done) { done = true; f(t); } });
    if (document.hidden) window.__quiqiTimer(() => { if (!done && !cancelled.delete(id)) { done = true; caf(id); f(performance.now()); } }, 16);
    return id;
  };
  window.cancelAnimationFrame = (id) => { if (document.hidden) cancelled.add(id); caf(id); };
}
