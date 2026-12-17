// Quiqi popup: as soon as it opens, it reads the email on the current tab and shows the client.
// If text is selected on the page, it reads only the selection.

const style = document.createElement("style");
style.textContent = QQRender.STYLES;
document.head.appendChild(style);

const $ = (id) => document.getElementById(id);
$("foot").textContent = `Demo · client data snapshot ${QQ_DATA.snapshot} · ${QQ_DATA.clients.length} UAE fulfilment accounts`;

function show(text, sourceLabel) {
  const res = QQRender.html(text);
  $("out").innerHTML = res.markup;
  $("out").className = "enter";
  QQRender.wireCopy($("out"));
  $("src").textContent = sourceLabel || "";
  face(res.clients.length ? "^ᴗ^" : "•_•");
  $("sub").textContent = res.clients.length
    ? `Found ${res.clients.length === 1 ? "the client" : res.clients.length + " possible clients"}`
    : "No known client on this page";
}

function showOrder(order) {
  const res = QQRender.orderHtml(order);
  // "Message courier" (courier-qd.js), under the client card: its popup opens on the order page itself.
  $("out").innerHTML = res.markup + `<div class="qq">${QQRender.courierButton("courierGo")}<div class="muted warn" id="courierMsg"></div></div>`;
  $("courierGo").onclick = async () => {
    let r = null;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      r = await chrome.tabs.sendMessage(tab.id, { type: "quiqi-open-courier" });
    } catch (e) { /* handled below */ }
    if (r && r.ok) window.close();
    else $("courierMsg").textContent = "Reload the order page, then try again.";
  };
  $("out").className = "enter";
  QQRender.wireCopy($("out"));
  $("src").textContent = `Read Quiqdash order ${order.id}`;
  face("^ᴗ^");
  $("sub").textContent = res.client ? "Found the client (fulfilment)" : "Found the client of this order";
}

// The face in the header, with blinking eyes; "busy" makes them look around while reading.
function face(mood, busy) {
  $("face").innerHTML = `<span class="eyes">${QQRender.esc(mood)}</span>`;
  $("face").classList.toggle("busy", !!busy);
}

function showMessage(msg) {
  $("out").className = "";
  $("out").innerHTML = `<div class="loading">${QQRender.esc(msg)}</div>`;
  face("•_•");
  $("sub").textContent = "Couldn't read this page";
}

// Runs inside the page (and its frames): returns the selected text, or the main content's text.
function grabPageText() {
  const sel = String(window.getSelection() || "").trim();
  if (sel) return { sel: true, text: sel };
  const main = document.querySelector("main, [role='main'], .ticket-details, #ticket-details");
  // Freshdesk's "Contact info" box is a shadow DOM component that innerText skips: read it too.
  const out = [];
  const grab = (root) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => /^(STYLE|SCRIPT)$/.test(n.parentNode && n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    while (w.nextNode()) out.push(w.currentNode.nodeValue);
    root.querySelectorAll("*").forEach((el) => { if (el.shadowRoot) grab(el.shadowRoot); });
  };
  document.querySelectorAll("*").forEach((el) => { if (el.shadowRoot && /contact/i.test(el.tagName) && el.id !== "quiqi-host") grab(el.shadowRoot); });
  // Leave out the right-hand widgets ("Recent timeline" lists other tickets and their ASNs).
  let t = (main || document.body || {}).innerText || "";
  if (main || document.body) (main || document.body).querySelectorAll("#widget-sidebar-content, #timeline-activities").forEach((el) => {
    const s = el.innerText; if (s && t.includes(s)) t = t.split(s).join("\n");
  });
  return { sel: false, text: t + "\n" + out.join(" ") };
}

