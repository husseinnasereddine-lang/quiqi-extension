// Quiqi UI: builds the result card from what core.js found. Shared by the panel and the popup.

const QQRender = (() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const STYLES = `
    :host, .qq-root { all: initial; }
    .qq { font: 13px/1.45 -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #2b2340; }
    .qq * { box-sizing: border-box; }
    .qq h3 { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #8a7fa8; margin: 14px 0 6px; font-weight: 600; }
    .qq .empty { color: #8a7fa8; font-style: italic; padding: 6px 0; }
    .qq .card { background: #fff; border: 1px solid #ece6f8; border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; box-shadow: 0 1px 2px rgba(91,43,181,.06); }
    .qq .name { font-weight: 700; font-size: 14px; color: #2b2340; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .qq .pill { font-size: 10.5px; font-weight: 600; padding: 1px 8px; border-radius: 999px; }
    .qq .Live { background: #e3f7ea; color: #1d7a3f; }
    .qq .Onboarding { background: #fff3d6; color: #8a5a00; }
    .qq .Churned { background: #f1eff5; color: #6b6480; }
    .qq .blocked { background: #fde4e4; color: #b42318; }
    .qq .row { display: flex; gap: 8px; margin-top: 5px; }
    .qq .lbl { color: #8a7fa8; width: 96px; flex: none; }
    .qq .val { word-break: break-word; }
    .qq .warn { color: #b42318; }
    .qq .via { font-size: 11px; color: #8a7fa8; margin-top: 6px; }
    .qq a { color: #5b2bb5; text-decoration: none; font-weight: 600; }
    .qq a:hover { text-decoration: underline; }
    .qq .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .qq a.chip { border: 1px solid #ece6f8; background: #faf8ff; border-radius: 10px; padding: 6px 9px; cursor: pointer; display: flex; flex-direction: column; min-width: 118px; transition: transform .08s, background .15s; text-decoration: none; font-weight: 400; }
    .qq a.chip:hover { text-decoration: none; }
    .qq .chip .top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .qq .chip .open { color: #7c4ddb; font-size: 12px; font-weight: 700; }
    .qq .chip .copy { align-self: flex-start; margin-top: 4px; font-size: 10.5px; font-weight: 600; color: #5b2bb5; background: #ece6f8; border-radius: 6px; padding: 1px 7px; }
    .qq .chip .copy:hover { background: #ddd0f7; }
    .qq .chip:hover { background: #f1ebff; transform: translateY(-1px); }
    .qq .chip .num { font: 600 13.5px/1.2 ui-monospace, Consolas, monospace; color: #2b2340; }
    .qq .chip .typ { font-size: 10.5px; color: #8a7fa8; }
    .qq .chip.quiqup { border-color: #cdb9f5; }
    .qq .chip.copied { background: #e3f7ea; border-color: #9fd9b3; }
    .qq .unsure { font-style: italic; }
    .qq .inbound { background: linear-gradient(180deg, #fff 0%, #fbf8ff 100%); border-color: #d9c9f7; }
    .qq .inbound .name { font-size: 13.5px; }
    .qq .tag { background: #ece6f8; color: #5b2bb5; }
    .qq .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; margin-top: 8px; }
    .qq .grid div { background: #faf8ff; border-radius: 8px; padding: 5px 8px; }
    .qq .grid .k { display: block; font-size: 10.5px; color: #8a7fa8; }
    .qq .grid .v { font-weight: 600; word-break: break-all; }
    .qq .grid .wide { grid-column: 1 / -1; }
    .qq .muted { color: #8a7fa8; font-size: 11px; margin-top: 6px; }
    .qq .acts { display: flex; gap: 6px; margin-top: 10px; }
    .qq .act { border: 0; border-radius: 9px; padding: 7px 10px; font: 600 12px -apple-system, "Segoe UI", Arial, sans-serif; cursor: pointer; }
    .qq .act.primary { background: #5b2bb5; color: #fff; flex: 1; }
    .qq .act.primary[disabled] { background: #cfc4e6; cursor: not-allowed; }
    .qq .act.ghost { background: #ece6f8; color: #5b2bb5; }
    .qq a[href^="tel:"] { white-space: nowrap; }
    .qq .muted-inline { color: #8a7fa8; font-size: 11px; }
    .qq .mini-copy { font-size: 10.5px; font-weight: 600; color: #5b2bb5; background: #ece6f8; border-radius: 6px; padding: 1px 7px; cursor: pointer; white-space: nowrap; }
    .qq .mini-copy:hover { background: #ddd0f7; }
    .qq .act.imp { padding: 4px 10px; font-size: 11.5px; background: #5b2bb5; color: #fff; }
    .qq .act.imp[disabled] { background: #cfc4e6; cursor: wait; }
    .qq .imp-msg { display: block; margin-top: 3px; }
  `;

  // The warehouse POC name(s) from warehouses.js, on one line.
  function warehousePoc(code) {
    const w = code && QQ_WAREHOUSES.byCode[code];
    if (!w || !w.calls.length) return "";
    const people = w.calls.map((p) => esc(p.n)).join(", ");
    return `<div class="row"><span class="lbl">WH POC</span><span class="val">${people}</span></div>`;
  }

  // The account manager (Salesforce account owner) from am-list.js.
  function amRow(id) {
    const am = typeof QQ_AMS !== "undefined" && QQ_AMS.byId[id];
    let val;
    if (!am || !am.n) val = '<span class="warn">Not recorded</span>';
    else if (am.n === "Team Infra") val = '<span class="warn">None assigned</span> <span class="muted-inline">(self-signup, Customer Support)</span>';
    else val = esc(am.n) + (am.a ? "" : ' <span class="muted-inline">(no longer active)</span>');
    return `<div class="row"><span class="lbl">AM</span><span class="val">${val}</span></div>`;
  }

  // Says which kind of client email the ticket's email matched.
  function matchedLabel(hit) {
    if (hit.via === "asn") return "";
    if (hit.via === "domain") return "email domain ";
    const e = hit.matchedOn.toLowerCase(), c = hit.client;
    if (c.m.some((x) => x.toLowerCase() === e)) return "the Quiqdash login ";
    if (c.p.some((x) => x.toLowerCase() === e)) return "ops contact ";
    return "client contact ";
  }

  // inboundCode: the warehouse from an inbound email, used when Salesforce has none.
  function clientCard(hit, inboundCode) {
    const c = hit.client;
    return `
      <div class="card">
        <div class="name">${esc(c.n)} <span class="pill ${c.s}">${c.s}</span>${c.b ? '<span class="pill blocked">Orders blocked</span>' : ""}</div>
        <div class="row"><span class="lbl">Warehouse</span><span class="val ${c.wc ? "" : "warn"}">${esc(c.w)}</span></div>
        ${warehousePoc(c.wc || inboundCode)}
        <div class="row"><span class="lbl">Quiqdash login</span><span class="val">${c.m.length ? `${esc(c.m[0])} <span class="mini-copy" data-copy="${esc(c.m[0])}" title="Copy the email">Copy</span>` : '<span class="warn">Not recorded</span>'}</span></div>
        ${c.m.length ? `<div class="row"><span class="lbl"></span><span class="val"><button class="act imp" data-imp="${esc(c.m[0])}" title="Log in as this client in a private window. Your own Quiqdash login stays as it is.">Open as client ↗</button> <span class="imp-msg muted-inline"></span></span></div>` : ""}
        ${amRow(c.id)}
        <div class="row"><span class="lbl">BDM</span><span class="val">${c.o === "Team" ? "None (self-signup)" : esc(c.o || "Not recorded")}</span></div>
        ${c.pl ? `<div class="row"><span class="lbl">Platform</span><span class="val">${esc(c.pl)}</span></div>` : ""}
        <div class="via">Matched on ${matchedLabel(hit)}<b>${esc(hit.matchedOn)}</b> · <a href="${QQ.salesforceUrl(c.id)}" target="_blank" rel="noopener">Open in Salesforce ↗</a></div>
      </div>`;
  }

  // FF tracker columns A to J. G (Priority #) and I (Inbound Received Date) are left blank.
  const TRACKER_COLUMNS = ["New Client", "Client Name", "Status Update", "ASN ID", "# Of SKUs", "# Of Units", "Priority #", "Inbound Booked Date", "Inbound Received Date", "Inbound Expected Completion Date"];

  function trackerRow(ib) {
    return [ib.newClient || "No", ib.clientName, "Scheduled", ib.asn, ib.skus, ib.units, "", ib.bookedDateDmy, "", ib.expectedDateDmy];
  }

  function inboundCard(ib) {
    const cell = (k, v, wide) => `<div class="${wide ? "wide" : ""}"><span class="k">${k}</span><span class="v">${esc(v || "–")}</span></div>`;
    const whNote = ib.client && ib.client.wc === "" && ib.warehouse ? `<div class="muted">Salesforce has no warehouse for this client. The email says ${esc(ib.warehouseInEmail)}.</div>` : "";
    return `
      <div class="card inbound">
        <div class="name">📦 Inbound booking <span class="pill tag">${esc(ib.warehouse || "Warehouse unknown")}</span></div>
        <div class="grid">
          ${cell("A · New client", ib.newClient || "No")}
          ${cell("C · Status", "Scheduled")}
          ${cell("B · Client name", ib.clientName, true)}
          ${cell("D · ASN ID", ib.asn, true)}
          ${cell("E · SKUs", ib.skus)}
          ${cell("F · Units", ib.units)}
          ${cell("H · Booked date", ib.bookedDateDmy)}
          ${cell("J · Expected (+3 days)", ib.expectedDateDmy)}
          ${cell("Slot (Dubai time)", ib.scheduledTime)}
          ${cell("Inbound type", ib.inboundType)}
        </div>
        ${whNote}
        <div class="acts">
          <button class="act primary" disabled title="Needs access to the FF tracker sheet first">Add to FF tracker</button>
          <button class="act ghost" data-copyrow="${esc(trackerRow(ib).join("\t"))}" title="Copy as one row, ready to paste into the sheet">Copy row</button>
        </div>
        <div class="muted">Sheet push isn't connected yet. Click the A cell of an empty row, then paste: it fills A to J, leaving G and I blank.</div>
      </div>`;
  }

  function html(text) {
    const inbound = QQ.parseInbound(text);
    let all = QQ.matchClients(text);
    if (inbound && inbound.client && !all.some((h) => h.client.id === inbound.client.id)) {
      all = [{ client: inbound.client, via: "asn", matchedOn: "the ASN ID" }, ...all];
    }
    // If an exact email matched, show those clients; list domain-only matches as a one-line hint.
    const exact = all.filter((h) => h.via === "email" || h.via === "asn");
    const clients = exact.length ? exact : all;
    const others = exact.length ? all.filter((h) => h.via === "domain") : [];
    let clientHtml = clients.length
      ? clients.slice(0, 4).map((h) => clientCard(h, inbound && inbound.warehouseCode)).join("") + (clients.length > 4 ? `<div class="empty">+${clients.length - 4} more matches</div>` : "")
      : '<div class="empty">Unknown sender: no fulfilment client matches the emails here.</div>';
    if (others.length) {
      clientHtml += `<div class="via">Same email domain also used by: ${others.map((h) => esc(h.client.n)).join(", ")}</div>`;
    }
    const inboundHtml = inbound ? `<h3>Inbound</h3>${inboundCard(inbound)}` : "";
    return { clients, inbound, markup: `<div class="qq">${inboundHtml}<h3>Client</h3>${clientHtml}</div>` };
  }

  function wireCopy(root) {
    root.querySelectorAll("[data-copyrow]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault();
        try { await navigator.clipboard.writeText(el.dataset.copyrow); } catch (err) { /* clipboard blocked */ }
        const old = el.textContent; el.textContent = "Copied ✓";
        setTimeout(() => { el.textContent = old; }, 1400);
      });
    });
    root.querySelectorAll("[data-copy]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        try { await navigator.clipboard.writeText(el.dataset.copy); } catch (e) { /* clipboard blocked */ }
        const chip = el.closest(".chip") || el;
        chip.classList.add("copied");
        const old = el.textContent;
        el.textContent = "Copied ✓";
        setTimeout(() => { chip.classList.remove("copied"); el.textContent = old; }, 1200);
      });
    });
    // "Open as client": the background worker gets the link and opens a private window.
    root.querySelectorAll("[data-imp]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        const msg = el.parentElement.querySelector(".imp-msg");
        const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("warn", !!bad); };
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) { say("Only works inside the extension.", true); return; }
        el.disabled = true; say("Opening a private window…");
        try {
          const r = await chrome.runtime.sendMessage({ type: "qq-impersonate", email: el.dataset.imp });
          if (r && r.ok) say("Opened in a private window. Close it to log the client out.");
          else say((r && r.error) || "Couldn't open it.", true);
        } catch (err) {
          say("Quiqi was updated. Reload this page and try again.", true);
        }
        el.disabled = false;
      });
    });
  }

  return { STYLES, html, wireCopy, esc, TRACKER_COLUMNS };
})();
