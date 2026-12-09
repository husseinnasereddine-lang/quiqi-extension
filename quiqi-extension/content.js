// Quiqi panel on Freshdesk ticket pages.
// Reads the text of the open ticket from the page (no API key needed), then shows the client and order IDs.

(() => {
  const TICKET_URL = /\/(a\/)?tickets\/\d+/;
  let host, shadow, body, collapsed = false, lastText = "", timer = null;

  function ticketText() {
    // Prefer the main content area, so the ticket list on the left is not scanned.
    const main = document.querySelector("main, [role='main'], .ticket-details, #ticket-details");
    return (main || document.body).innerText || "";
  }

  function build() {
    host = document.createElement("div");
    host.id = "quiqi-host";
    host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483646;";
    shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        ${QQRender.STYLES}
        .panel { width: 330px; max-height: 70vh; display: flex; flex-direction: column; background: #f7f4fd; border-radius: 18px;
                 box-shadow: 0 12px 32px rgba(43,35,64,.22), 0 0 0 1px rgba(91,43,181,.12); overflow: hidden;
                 font: 13px -apple-system, "Segoe UI", Roboto, Arial, sans-serif; animation: pop .25s ease-out; }
        @keyframes pop { from { transform: translateY(12px) scale(.96); opacity: 0; } to { transform: none; opacity: 1; } }
        .head { background: linear-gradient(135deg, #5b2bb5, #7c4ddb); color: #fff; padding: 10px 12px; display: flex; align-items: center; gap: 10px; cursor: pointer; user-select: none; }
        .face { width: 34px; height: 34px; border-radius: 10px; background: #fff; color: #5b2bb5; display: grid; place-items: center;
                font: 700 13px ui-monospace, Consolas, monospace; box-shadow: inset 0 -3px 0 #e4d8fb; flex: none; }
        .title { font-weight: 700; font-size: 14px; }
        .sub { font-size: 11px; opacity: .85; }
        .btns { margin-left: auto; display: flex; gap: 4px; }
        .btn { background: rgba(255,255,255,.18); border: 0; color: #fff; border-radius: 8px; padding: 4px 8px; font-size: 12px; cursor: pointer; }
        .btn:hover { background: rgba(255,255,255,.3); }
        .body { padding: 2px 12px 10px; overflow: auto; }
        .foot { font-size: 10.5px; color: #8a7fa8; padding: 6px 12px 9px; border-top: 1px solid #ece6f8; background: #fbfaff; }
        .mini { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, #5b2bb5, #7c4ddb); color: #fff;
                display: grid; place-items: center; cursor: pointer; box-shadow: 0 8px 22px rgba(43,35,64,.3);
                font: 700 14px ui-monospace, Consolas, monospace; position: relative; }
        .badge { position: absolute; top: -5px; right: -5px; background: #ff6b8b; color: #fff; border-radius: 999px; font: 700 10.5px Arial; padding: 2px 6px; }
      </style>
      <div id="wrap"></div>`;
    document.documentElement.appendChild(host);
    render();
  }

  function render(result) {
    const wrap = shadow.getElementById("wrap");
    const res = result || QQRender.html(lastText);
    if (collapsed) {
      const n = res.clients.length + res.orders.length;
      wrap.innerHTML = `<div class="mini" title="Quiqi: click to open">•ᴗ•${n ? `<span class="badge">${n}</span>` : ""}</div>`;
      wrap.firstElementChild.onclick = () => { collapsed = false; render(); };
      return;
    }
    const mood = res.clients.length ? "•ᴗ•" : "•_•";
    const sub = res.clients.length ? `Found ${res.clients.length === 1 ? "the client" : res.clients.length + " possible clients"}` : "Who's this? Not a known client";
    wrap.innerHTML = `
      <div class="panel">
        <div class="head" id="head">
          <div class="face">${mood}</div>
          <div><div class="title">Quiqi</div><div class="sub">${sub}</div></div>
          <div class="btns">
            <button class="btn" id="sel" title="Scan only the text you have selected">Scan selection</button>
            <button class="btn" id="min" title="Minimise">–</button>
          </div>
        </div>
        <div class="body">${res.markup}</div>
        <div class="foot">Demo · client data snapshot ${QQ_DATA.snapshot} · UAE fulfilment only</div>
      </div>`;
    QQRender.wireCopy(shadow);
    shadow.getElementById("min").onclick = (e) => { e.stopPropagation(); collapsed = true; render(res); };
    shadow.getElementById("sel").onclick = (e) => {
      e.stopPropagation();
      const sel = String(window.getSelection() || "").trim();
      if (sel) render(QQRender.html(sel));
    };
  }

  function scan() {
    if (!TICKET_URL.test(location.pathname)) {
      if (host) { host.remove(); host = null; lastText = ""; }
      return;
    }
    const text = ticketText();
    if (!host) { lastText = text; build(); return; }
    if (text !== lastText) { lastText = text; render(); }
  }

  // Lets the popup ask for the page text if it can't read the page itself.
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg && msg.type === "quiqi-get-text") {
      const sel = String(window.getSelection() || "").trim();
      reply(sel ? { sel: true, text: sel } : { sel: false, text: ticketText() });
    }
  });

  // Freshdesk is a single-page app: re-scan when the page or the URL changes.
  const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 900); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(scan, 1200);
})();
