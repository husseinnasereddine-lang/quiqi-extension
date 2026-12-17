// "Message courier" on Quiqdash order pages (v0.19).
// Reads the courier, the customer and the addresses from the order's /ops page, lets the agent pick
// one of the WhatsApp templates of the RIDER number and check the details, then asks background.js to
// open a new Freshchat conversation with that template filled in. It never sends the message.

const QQCourier = (() => {
  const esc = (s) => QQRender.esc(s);

  // The RIDER number's templates. `fields` are the template's blanks, in the order they appear in it.
  // `from` says where the value comes from; a field without it is typed by the agent.
  // If a template is changed in WhatsApp, change it here too: Quiqi stops if the blanks don't match.
  const TEMPLATES = [
    { id: "updated_address_details", icon: "🏠", label: "Ask for full address", fields: [
      { k: "Order ID", from: "order" }, { k: "Customer name", from: "customer" }, { k: "Customer number", from: "customerPhone" }, { k: "Incomplete address", from: "destination" }] },
    { id: "rider_destination_address", icon: "📍", label: "Destination address", fields: [
      { k: "What to do", hint: "Please… e.g. go to this address" }, { k: "Order number", from: "order" }, { k: "Destination address", from: "destination" }, { k: "Customer name", from: "customer" }] },
    { id: "delivery_failure_request", icon: "❌", label: "Fail the delivery", fields: [
      { k: "Order number", from: "order" }, { k: "Destination address", from: "destination" }, { k: "Customer name", from: "customer" }, { k: "Reason", hint: "why it should be failed" }] },
    { id: "collection_failure_request", icon: "📦", label: "Fail the collection", fields: [
      { k: "Order number", from: "order" }, { k: "Collection address", from: "collection" }, { k: "Customer name", from: "customer" }, { k: "Reason", hint: "why it should be failed" }] },
    { id: "refresh_app", icon: "🔄", label: "Refresh the app", fields: [
      { k: "What was updated", hint: "e.g. address" }, { k: "Order number", from: "order" }] },
    { id: "accept_mission", icon: "✅", label: "Accept the mission", fields: [] },
    { id: "new_4h_order", icon: "⚡", label: "New 4-hour order", fields: [
      { k: "Client", from: "client" }, { k: "Order ID", from: "order" }, { k: "Submitted at", hint: "date and time" }] },
    { id: "new_4h_order_v2", icon: "⏱️", label: "4-hour order received", fields: [
      { k: "Brand", from: "client" }, { k: "Order ID", from: "order" }, { k: "Submitted", hint: "date and time" }] },
  ];

  const LABELS = new Set(["NAME", "PHONE", "COLLECTION INSTRUCTIONS", "DELIVERY INSTRUCTIONS", "ADDRESS 1", "ADDRESS 2", "APARTMENT NUMBER", "EMIRATE", "AREA", "CITY", "STATE", "POSTCODE", "POSTAL CODE", "NATIONAL ADDRESS", "COUNTRY", "COORDS",
    "MISSION ID", "MISSION STATE", "COURIER", "COURIER EMAIL", "COURIER PHONE", "DISPATCH", "CLIENT NAME", "CLIENT EMAIL", "TRACKING URL"]);
  const HEADINGS = ["Sender", "Receiver", "Parcel", "Shipment", "Mission Info", "Order Activity"];

  // Splits the /ops page's text into its boxes, and each box into label: value.
  function parseOps(text, orderId) {
    const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.some((l) => l === "Order - " + orderId)) return null; // another order, or still loading
    const box = {};
    let cur = null, label = null, next = 0;
    for (const l of lines) {
      const h = HEADINGS.indexOf(l, next);
      if (h >= 0) { cur = box[l] = {}; next = h + 1; label = null; continue; }
      if (!cur) continue;
      const up = l.toUpperCase();
      if (l === up && LABELS.has(up)) { label = up; cur[label] = ""; continue; }
      if (label) cur[label] += (cur[label] ? " " : "") + l;
    }
    const val = (b, k) => { const v = ((box[b] || {})[k] || "").trim(); return /^not provided$/i.test(v) ? "" : v; };
    if (!box["Mission Info"]) return null;
    const address = (b) => ["APARTMENT NUMBER", "ADDRESS 1", "ADDRESS 2"].map((k) => val(b, k)).filter(Boolean).join(", ");
    return {
      courier: val("Mission Info", "COURIER"),
      phone: (val("Mission Info", "COURIER PHONE").match(/\+?\d[\d\s-]{6,}\d/) || [""])[0].replace(/[\s-]/g, ""),
      order: String(orderId),
      client: val("Parcel", "CLIENT NAME") || val("Sender", "NAME"),
      customer: val("Receiver", "NAME"),
      customerPhone: val("Receiver", "PHONE"),
      destination: address("Receiver"),
      collection: address("Sender"),
    };
  }

  const onOps = () => /^\/order\/\d+\/ops/.test(location.pathname);
  const readPage = (orderId) => parseOps((document.querySelector("main") || document.body).innerText, orderId);

  // Fills `el` with the Message courier button. Waits for Quiqdash to finish loading the order.
  function mount(el, orderId) {
    // Close a popup left open from another order.
    const left = el.getRootNode().querySelector(".qcp");
    if (left && left.dataset.order !== String(orderId)) closePopup(el.getRootNode());
    if (!onOps()) {
      // The courier is only shown on the Ops page: the button goes there and opens the popup.
      el.innerHTML = `<div class="qq">${QQRender.courierButton("qcOpen")}</div>`;
      el.querySelector("#qcOpen").onclick = () => open(el.getRootNode(), orderId);
      return;
    }
    el.innerHTML = `<div class="qq"><div class="muted">Reading the courier<span class="dots"></span></div></div>`;
    const started = Date.now();
    const tick = () => {
      if (!el.isConnected) return; // the panel was redrawn or closed
      const d = readPage(orderId);
      if (d && d.phone) { draw(el, d); return; }
      if (Date.now() - started > 15000) {
        el.innerHTML = `<div class="qq"><div class="muted">No courier phone on this order yet.</div></div>`;
        return;
      }
      setTimeout(tick, 700);
    };
    tick();
  }

  const POP_STYLES = `
    .qcp { position: fixed; inset: 0; z-index: 5; display: grid; place-items: center; background: rgba(43,35,64,.32); animation: qcFade .2s ease-out; }
    .qcp .box { width: min(400px, calc(100vw - 24px)); max-height: calc(100vh - 32px); display: flex; flex-direction: column; overflow: hidden; background: #f7f4fd; border-radius: 28px; box-shadow: 0 24px 60px rgba(43,35,64,.35); animation: qcPop .45s cubic-bezier(.2,.9,.3,1.25); }
    .qcp .top { position: relative; flex: none; padding: 14px 16px; display: flex; align-items: center; gap: 11px; color: #fff; background: linear-gradient(135deg, #5b2bb5, #7c4ddb); font: 13px -apple-system, "Segoe UI", Roboto, Arial, sans-serif; overflow: hidden; }
    .qcp .x { margin-left: auto; }
    .qcp .bike { position: absolute; right: 56px; bottom: 5px; font-size: 22px; animation: qcBike .9s cubic-bezier(.2,.8,.3,1) both, qcBump 1s ease-in-out .9s infinite; }
    .qcp .in { padding: 4px 16px 16px; overflow: auto; }
    .qcp .tpls { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .qcp .tpl { display: flex; align-items: center; gap: 7px; text-align: left; padding: 8px 10px; border: 1px solid #e3d9f7; border-radius: 13px; background: #fff; color: #2b2340; font: 600 12px/1.25 -apple-system, "Segoe UI", Arial, sans-serif; cursor: pointer; transition: transform .12s, background .15s, border-color .15s; }
    .qcp .tpl:hover { transform: translateY(-1px); border-color: #b79df0; }
    .qcp .tpl:focus-visible { outline: 2px solid #7c4ddb; outline-offset: 1px; }
    .qcp .tpl[aria-pressed=true] { background: #ece6f8; border-color: #7c4ddb; color: #5b2bb5; }
    .qcp .tpl i { font-style: normal; font-size: 16px; }
    .qcp .fld.need { border-color: #e9b949; background: #fffaf0; }
    .qcp .act.primary { padding: 12px; border-radius: 16px; font-size: 14px; }
    .qcp .act.primary:not([disabled]) { background: linear-gradient(120deg, #5b2bb5, #8b5cf0 60%, #e27bc0); box-shadow: 0 8px 18px rgba(91,43,181,.28); }
    .qcp .flds > * { animation: qqUp .3s ease-out both; }
    .qcp .flds:empty { display: none; }
    @keyframes qcFade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes qcPop { from { transform: translateY(24px) scale(.7); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes qcBike { from { transform: translateX(90px); } to { transform: none; } }
    @keyframes qcBump { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
    @media (prefers-reduced-motion: reduce) { .qcp, .qcp * { animation: none !important; transition: none !important; } }
  `;

  // [test] // Test mode (set in the toolbar popup): the tester's own number, or null.
  // [test] async function testPhone() {
    // [test] try { const t = (await chrome.storage.local.get("qqCourierTest")).qqCourierTest; return t && t.until > Date.now() ? "+" + t.phone : null; }
    // [test] catch (e) { return null; }
  // [test] }

  // Opens the popup from anywhere on the order. Not on the Ops page: go there first, then resume().
  const RESUME = "qqCourierOpen";
  async function open(root, orderId) {
    if (!onOps()) {
      sessionStorage.setItem(RESUME, String(orderId));
      location.assign("/order/" + encodeURIComponent(orderId) + "/ops");
      return;
    }
    closePopup(root);
    const wait = document.createElement("div");
    wait.className = "qcp"; wait.dataset.order = String(orderId);
    const box = (inner) => { wait.innerHTML = `<style>${POP_STYLES}</style><div class="box"><div class="in" style="padding:16px"><div class="qq">${inner}</div></div></div>`; };
    box(QQRender.loadingHtml("Reading the courier"));
    root.appendChild(wait);
    for (const end = Date.now() + 15000; Date.now() < end && wait.isConnected; await new Promise((r) => setTimeout(r, 400))) {
      const d = readPage(orderId);
      if (d && d.phone) { openPopup(root, d); return; }
    }
    if (!wait.isConnected) return;
    box('<div class="empty">No courier phone on this order yet.</div><div class="acts"><button class="act ghost">Close</button></div>');
    wait.querySelector("button").onclick = () => wait.remove();
  }
  function resume(root, orderId) {
    if (!onOps() || sessionStorage.getItem(RESUME) !== String(orderId)) return;
    sessionStorage.removeItem(RESUME);
    open(root, orderId);
  }

  function draw(el, d) {
    el.innerHTML = `<div class="qq">${QQRender.courierButton("qcOpen", d.courier)}</div>`;
    el.querySelector("#qcOpen").onclick = () => openPopup(el.getRootNode(), d);
  }

  // The popup lives next to the panel, not inside it, so a redraw of the panel doesn't lose what's typed.
  function openPopup(root, d) {
    closePopup(root);
    const pop = document.createElement("div");
    pop.className = "qcp";
    pop.dataset.order = d.order;
    pop.innerHTML = `<style>${POP_STYLES}</style>
      <div class="box" role="dialog" aria-modal="true" aria-label="Message courier">
        <div class="top"><div class="face"><span class="eyes">•ᴗ•</span></div>
          <div><div class="title">Message ${esc(d.courier || "the courier")}</div><div class="sub">Order ${esc(d.order)} · ${esc(d.phone)}</div></div>
          <span class="bike" aria-hidden="true">🛵</span><button class="btn x" aria-label="Close">✕</button></div>
        <div class="in"><div class="qq"><h3>What do you want to say?</h3>
          <div class="tpls">${TEMPLATES.map((t) => `<button class="tpl" data-t="${t.id}" aria-pressed="false"><i>${t.icon}</i>${esc(t.label)}</button>`).join("")}</div>
          <div class="flds"></div>
          <div class="acts"><button class="act primary" id="qcGo" disabled>Send</button></div>
          <div class="muted" id="qcMsg" role="status">Pick a message first.</div>
        </div></div></div>`;
    root.appendChild(pop);

    // [test] // Read once, when the popup opens, so what it says and what it does always match.
    // [test] let test = null;
    // [test] const testRead = testPhone().then((p) => {
      // [test] test = p;
      // [test] if (!p) return;
      // [test] const n = document.createElement("div");
      // [test] n.className = "note";
      // [test] n.textContent = "🧪 Test mode: this goes to " + p + ", not the courier, and is sent automatically.";
      // [test] pop.querySelector(".qq").prepend(n);
      // [test] ready();
    // [test] });
    let t = null, busy = false, warmTab = null, port = null;
    // Start loading Freshchat now, in a background tab, so it's ready by the time the agent clicks Send.
    const warm = () => {
      try {
        port = chrome.runtime.connect({ name: "qq-courier-preload" });
        port.onMessage.addListener((m) => { warmTab = m.tabId; });
        port.onDisconnect.addListener(() => { port = null; });
      } catch (e) { port = null; /* Send opens the tab instead */ }
    };
    const cool = () => { if (port) port.disconnect(); port = null; warmTab = null; };
    pop.addEventListener("qc-closed", cool);
    warm();
    const go = pop.querySelector("#qcGo"), msg = pop.querySelector("#qcMsg"), flds = pop.querySelector(".flds");
    const say = (m, bad) => { msg.textContent = m; msg.classList.toggle("warn", !!bad); };
    const inputs = () => [...flds.querySelectorAll("input")];
    const missing = () => inputs().filter((i) => !i.value.trim());
    const ready = () => {
      inputs().forEach((i) => i.classList.toggle("need", !i.value.trim()));
      go.disabled = busy || !t || missing().length > 0;
      if (busy || !t) return;
      say(missing().length ? "Just add: " + missing().map((i) => i.dataset.k.toLowerCase()).join(", ") + "." : "Opens Freshchat with everything ready. Press Send there once more.");
      // [test] if (test && !missing().length) say("Sends to your own number straight away.");
    };
    const close = () => { if (!busy) closePopup(root); };

    // Keep Quiqdash's keyboard shortcuts from reacting to what's typed here.
    ["keydown", "keyup", "keypress"].forEach((n) => pop.addEventListener(n, (e) => { e.stopPropagation(); if (n === "keydown" && e.key === "Escape") close(); }));
    pop.querySelector(".x").onclick = close;
    pop.querySelectorAll(".tpl").forEach((b) => {
      b.onclick = () => {
        if (busy) return;
        t = TEMPLATES.find((x) => x.id === b.dataset.t);
        pop.querySelectorAll(".tpl").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        flds.innerHTML = t.fields.map((f) => `<label class="fl">${esc(f.k)}<input class="fld" data-k="${esc(f.k)}" value="${esc(f.from ? d[f.from] || "" : "")}" placeholder="${esc(f.hint || "Missing on the order: type it")}"></label>`).join("");
        inputs().forEach((i) => { i.oninput = ready; });
        ready();
        const first = missing()[0];
        if (first) first.focus(); // straight to what the agent must add, e.g. the reason
      };
    });
    go.onclick = async () => {
      if (go.disabled) return;
      // WhatsApp refuses line breaks, tabs and long gaps inside a template's blanks.
      const values = inputs().map((i) => i.value.replace(/\s+/g, " ").trim());
      busy = true; go.disabled = true; inputs().forEach((i) => { i.disabled = true; }); say("Getting Freshchat ready…");
      let error = "";
      try {
        if (port && warmTab) port.postMessage({ keep: true });
        const job = { type: "qq-message-courier", phone: d.phone, template: t.id, values, tabId: port ? warmTab : null };
        // [test] await testRead;
        // [test] if (test) Object.assign(job, { phone: test, autoSend: true });
        const r = await chrome.runtime.sendMessage(job);
        if (!r || !r.ok) error = (r && r.error) || "Couldn't open Freshchat.";
      } catch (err) {
        const m = (err && err.message) || String(err);
        error = /context invalidated/i.test(m) ? "Quiqi was updated. Reload this page and try again." : "Error: " + m;
      }
      busy = false;
      cool(); // the tab is in use now: a second try opens a new one
      if (!error) { closePopup(root); return; }
      inputs().forEach((i) => { i.disabled = false; });
      ready(); say(error, true);
    };
    pop.querySelector(".tpl").focus();
  }
  function closePopup(root) { const p = root.querySelector(".qcp"); if (p) { p.dispatchEvent(new Event("qc-closed")); p.remove(); } }

  return { mount, open, resume, parseOps, TEMPLATES };
})();
if (typeof module !== "undefined") module.exports = QQCourier;
