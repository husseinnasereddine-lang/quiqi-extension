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
    .qq .lbl { color: #8a7fa8; width: 74px; flex: none; }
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
    .qq .wh { border-color: #d9c9f7; }
    .qq .wh .name { font-size: 13.5px; }
    .qq .wh a[href^="tel:"] { white-space: nowrap; }
    .qq .note { background: #fff4e5; color: #8a4b00; border-radius: 8px; padding: 4px 8px; margin-top: 6px; font-size: 12px; font-weight: 600; }
  `;

  function clientCard(hit) {
    const c = hit.client;
    const poc = c.p.length ? c.p : c.m;
    return `
      <div class="card">
        <div class="name">${esc(c.n)} <span class="pill ${c.s}">${c.s}</span>${c.b ? '<span class="pill blocked">Orders blocked</span>' : ""}</div>
        <div class="row"><span class="lbl">Warehouse</span><span class="val ${c.wc ? "" : "warn"}">${esc(c.w)}</span></div>
        <div class="row"><span class="lbl">POC email</span><span class="val">${poc.map(esc).join("<br>") || "Not recorded"}</span></div>
        <div class="row"><span class="lbl">Owner</span><span class="val">${esc(c.o || "Not recorded")}</span></div>
        ${c.pl ? `<div class="row"><span class="lbl">Platform</span><span class="val">${esc(c.pl)}</span></div>` : ""}
        <div class="via">Matched on ${hit.via === "asn" ? "" : hit.via === "email" ? "email " : "domain "}<b>${esc(hit.matchedOn)}</b> · <a href="${QQ.salesforceUrl(c.id)}" target="_blank" rel="noopener">Open in Salesforce ↗</a></div>
      </div>`;
  }

  // Warehouse contacts (warehouses.js). "why" says where the warehouse came from.
  function warehouseCard(code, why) {
    const w = QQ_WAREHOUSES.byCode[code];
    if (!w) return "";
    const emails = w.emails.map(
      (x) => `<span class="${x.flag ? "warn" : ""}" ${x.flag ? 'title="Highlighted in red in the POC sheet"' : ""}>${esc(x.e)}</span>`
    ).join("<br>");
    const calls = w.calls.map(
      (c) => `${esc(c.n)} · <a href="tel:${esc(c.t.replace(/\s/g, ""))}">${esc(c.t)}</a>`
    ).join("<br>");
    const notes = w.notes.map((n) => `<div class="note">${esc(n)}</div>`).join("");
    return `
      <div class="card wh">
        <div class="name">🏭 ${esc(w.partner)} <span class="pill tag">${esc(code)}</span></div>
        <div class="via" style="margin-top:2px">${esc(why)}</div>
        ${notes}
        <div class="row"><span class="lbl">Address</span><span class="val">${esc(w.address)}</span></div>
        <div class="row"><span class="lbl">Call</span><span class="val">${calls || "Not recorded"}</span></div>
        <div class="row"><span class="lbl">Emails</span><span class="val">${emails || "Not recorded"}</span></div>
        ${w.emails.length ? `<div class="acts"><button class="act ghost" data-copyrow="${esc(w.emails.map((x) => x.e).join(", "))}" title="Copy every email, ready to paste into To or CC">Copy all emails</button></div>` : ""}
      </div>`;
  }

  // One card per warehouse involved: the inbound email's warehouse first, then each shown client's.
  function warehouseSection(inbound, clients) {
    const seen = new Map();
    if (inbound && inbound.warehouseCode) seen.set(inbound.warehouseCode, "From the inbound email");
    for (const h of clients.slice(0, 4)) {
      const code = h.client.wc;
      if (code && !seen.has(code)) seen.set(code, `${h.client.n}'s warehouse in Salesforce`);
      else if (code && seen.get(code) === "From the inbound email") seen.set(code, `From the inbound email · matches ${h.client.n} in Salesforce`);
    }
    const cards = [...seen].map(([code, why]) => warehouseCard(code, why)).filter(Boolean).join("");
    return cards ? `<h3>Warehouse contacts</h3>${cards}` : "";
  }

  const OMS_URL = "https://business-ae-beta.quiqup.com/order/";

  function orderChip(o) {
    const label = o.type === "quiqup" ? "Quiqup order" : "Partner order";
    return `<a class="chip ${o.type}" href="${OMS_URL}${encodeURIComponent(o.id)}" target="_blank" rel="noopener" title="Open in the OMS">
      <span class="top"><span class="num">${esc(o.id)}</span><span class="open">↗</span></span>
      <span class="typ ${o.sure ? "" : "unsure"}">${label}${o.sure ? "" : " (likely)"}</span>
      <span class="copy" data-copy="${esc(o.id)}" title="Copy the ID">Copy</span>
    </a>`;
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
    const orders = QQ.findOrderIds(text);
    // If an exact email matched, show those clients; list domain-only matches as a one-line hint.
    const exact = all.filter((h) => h.via === "email" || h.via === "asn");
    const clients = exact.length ? exact : all;
    const others = exact.length ? all.filter((h) => h.via === "domain") : [];
    let clientHtml = clients.length
      ? clients.slice(0, 4).map(clientCard).join("") + (clients.length > 4 ? `<div class="empty">+${clients.length - 4} more matches</div>` : "")
      : '<div class="empty">Unknown sender: no fulfilment client matches the emails here.</div>';
    if (others.length) {
      clientHtml += `<div class="via">Same email domain also used by: ${others.map((h) => esc(h.client.n)).join(", ")}</div>`;
    }
    const orderHtml = orders.length
      ? `<div class="chips">${orders.map(orderChip).join("")}</div>`
      : '<div class="empty">No order IDs spotted.</div>';
    const inboundHtml = inbound ? `<h3>Inbound</h3>${inboundCard(inbound)}` : "";
    const whHtml = warehouseSection(inbound, clients);
    return { clients, orders, inbound, markup: `<div class="qq">${inboundHtml}<h3>Client</h3>${clientHtml}${whHtml}<h3>Order IDs</h3>${orderHtml}</div>` };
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
  }

  return { STYLES, html, wireCopy, esc, TRACKER_COLUMNS };
})();
