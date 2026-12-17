// Quiqi panel on Quiqdash order pages (business-ae-beta.quiqup.com/order/<id>).
// qd-hook.js passes the order's client details; this shows them with an "Open as client" button.

(() => {
  // Not inside the private window where support is logged in as the client.
  if (chrome.extension && chrome.extension.inIncognitoContext) return;

  const ORDER_URL = /^\/order\/(\d+)/;
  let host, shadow, order = null, collapsed = false, lastMode = ""; // lastMode: entrance plays once (v0.18)
  // Stay minimised if the user minimised Quiqi on another page.
  QQRender.rememberCollapsed((v) => { if (v !== collapsed) { collapsed = v; if (host) render(); } });

  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || e.data.__quiqi !== "order" || !e.data.order) return;
    order = e.data.order;
    show();
  });

  // Lets the toolbar popup show the same order.
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg && msg.type === "quiqi-get-order") reply(order && order.id === currentOrderId() ? order : null);
    // "Message courier" in the toolbar popup opens the courier popup here, on the page.
    if (msg && msg.type === "quiqi-open-courier") {
      if (!shadow || !host || !order) { reply({ ok: false }); return; }
      QQCourier.open(shadow, order.id);
      reply({ ok: true });
    }
  });

  function currentOrderId() {
    const m = location.pathname.match(ORDER_URL);
    return m ? m[1] : null;
  }

  let drawnPath = ""; // the courier card depends on being on /ops, so redraw when that changes

  function show() {
    const id = currentOrderId();
    if (!order || !id || order.id !== id) { hide(); return; }
    if (!host) {
      host = document.createElement("div");
      host.id = "quiqi-host";
      host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483646;";
      shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML = `<style>${QQRender.STYLES}${QQRender.PANEL_STYLES}</style><div id="wrap"></div>`;
      document.documentElement.appendChild(host);
    }
    render();
    QQCourier.resume(shadow, id);
  }

  function hide() {
    if (host) { host.remove(); host = null; lastMode = ""; }
  }

  function render() {
    drawnPath = location.pathname;
    const wrap = shadow.getElementById("wrap");
    if (collapsed) {
      wrap.innerHTML = `<div class="mini${lastMode !== "mini" ? " enter" : ""}" title="Quiqi: click to open"><span class="eyes">•ᴗ•</span><span class="badge">1</span></div>`;
      lastMode = "mini";
      wrap.firstElementChild.onclick = () => { collapsed = false; QQRender.saveCollapsed(false); render(); };
      return;
    }
    const res = QQRender.orderHtml(order);
    const enter = lastMode !== "panel";
    lastMode = "panel";
    wrap.innerHTML = `
      <div class="panel${enter ? " enter" : ""}">
        <div class="head">
          <div class="face"><span class="eyes">•ᴗ•</span></div>
          <div><div class="title">Quiqi</div><div class="sub">Order ${QQRender.esc(order.id)}</div></div>
          <div class="btns"><button class="btn" id="min" title="Minimise">–</button></div>
        </div>
        <div class="body${enter ? " enter" : ""}">${res.markup}<div id="courier" style="position:sticky;bottom:0;z-index:1"></div></div>
        <div class="foot">Demo · ${res.client ? "fulfilment client details from the " + QQ_DATA.snapshot + " snapshot · " : ""}AM, cutoff and linehaul from Salesforce, ${typeof QQ_CUTOFFS !== "undefined" ? QQ_CUTOFFS.snapshot : ""} snapshot</div>
      </div>`;
    QQRender.wireCopy(shadow);
    QQCourier.mount(shadow.getElementById("courier"), order.id);
    shadow.getElementById("min").onclick = (e) => { e.stopPropagation(); collapsed = true; QQRender.saveCollapsed(true); render(); };
  }

  // Quiqdash is a single-page app: hide the panel when you leave the order.
  setInterval(() => {
    const onOrder = order && currentOrderId() === order.id;
    if (host && !onOrder) hide();
    else if (onOrder && (!host || location.pathname !== drawnPath)) show();
  }, 1000);
})();
