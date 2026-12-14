// Quiqi panel on Freshdesk ticket pages.
// Reads the text of the open ticket from the page (no API key needed), then shows the client.

(() => {
  const TICKET_URL = /\/(a\/)?tickets\/\d+/;
  let host, shadow, body, collapsed = false, lastText = "", timer = null;
  // v0.18: the entrance animation plays only when the panel (or the mini button) first appears, not
  // on every redraw; and for the first seconds on a ticket, "not a known client" waits while
  // Freshdesk is still loading the ticket.
  let lastMode = "", ticketId = "", openedAt = 0, settleTimer = null;
  const SETTLE_MS = 5000;
  // Stay minimised if the user minimised Quiqi on another page.
  QQRender.rememberCollapsed((v) => { if (v !== collapsed) { collapsed = v; if (host) render(); } });

  function ticketText() {
    // Prefer the main content area, so the ticket list on the left is not scanned.
    const main = document.querySelector("main, [role='main'], .ticket-details, #ticket-details");
    // Leave out the right-hand widgets (e.g. "Recent timeline"): they list the requester's other
    // tickets, whose ASNs and subjects would point at the wrong client.
    let t = (main || document.body).innerText || "";
    (main || document.body).querySelectorAll("#widget-sidebar-content, #timeline-activities").forEach((el) => {
      const s = el.innerText; if (s && t.includes(s)) t = t.split(s).join("\n");
    });
    return t + "\n" + contactInfoText();
  }

  // Freshdesk's "Contact info" box (with the requester's email) is a sealed-off web component
  // (shadow DOM), so innerText skips it. Read the text inside it separately.
  function contactInfoText() {
    const out = [];
    const grab = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => /^(STYLE|SCRIPT)$/.test(n.parentNode && n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      while (w.nextNode()) out.push(w.currentNode.nodeValue);
      root.querySelectorAll("*").forEach((el) => { if (el.shadowRoot) grab(el.shadowRoot); });
    };
    document.querySelectorAll("*").forEach((el) => {
      if (el.shadowRoot && /contact/i.test(el.tagName) && el.id !== "quiqi-host") grab(el.shadowRoot);
    });
    return out.join(" ");
  }

  function build() {
    host = document.createElement("div");
    host.id = "quiqi-host";
    host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483646;";
    shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        ${QQRender.STYLES}
        ${QQRender.PANEL_STYLES}
      </style>
      <div id="wrap"></div>`;
    document.documentElement.appendChild(host);
    render();
  }

  // Packing list card (packing.js): boxes and pallets from the ticket's attached sheets.
  // It reads the files once per ticket, then re-draws the panel when they're read.
  function packingMarkup() {
    const id = (location.pathname.match(/tickets\/(\d+)/) || [])[1];
    if (!id || typeof QQPacking === "undefined") return "";
    try {
      return `<div class="qq">${QQPacking.card(id, lastText, () => { if (host) render(); })}</div>`;
    } catch (e) {
      return `<div class="qq"><div class="warn">Packing list: ${QQRender.esc(e.message || e)}</div></div>`;
    }
  }

  function render(result) {
    const wrap = shadow.getElementById("wrap");
    const res = result || QQRender.html(lastText);
    if (collapsed) {
      // Still read the packing list while minimised, so the automatic draft (draft-email.js) runs.
      packingMarkup();
      const n = res.clients.length;
      wrap.innerHTML = `<div class="mini${lastMode !== "mini" ? " enter" : ""}" title="Quiqi: click to open"><span class="eyes">•ᴗ•</span>${n ? `<span class="badge">${n}</span>` : ""}</div>`;
      lastMode = "mini";
      wrap.firstElementChild.onclick = () => { collapsed = false; QQRender.saveCollapsed(false); render(); };
      return;
    }
    // Keep the "Who to CC" dropdowns that are open (and the scroll position) when the panel redraws.
    const openCc = [...shadow.querySelectorAll("details.cc")].map((d) => d.open);
    const oldBody = shadow.querySelector(".body");
    const scroll = oldBody ? oldBody.scrollTop : 0;
    setTimeout(() => {
      shadow.querySelectorAll("details.cc").forEach((d, i) => { if (openCc[i]) d.open = true; });
      const b = shadow.querySelector(".body"); if (b) b.scrollTop = scroll;
    }, 0);
    // Still loading the ticket: show a loading state instead of "not a known client" for a few seconds.
    const settling = !res.clients.length && !result && Date.now() - openedAt < SETTLE_MS;
    if (settling) { clearTimeout(settleTimer); settleTimer = setTimeout(() => { if (host) render(); }, SETTLE_MS - (Date.now() - openedAt) + 50); }
    const mood = res.clients.length ? "•ᴗ•" : settling ? "•ᴗ•" : "•_•";
    const sub = res.clients.length ? `Found ${res.clients.length === 1 ? "the client" : res.clients.length + " possible clients"}` : settling ? "Reading this ticket…" : "Who's this? Not a known client";
    const enter = lastMode !== "panel";
    lastMode = "panel";
    wrap.innerHTML = `
      <div class="panel${enter ? " enter" : ""}">
        <div class="head" id="head">
          <div class="face${settling ? " busy" : ""}"><span class="eyes">${mood}</span></div>
          <div><div class="title">Quiqi</div><div class="sub">${sub}</div></div>
          <div class="btns">
            <button class="btn" id="sel" title="Scan only the text you have selected">Scan selection</button>
            <button class="btn" id="min" title="Minimise">–</button>
          </div>
        </div>
        <div class="body${enter ? " enter" : ""}">${settling ? `<div class="qq">${QQRender.loadingHtml("Reading this ticket")}</div>` : res.markup + packingMarkup()}</div>
        <div class="foot">Demo · client data snapshot ${QQ_DATA.snapshot} · UAE fulfilment only</div>
      </div>`;
    QQRender.wireCopy(shadow);
    if (typeof QQDraft !== "undefined") QQDraft.wire(shadow);
    shadow.getElementById("min").onclick = (e) => { e.stopPropagation(); collapsed = true; QQRender.saveCollapsed(true); render(res); };
    shadow.getElementById("sel").onclick = (e) => {
      e.stopPropagation();
      const sel = String(window.getSelection() || "").trim();
      if (sel) render(QQRender.html(sel));
    };
  }

  function scan() {
    if (!TICKET_URL.test(location.pathname)) {
      // Left the ticket: opening it again drafts the packing list request again if still needed.
      if (typeof QQDraft !== "undefined") QQDraft.reset();
      if (host) { host.remove(); host = null; lastText = ""; lastMode = ""; ticketId = ""; }
      return;
    }
    const id = (location.pathname.match(/tickets\/(\d+)/) || [])[1] || "";
    if (id !== ticketId) { ticketId = id; openedAt = Date.now(); }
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
  // The Contact info box loads late and its changes don't trigger the observer: check again.
  setInterval(scan, 3000);
})();
