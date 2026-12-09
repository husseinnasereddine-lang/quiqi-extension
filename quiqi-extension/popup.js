// Quiqi popup: as soon as it opens, it reads the email on the current tab and shows the client and order IDs.
// If text is selected on the page, it reads only the selection.

const style = document.createElement("style");
style.textContent = QQRender.STYLES;
document.head.appendChild(style);

const $ = (id) => document.getElementById(id);
$("foot").textContent = `Demo · client data snapshot ${QQ_DATA.snapshot} · ${QQ_DATA.clients.length} UAE fulfilment accounts`;

function show(text, sourceLabel) {
  const res = QQRender.html(text);
  $("out").innerHTML = res.markup;
  QQRender.wireCopy($("out"));
  $("src").textContent = sourceLabel || "";
  $("face").textContent = res.clients.length ? "^ᴗ^" : "•_•";
  $("sub").textContent = res.clients.length
    ? `Found ${res.clients.length === 1 ? "the client" : res.clients.length + " possible clients"}${res.orders.length ? ` · ${res.orders.length} order ID${res.orders.length > 1 ? "s" : ""}` : ""}`
    : res.orders.length ? `Unknown sender · ${res.orders.length} order ID${res.orders.length > 1 ? "s" : ""}` : "Nothing found on this page";
}

function showMessage(msg) {
  $("out").innerHTML = `<div class="loading">${QQRender.esc(msg)}</div>`;
  $("face").textContent = "•_•";
  $("sub").textContent = "Couldn't read this page";
}

// Runs inside the page (and its frames): returns the selected text, or the main content's text.
function grabPageText() {
  const sel = String(window.getSelection() || "").trim();
  if (sel) return { sel: true, text: sel };
  const main = document.querySelector("main, [role='main'], .ticket-details, #ticket-details");
  return { sel: false, text: (main || document.body || {}).innerText || "" };
}

async function readCurrentTab() {
  $("out").innerHTML = '<div class="loading">Looking for the client and order IDs…</div>';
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
    $("face").textContent = "•_•";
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
Subject: Order 27919848 not delivered yet

Our customer is asking about Quiqup order 27919848. On our side it's Shopify order #9717253.
Also please check partner order 9717301. You can reach me on +971 50 123 4567.`;
  $("go").click();
};

readCurrentTab();
