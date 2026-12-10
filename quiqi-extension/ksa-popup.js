// Quiqi KSA address lookup (popup part). Kept apart from the rest of Quiqi.
// On a Quiqdash order page it reads the RECEIVER's national address code (e.g. EDPC4520),
// shows it with a Search button, and shows the full address Google gives for it, ready to copy.
(function () {
  const QD_ORDER = /^https:\/\/business-ae-beta\.quiqup\.com\/order\/\d+/;
  const box = document.getElementById("ksa");
  if (!box) return;

  const css = document.createElement("style");
  css.textContent = `
    #ksa .card { background: #fff; border: 1px solid #ddd3f2; border-radius: 14px; padding: 10px 12px; margin-top: 10px; }
    #ksa .h { font-weight: 700; font-size: 12px; color: #5b2bb5; text-transform: uppercase; letter-spacing: .04em; }
    #ksa .who { font-size: 12px; color: #8a7fa8; margin-top: 2px; }
    #ksa .row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
    #ksa .code { font: 700 15px ui-monospace, Consolas, monospace; background: #f2ecfd; color: #2b2340; border-radius: 8px; padding: 4px 8px; }
    #ksa button { border: 0; border-radius: 10px; padding: 7px 12px; font-weight: 600; cursor: pointer; font-size: 12.5px; background: #5b2bb5; color: #fff; }
    #ksa button.light { background: #ece6f8; color: #5b2bb5; }
    #ksa button:disabled { opacity: .6; cursor: default; }
    #ksa .addr { margin-top: 10px; padding: 9px 10px; background: #f7f4fd; border-radius: 10px; font-size: 13px; line-height: 1.4; user-select: all; }
    #ksa .note { font-size: 11px; color: #8a7fa8; margin-top: 6px; }
    #ksa .err { font-size: 12px; color: #b3261e; margin-top: 8px; }
    #ksa a { color: #5b2bb5; }
  `;
  document.head.appendChild(css);

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Runs inside the Quiqdash order page: the Receiver Info section only.
  async function readReceiver() {
    for (let k = 0; k < 30 && !document.body.innerText.includes("Receiver Info"); k++) await new Promise((r) => setTimeout(r, 300));
    const t = document.body.innerText;
    const i = t.indexOf("Receiver Info");
    if (i < 0) return null;
    const j = t.indexOf("Order Info", i);
    const sec = t.slice(i, j > i ? j : i + 3000);
    const val = (label) => ((sec.match(new RegExp("\\n" + label + "\\s*\\n\\s*([^\\n]*)", "i")) || [])[1] || "").trim();
    const fromField = val("NATIONAL ADDRESS").toUpperCase().replace(/\s/g, "");
    let code = /^[A-Z]{4}\d{4}$/.test(fromField) ? fromField : "";
    if (!code && /saudi|^K?SA$/i.test(val("COUNTRY"))) { const m = sec.toUpperCase().match(/\b[A-Z]{4}\s?\d{4}\b/); if (m) code = m[0].replace(/\s/g, ""); }
    return { code, name: val("NAME"), country: val("COUNTRY"), city: val("CITY") };
  }

  function render(rcv, result, busy) {
    let h = `<div class="card"><div class="h">KSA receiver address</div>`;
    h += `<div class="who">${esc(rcv.name || "Receiver")}${rcv.city ? " · " + esc(rcv.city) : ""}</div>`;
    h += `<div class="row"><span class="code">${esc(rcv.code)}</span>
          <button id="ksaGo" ${busy ? "disabled" : ""}>${busy ? "Searching…" : result ? "Search again" : "Search"}</button></div>`;
    if (busy) h += `<div class="note">Looking it up on Google, this takes a few seconds…</div>`;
    if (result && result.ok) {
      h += `<div class="addr" id="ksaAddr">${esc(result.address)}</div>
            <div class="row"><button id="ksaCopy">Copy address</button></div>
            <div class="note">From ${esc(result.source)}. Check it matches the order before pasting.</div>`;
    } else if (result) {
      h += `<div class="err">${esc(result.error || "Something went wrong.")}</div>`;
      if (result.searchUrl) h += `<div class="note"><a href="${esc(result.searchUrl)}" target="_blank">Open the Google search</a> to look yourself.</div>`;
    }
    box.innerHTML = h + `</div>`;
    const go = document.getElementById("ksaGo");
    if (go) go.onclick = () => search(rcv);
    const cp = document.getElementById("ksaCopy");
    if (cp) cp.onclick = async () => {
      try { await navigator.clipboard.writeText(result.address); cp.textContent = "Copied ✓"; }
      catch (e) { cp.textContent = "Select the text and copy"; }
      setTimeout(() => { cp.textContent = "Copy address"; }, 1500);
    };
  }

  async function search(rcv) {
    render(rcv, null, true);
    let result;
    try { result = await chrome.runtime.sendMessage({ type: "ksa-lookup", code: rcv.code }); }
    catch (e) { result = { ok: false, error: "Quiqi couldn't search (" + (e.message || e) + "). Reload Quiqi and try again." }; }
    render(rcv, result || { ok: false, error: "No answer from Quiqi." }, false);
  }

  (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !QD_ORDER.test(tab.url || "")) return;
    let rcv;
    try {
      const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readReceiver });
      rcv = out && out.result;
    } catch (e) { return; }
    if (!rcv || !rcv.code) {
      if (rcv && /saudi|^K?SA$/i.test(rcv.country)) box.innerHTML = `<div class="card"><div class="h">KSA receiver address</div><div class="note">No national address code on this order's receiver.</div></div>`;
      return;
    }
    const saved = (await chrome.storage.session.get("ksa:" + rcv.code))["ksa:" + rcv.code];
    render(rcv, saved && saved.ok ? saved : null, false);
  })();
})();
