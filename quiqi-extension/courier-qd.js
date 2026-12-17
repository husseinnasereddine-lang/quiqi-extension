// "Message courier" on Quiqdash order pages (v0.19).
// Reads the courier, the customer and the addresses from the order's /ops page, lets the agent pick
// one of the WhatsApp templates of the RIDER number and check the details, then asks background.js to
// send it from Freshchat, in a hidden tab. Nothing is sent until the agent clicks Send in the popup.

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
    .qcp .act.call { flex: 1; padding: 12px; border: 0; border-radius: 16px; font-size: 14px; color: #fff; background: linear-gradient(120deg, #12805c, #23b07d); box-shadow: 0 8px 18px rgba(18,128,92,.25); }
    .qcp .act.call[disabled] { opacity: .5; cursor: default; box-shadow: none; }
    .qcp .act.primary { flex: 1; }
    .qcp [hidden] { display: none !important; }
    .qcp .stage { padding: 14px 4px 6px; text-align: center; }
    .qcp .art { position: relative; height: 104px; display: grid; place-items: center; }
    .qcp .big { font: 700 18px/1.3 -apple-system, "Segoe UI", Arial, sans-serif; color: #2b2340; }
    .qcp .small { margin-top: 3px; font-size: 12.5px; color: #6b6480; }
    .qcp .stage .act { margin-top: 10px; }
    .qcp .road { position: relative; width: 100%; height: 56px; border-bottom: 2px dashed #c9b5f5; overflow: hidden; }
    .qcp .rider, .qcp .mail { position: absolute; left: 50%; font-size: 34px; line-height: 1; }
    .qcp .rider { bottom: 2px; animation: qcRide 1.7s linear infinite; }
    .qcp .mail { bottom: 30px; font-size: 17px; animation: qcRide 1.7s linear .09s infinite; }
    .qcp .sent svg { width: 88px; height: 88px; fill: none; stroke-linecap: round; stroke-linejoin: round; animation: qcPop .5s cubic-bezier(.2,.9,.3,1.4) both; }
    .qcp .sent circle { fill: #e4f7ed; stroke: #23b07d; stroke-width: 4; stroke-dasharray: 220; animation: qcDraw .55s ease-out both; }
    .qcp .sent path { stroke: #12805c; stroke-width: 7; stroke-dasharray: 60; animation: qcDraw .35s ease-out .45s both; }
    .qcp .sent i { position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px; border-radius: 3px; opacity: 0; background: #8b5cf0; animation: qcBurst .9s ease-out .5s both; }
    .qcp .sent i:nth-of-type(3n) { background: #e27bc0; border-radius: 50%; } .qcp .sent i:nth-of-type(3n+1) { background: #f4b740; }
    ${[...Array(10)].map((_, k) => `.qcp .sent i:nth-of-type(${k + 1}) { --x: ${Math.round(Math.cos(k * 0.628) * (k % 2 ? 120 : 90))}px; --y: ${Math.round(Math.sin(k * 0.628) * (k % 2 ? 50 : 62))}px; }`).join(" ")}
    .qcp .sent .big, .qcp .sent .small { animation: qqUp .35s ease-out .55s both; }
    .qcp .q { width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; background: #fff3d6; color: #a86700; font: 700 36px "Segoe UI", Arial, sans-serif; }
    @keyframes qcRide { from { transform: translateX(-230px); } to { transform: translateX(200px); } }
    @keyframes qcDraw { from { stroke-dashoffset: 220; } to { stroke-dashoffset: 0; } }
    @keyframes qcBurst { 0% { transform: none; opacity: 1; } 70% { opacity: 1; } 100% { transform: translate(var(--x), var(--y)) rotate(160deg); opacity: 0; } }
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
        <div class="in"><div class="qq"><div class="stage" role="status" hidden></div><div class="form"><h3>What do you want to say?</h3>
          <div class="tpls">${TEMPLATES.map((t) => `<button class="tpl" data-t="${t.id}" aria-pressed="false"><i>${t.icon}</i>${esc(t.label)}</button>`).join("")}</div>
          <div class="flds"></div></div>
          <div class="acts"><button class="act primary" id="qcGo" disabled>Send</button><button class="act call" id="qcCall">📞 Call courier</button></div>
          <div class="muted" id="qcMsg" role="status">Pick a message, or call.</div>
        </div></div></div>`;
    root.appendChild(pop);

    // [test] // Read once, when the popup opens, so what it says and what it does always match.
    // [test] let test = null;
    // [test] const testRead = testPhone().then((p) => {
      // [test] test = p;
      // [test] if (!p) return;
      // [test] const n = document.createElement("div");
      // [test] n.className = "note";
      // [test] n.textContent = "🧪 Test mode: calls and messages go to " + p + ", not the courier.";
      // [test] pop.querySelector(".qq").prepend(n);
      // [test] ready();
    // [test] });
    let t = null, busy = false, calling = false, sent = false, warmTab = null, port = null;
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
    const go = pop.querySelector("#qcGo"), callBtn = pop.querySelector("#qcCall"), msg = pop.querySelector("#qcMsg"), flds = pop.querySelector(".flds");
    const say = (m, bad) => { msg.textContent = m; msg.classList.toggle("warn", !!bad); };
    const inputs = () => [...flds.querySelectorAll("input")];
    const missing = () => inputs().filter((i) => !i.value.trim());
    const ready = () => {
      inputs().forEach((i) => i.classList.toggle("need", !i.value.trim()));
      go.disabled = busy || !t || missing().length > 0;
      callBtn.disabled = calling;
      if (busy || !t) return;
      say(missing().length ? "Just add: " + missing().map((i) => i.dataset.k.toLowerCase()).join(", ") + "." : "Send goes straight to " + (d.courier || "the courier") + " on WhatsApp.");
      // [manual] if (!missing().length) say("Opens Freshchat with everything ready. Press Send there once more.");
      // [test] if (test && !missing().length) say("Send goes straight to your own number.");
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
    const failText = (err) => { const m = (err && err.message) || String(err); return /context invalidated/i.test(m) ? "Quiqi was updated. Reload this page and try again." : "Error: " + m; };
    const form = pop.querySelector(".form"), stage = pop.querySelector(".stage");
    const here = () => pop.isConnected;
    // The moving part of the popup: sending, waiting for the agent, sent, or not sure.
    const scene = (kind, title, sub, more) => {
      form.hidden = true; stage.hidden = false;
      stage.className = "stage " + kind;
      const art = kind === "sent" ? `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35"/><path d="M24 41l11 11 21-23"/></svg>${"<i></i>".repeat(10)}`
        : kind === "unsure" ? `<b class="q" aria-hidden="true">?</b>` : `<div class="road" aria-hidden="true"><span class="rider">🛵</span><span class="mail">💬</span></div>`;
      stage.innerHTML = `<div class="art">${art}</div><div class="big">${esc(title)}</div><div class="small">${esc(sub)}</div>${more || ""}`;
    };
    const result = (kind, title, sub, tabId) => {
      scene(kind, title, sub, tabId ? '<button class="act ghost" id="qcShow">Open Freshchat</button>' : "");
      const b = stage.querySelector("#qcShow");
      if (b) b.onclick = () => chrome.runtime.sendMessage({ type: "qq-courier-show", tabId }).catch(() => {});
      busy = false; sent = true;
      go.textContent = "Done"; go.disabled = callBtn.disabled = false;
      say("Need to talk to them too? Call from here.");
      go.focus(); // not Call: a stray Enter must not ring anyone
    };
    const toForm = (error) => {
      busy = false; stage.hidden = true; form.hidden = false;
      inputs().forEach((i) => { i.disabled = false; });
      ready(); say(error, true);
    };
    go.onclick = async () => {
      if (go.disabled) return;
      if (sent) { closePopup(root); return; }
      // WhatsApp refuses line breaks, tabs and long gaps inside a template's blanks.
      const values = inputs().map((i) => i.value.replace(/\s+/g, " ").trim());
      let who = d.courier || "the courier";
      busy = true; go.disabled = true; inputs().forEach((i) => { i.disabled = true; });
      let r = null;
      try {
        if (port && warmTab) port.postMessage({ keep: true });
        // [test] await testRead;
        // [test] if (test) who = test;
        scene("going", "Sending your message…", t.label + " · " + who);
        say("You can call while it's sending.");
        // [manual] scene("going", "Getting Freshchat ready…", t.label + " · " + who);
        // [manual] say("");
        const job = { type: "qq-message-courier", phone: d.phone, template: t.id, values, tabId: port ? warmTab : null };
        // [test] if (test) Object.assign(job, { phone: test, test: true });
        r = await chrome.runtime.sendMessage(job);
      } catch (err) { r = { ok: false, error: failText(err) }; }
      cool(); // the tab is in use now: a second try opens a new one
      if (!r || !r.ok) { toForm((r && r.error) || "Couldn't open Freshchat."); return; }
      // [manual] scene("going", "Press Send in Freshchat", "Quiqi brings you back here once it's sent"); busy = false; say("");
      // Ask Freshchat's tab how it's going until it's settled.
      const end = Date.now() + 75000;
      // [manual] const end = Date.now() + 15 * 60000;
      let s = null;
      while (here() && Date.now() < end) {
        try { s = await chrome.runtime.sendMessage({ type: "qq-courier-status", tabId: r.tabId }); } catch (err) { s = { step: "gone" }; }
        if (s && /^(sent|stopped|unsure|gone)$/.test(s.step)) break;
        await new Promise((res) => setTimeout(res, 700));
      }
      if (!here()) return;
      if (s && s.step === "stopped") { toForm(s.error); return; }
      if (s && s.step === "sent") result("sent", "Message sent!", t.label + " · " + who + (s.resolved ? " · marked Resolved" : " · not marked Resolved: do it in Freshchat"), s.resolved ? null : r.tabId);
      else result("unsure", "Not sure it was sent", "Check Freshchat before you send it again.", s && s.step === "gone" ? null : r.tabId);
    };
    // Call: background.js shows the Maqsam dialer and calls from there. No message needed.
    callBtn.onclick = async () => {
      if (calling) return;
      calling = true; callBtn.disabled = true; say("Opening the dialer…");
      let error = "";
      try {
        const job = { type: "qq-call-courier", phone: d.phone };
        // [test] await testRead;
        // [test] if (test) Object.assign(job, { phone: test, test: true });
        const r = await chrome.runtime.sendMessage(job);
        if (!r || !r.ok) error = (r && r.error) || "Couldn't start the call.";
      } catch (err) { error = failText(err); }
      calling = false; callBtn.disabled = false;
      say(error || "Calling. Use the Maqsam dialer to mute, hold or hang up.", !!error);
    };
    pop.querySelector(".tpl").focus();
  }
  function closePopup(root) { const p = root.querySelector(".qcp"); if (p) { p.dispatchEvent(new Event("qc-closed")); p.remove(); } }

  return { mount, open, resume, parseOps, TEMPLATES };
})();
if (typeof module !== "undefined") module.exports = QQCourier;
