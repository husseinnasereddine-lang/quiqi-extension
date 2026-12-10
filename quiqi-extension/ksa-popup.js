// Quiqi KSA address lookup (popup part). Kept apart from the rest of Quiqi.
// On a Quiqdash order page it reads the RECEIVER's national address code (e.g. EDPC4520),
// shows it with a Search button, and shows the full address Google gives for it, ready to copy.
// The search is a plain request for Google's results page: no tab or window opens.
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
    try { result = await lookup(rcv.code); }
    catch (e) { result = { ok: false, error: "Quiqi couldn't search (" + (e.message || e) + ").", searchUrl: googleUrl(rcv.code) }; }
    await chrome.storage.session.set({ ["ksa:" + rcv.code]: result });
    render(rcv, result, false);
  }

  const googleUrl = (code) => "https://www.google.com/search?hl=en&q=" + encodeURIComponent(code);

  // Gets Google's results page for the code without opening any tab, and reads the address
  // from it. One request per click on Search.
  async function lookup(code) {
    const url = googleUrl(code);
    const res = await fetch(url, { credentials: "include" });
    if (/\/sorry\//.test(res.url) || res.status === 429) {
      return { ok: false, error: "Google wants to check you're not a robot. Open the search, do the check, then click Search again.", searchUrl: url };
    }
    if (!res.ok) return { ok: false, error: "Google answered with an error (" + res.status + ").", searchUrl: url };
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const found = readAddress(toLines(doc), code);
    if (found) return { ok: true, code, address: found.address, source: found.source };
    return { ok: false, error: "Google didn't show an address for " + code + ".", searchUrl: url };
  }

  // The page's text, one line per block (the parsed page isn't drawn, so there's no innerText).
  function toLines(doc) {
    const BLOCK = /^(DIV|P|H1|H2|H3|H4|LI|UL|OL|TR|TD|TABLE|SECTION|HEADER|FOOTER|BR|CITE)$/;
    const out = []; let cur = "";
    const walk = (n) => {
      if (n.nodeType === 3) { cur += n.nodeValue; return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|IMG)$/i.test(n.tagName)) return;
      const b = BLOCK.test(n.tagName);
      if (b) { out.push(cur); cur = ""; }
      for (const c of n.childNodes) walk(c);
      if (b) { out.push(cur); cur = ""; }
    };
    if (doc.body) walk(doc.body);
    out.push(cur);
    return out.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  }

  function readAddress(lines, code) {
    const C = code.toUpperCase();
    const clean = (s) => s.replace(/\s*Read more\s*$/i, "").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
    // 1. Google's own map card: "Map results", a title line (a street, or just the code), then the
    //    address line with the postal code. The code may be in either line.
    const mi = lines.findIndex((l) => /^Map results$/i.test(l));
    if (mi >= 0) {
      const end = Math.min(mi + 7, lines.length);
      let k = -1;
      for (let i = mi + 1; i < end && k < 0; i++) if (/\b\d{5}\b/.test(lines[i])) k = i;
      for (let i = mi + 1; i < end && k < 0; i++) if (lines[i].toUpperCase().includes(C) && lines[i].toUpperCase() !== C) k = i;
      if (k > 0) {
        const prev = lines[k - 1];
        const usePrev = k - 1 > mi && prev.toUpperCase() !== C && !lines[k].includes(prev) && !/^(Directions|Share|Website)$/i.test(prev);
        let address = clean(usePrev ? prev + ", " + lines[k] : lines[k]);
        if (!address.toUpperCase().includes(C)) address = code + ", " + address;
        return { address, source: "Google map card" };
      }
    }
    // 2. First web result whose text has the code and a 5-digit postal code.
    for (let k = 0; k < lines.length; k++) {
      const l = lines[k];
      if (!l.toUpperCase().includes(C) || !/\b\d{5}\b/.test(l)) continue;
      const sentence = l.split(/(?<=\.)\s+/).find((s) => s.toUpperCase().includes(C)) || l;
      let site = "";
      for (let b = k - 1; b >= Math.max(0, k - 4); b--) {
        const m = lines[b].match(/https?:\/\/([^\s›/]+)/);
        if (m) { site = m[1].replace(/^www\./, ""); break; }
      }
      return { address: clean(sentence.replace(/^[A-Z][a-z]{2} \d{1,2}, \d{4}\s*[—-]\s*/, "")), source: site ? "web result from " + site : "Google results" };
    }
    return null;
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