async function readCurrentTab() {
  $("out").className = "";
  $("out").innerHTML = `<div class="qq">${QQRender.loadingHtml("Looking for the client")}</div>`;
  face("•ᴗ•", true);
  $("sub").textContent = "Reading this page…";
  let tab, host = "";
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch (e) {
    return showMessage("Couldn't see the current tab. (" + e.message + ")");
  }
  try { host = new URL(tab.url).hostname; } catch (e) { /* no url */ }
  if (!tab || !/^https?:/.test(tab.url || "")) {
    return showMessage("Open a Freshdesk ticket (or any email page) first, then click Quiqi.");
  }

  // Quiqdash order page: the client isn't in the page text, so ask Quiqi's order panel for it.
  if (host === "business-ae-beta.quiqup.com" && /^\/order\/\d+/.test(new URL(tab.url).pathname)) {
    let order = null;
    for (let i = 0; i < 8 && !(order && order.id); i++) {
      if (i) await new Promise((r) => setTimeout(r, 500));
      try { order = await chrome.tabs.sendMessage(tab.id, { type: "quiqi-get-order" }); } catch (e) { /* panel not loaded yet */ }
    }
    if (order && order.id) return showOrder(order);
    return showMessage("Quiqi hasn't read this order yet. Reload the order page, then click Quiqi again.");
  }

  const errors = [];
  let parts = [];

  // Way 1: read the page (and its frames) directly.
  if (chrome.scripting) {
    try {
      let frames;
      try {
        frames = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: grabPageText });
      } catch (e) {
        errors.push("all frames: " + e.message);
        frames = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPageText });
      }
      parts = frames.map((f) => f.result).filter((r) => r && r.text);
    } catch (e) {
      errors.push("page: " + e.message);
    }
  } else {
    errors.push("page: scripting permission missing. Reload Quiqi in chrome://extensions");
  }

  // Way 2: ask Quiqi's panel on the Freshdesk page for the text.
  if (!parts.length) {
    try {
      const r = await chrome.tabs.sendMessage(tab.id, { type: "quiqi-get-text" });
      if (r && r.text) parts = [r];
    } catch (e) {
      errors.push("panel: " + e.message);
    }
  }

  const selected = parts.filter((p) => p.sel);
  const text = (selected.length ? selected : parts).map((p) => p.text).join("\n");
  if (!text.trim()) {
    $("out").innerHTML = `<div class="loading">Couldn't read <b>${QQRender.esc(host)}</b>.<br><br>
      Try: reload Quiqi in chrome://extensions, then reload this tab and click Quiqi again.<br><br>
      <span style="font-size:11px">Details for Claude: ${QQRender.esc(errors.join(" | ") || "page had no text")}</span></div>`;
    face("•_•");
    $("sub").textContent = "Couldn't read this page";
    return;
  }
  show(text, selected.length ? `Read your selection on ${host}` : `Read the page: ${host}`);
}

$("rescan").onclick = readCurrentTab;
$("go").onclick = () => { const t = $("txt").value.trim(); if (t) show(t, "Checked the text you pasted"); };
$("demo").onclick = () => {
  $("txt").value = `From: Ops Team <ops@5ivepillars.com>
To: ffsupport@quiqup.com
Subject: Question about our stock

Hi team, can you please check our latest inbound? Thanks.`;
  $("go").click();
};

readCurrentTab();

// On/off switch for the automatic packing list draft (draft-email.js). On unless turned off.
chrome.storage.local.get("qqAutoDraft").then((s) => {
  const box = $("autodraft");
  if (!box) return;
  box.checked = s.qqAutoDraft !== false;
  box.onchange = () => chrome.storage.local.set({ qqAutoDraft: box.checked });
});

// [test] // Courier test mode: courier messages go to the tester's own number and are sent automatically
// [test] // (courier-qd.js, background.js and courier-fc.js read it). Off by default; ends after 1 hour.
// [test] (async () => {
  // [test] const KEY = "qqCourierTest";
  // [test] let on = null;
  // [test] const draw = () => {
    // [test] $("testSum").textContent = "Courier test mode: " + (on ? "ON → +" + on.phone : "off");
    // [test] $("testSum").style.color = on ? "#b45f00" : "";
    // [test] $("testGo").textContent = on ? "Turn off" : "Turn on";
    // [test] $("testPhone").disabled = !!on;
    // [test] if (on) { $("testPhone").value = "+" + on.phone; $("testBox").open = true; }
  // [test] };
  // [test] const saved = (await chrome.storage.local.get(KEY))[KEY];
  // [test] if (saved && saved.until > Date.now()) on = saved;
  // [test] draw();
  // [test] $("testGo").onclick = async () => {
    // [test] $("testMsg").textContent = "";
    // [test] if (on) { await chrome.storage.local.remove(KEY); on = null; draw(); return; }
    // [test] // 05… and 00971… become 971…
    // [test] const phone = $("testPhone").value.replace(/\D/g, "").replace(/^00/, "").replace(/^0(5\d{8})$/, "971$1");
    // [test] if (!/^[1-9]\d{9,14}$/.test(phone)) { $("testMsg").textContent = "Type your full number, for example +971501234567."; return; }
    // [test] on = { phone, until: Date.now() + 3600000 };
    // [test] await chrome.storage.local.set({ [KEY]: on });
    // [test] draw();
  // [test] };
// [test] })();
