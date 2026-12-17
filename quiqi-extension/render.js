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
    .qq .note { background: #fff8e1; border: 1px solid #f3dc9b; color: #6b4e00; border-radius: 10px; padding: 7px 10px; margin-top: 6px; font-size: 12px; line-height: 1.4; }
    .qq .note.ok { background: #e9f8ef; border-color: #a9e0bf; color: #1d6b3a; }
    .qq .note.bad { background: #fdecec; border-color: #f3b8b8; color: #a01f17; }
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
    .qq details.cc { margin-top: 8px; border-top: 1px dashed #ece6f8; padding-top: 6px; }
    .qq details.cc summary { cursor: pointer; color: #5b2bb5; font-weight: 600; font-size: 12px; list-style: none; }
    .qq details.cc summary::-webkit-details-marker { display: none; }
    .qq details.cc summary::before { content: "▸ "; }
    .qq details.cc[open] summary::before { content: "▾ "; }
    .qq details.cc .grp { font-size: 10.5px; color: #8a7fa8; text-transform: uppercase; letter-spacing: .05em; margin: 7px 0 3px; display: flex; justify-content: space-between; align-items: center; }
    .qq details.cc .grp .mini-copy { text-transform: none; letter-spacing: 0; }
    .qq details.cc .em { display: flex; justify-content: space-between; gap: 6px; padding: 2px 0; word-break: break-all; }
    .qq details.cc .tag-s { font-size: 10px; color: #8a7fa8; white-space: nowrap; }

    .qq .fld { width: 100%; margin-top: 6px; padding: 7px 9px; border: 1px solid #ddd0f7; border-radius: 9px; background: #fff; color: #2b2340; font: 12.5px -apple-system, "Segoe UI", Arial, sans-serif; }
    .qq .fld:focus { outline: 2px solid #7c4ddb; outline-offset: -1px; }
    .qq .fl { display: block; margin-top: 8px; font-size: 11px; color: #8a7fa8; }
    .qq .fl .fld { margin-top: 2px; }
    /* Message courier button (v0.19.2): a scooter on a little road. */
    .qq .cbtn { position: relative; display: flex; align-items: center; gap: 9px; width: 100%; margin: 0; padding: 5px 9px 5px 5px; border: 0; border-radius: 999px; overflow: hidden; cursor: pointer; text-align: left; color: #fff;
      background: linear-gradient(120deg, #5b2bb5, #8b5cf0 55%, #e27bc0); background-size: 180% 100%; box-shadow: 0 8px 18px rgba(91,43,181,.28), inset 0 1px 0 rgba(255,255,255,.28); transition: transform .18s cubic-bezier(.3,1.6,.5,1), box-shadow .18s, background-position .5s; }
    .qq .cbtn:hover { transform: translateY(-2px); background-position: 100% 0; box-shadow: 0 12px 24px rgba(91,43,181,.34), inset 0 1px 0 rgba(255,255,255,.28); }
    .qq .cbtn:active { transform: scale(.97); }
    .qq .cbtn:focus-visible { outline: 3px solid #cdb9f5; outline-offset: 2px; }
    .qq .cbtn .ico { flex: none; width: 28px; height: 28px; border-radius: 50%; background: #fff; display: grid; place-items: center; font-size: 16px; line-height: 1; }
    .qq .cbtn .ico span { display: inline-block; animation: qqRide 1.1s ease-in-out infinite; }
    .qq .cbtn:hover .ico span { animation: qqZoom .7s cubic-bezier(.4,0,.3,1); }
    .qq .cbtn b { flex: none; font: 700 13px/1.2 -apple-system, "Segoe UI", Arial, sans-serif; }
    .qq .cbtn small { min-width: 0; margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 500 11.5px/1.2 -apple-system, "Segoe UI", Arial, sans-serif; opacity: .92; }
    .qq .cbtn .go { width: 20px; height: 20px; flex: none; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.22); font: 700 13px/1 "Segoe UI", Arial, sans-serif; transition: transform .2s; }
    .qq .cbtn:hover .go { transform: translateX(3px); }
    @keyframes qqRide { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-2px) rotate(-3deg); } }
    @keyframes qqZoom { 0% { transform: none; } 45% { transform: translateX(-34px); } 46% { transform: translateX(34px); } 100% { transform: none; } }

    /* v0.18 motion. Entrance plays only when the panel first opens (.enter), not on every redraw. */
    .qq .card { transition: transform .18s ease, box-shadow .18s ease, border-color .18s; }
    .qq .card:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(91,43,181,.10); border-color: #ddd0f7; }
    .enter .qq > *, .qq.enter > * { animation: qqUp .42s cubic-bezier(.2,.85,.3,1.15) both; }
    .enter .qq > :nth-child(2) { animation-delay: .05s; } .enter .qq > :nth-child(3) { animation-delay: .1s; }
    .enter .qq > :nth-child(4) { animation-delay: .15s; } .enter .qq > :nth-child(5) { animation-delay: .2s; }
    .enter .qq > :nth-child(6) { animation-delay: .25s; } .enter .qq > :nth-child(n+7) { animation-delay: .3s; }
    @keyframes qqUp { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
    .qq .note { position: relative; overflow: hidden; }
    .qq .note:not(.ok):not(.bad)::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.55) 50%, transparent 70%); background-size: 250% 100%; animation: qqShine 2.2s ease-in-out infinite; }
    .qq .note.ok { animation: qqGlow 1.2s ease-out 1; }
    @keyframes qqShine { from { background-position: 150% 0; } to { background-position: -100% 0; } }
    @keyframes qqGlow { 0% { box-shadow: 0 0 0 0 rgba(29,107,58,.35); } 100% { box-shadow: 0 0 0 10px rgba(29,107,58,0); } }
    .qq .act, .qq .mini-copy, .qq .chip .copy { transition: transform .1s ease, background .15s; }
    .qq .act:active, .qq .mini-copy:active, .qq .chip .copy:active { transform: scale(.93); }
    .qq .act.primary:not([disabled]):hover { background: #6a37c9; }
    .qq details.cc summary::before { display: inline-block; transition: transform .2s; }
    .qq details.cc[open] > :not(summary) { animation: qqUp .25s ease-out both; }
    .qq .loadbox { padding: 6px 0 4px; }
    .qq .loadmsg { color: #8a7fa8; font-size: 12px; margin-bottom: 8px; }
    .qq .dots::after { content: ""; display: inline-block; width: 1.2em; text-align: left; animation: qqDots 1.2s steps(4, end) infinite; }
    @keyframes qqDots { 0% { content: ""; } 25% { content: "."; } 50% { content: ".."; } 75%, 100% { content: "..."; } }
    .qq .skel { display: grid; gap: 7px; }
    .qq .skel i { display: block; height: 10px; border-radius: 6px; background: linear-gradient(90deg, #ece6f8 0%, #f8f5ff 45%, #ece6f8 90%); background-size: 220% 100%; animation: qqShim 1.25s linear infinite; }
    .qq .skel i:nth-child(1) { width: 92%; } .qq .skel i:nth-child(2) { width: 74%; } .qq .skel i:nth-child(3) { width: 56%; }
    @keyframes qqShim { from { background-position: 220% 0; } to { background-position: -220% 0; } }
    @media (prefers-reduced-motion: reduce) { .qq *, .qq *::before, .qq *::after { animation: none !important; transition: none !important; } }
  `;

  // The floating panel (Freshdesk tickets and Quiqdash orders).
  const PANEL_STYLES = `
    .panel { width: 330px; max-height: 70vh; display: flex; flex-direction: column; background: #f7f4fd; border-radius: 28px;
             box-shadow: 0 12px 32px rgba(43,35,64,.22), 0 0 0 1px rgba(91,43,181,.12); overflow: hidden;
             font: 13px -apple-system, "Segoe UI", Roboto, Arial, sans-serif; transform-origin: bottom right; }
    .panel.enter { animation: pop .45s cubic-bezier(.2,.9,.3,1.25); }
    @keyframes pop { from { transform: translateY(18px) scale(.6); opacity: 0; border-radius: 26px; } to { transform: none; opacity: 1; } }
    .head { background: linear-gradient(135deg, #5b2bb5, #7c4ddb); background-size: 220% 220%; animation: qqGrad 9s ease-in-out infinite; color: #fff; padding: 10px 12px; display: flex; align-items: center; gap: 10px; cursor: pointer; user-select: none; }
    .face { width: 34px; height: 34px; border-radius: 10px; background: #fff; color: #5b2bb5; display: grid; place-items: center;
            font: 700 13px ui-monospace, Consolas, monospace; box-shadow: inset 0 -3px 0 #e4d8fb; flex: none; }
    .title { font-weight: 700; font-size: 14px; }
    .sub { font-size: 11px; opacity: .85; }
    .btns { margin-left: auto; display: flex; gap: 4px; }
    .btn { background: rgba(255,255,255,.18); border: 0; color: #fff; border-radius: 8px; padding: 4px 8px; font-size: 12px; cursor: pointer; }
    .btn:hover { background: rgba(255,255,255,.3); }
    .btn { transition: background .15s, transform .1s; } .btn:active { transform: scale(.9); }
    @keyframes qqGrad { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
    .eyes { display: inline-block; animation: qqBlink 5s infinite; transform-origin: 50% 55%; }
    @keyframes qqBlink { 0%, 91%, 100% { transform: none; } 93% { transform: scaleY(.12); } 95% { transform: none; } 97% { transform: scaleY(.12); } 99% { transform: none; } }
    .face { transition: transform .25s cubic-bezier(.3,1.6,.5,1); } .head:hover .face { transform: rotate(-8deg) scale(1.06); }
    .face.busy .eyes { animation: qqLook 1.6s ease-in-out infinite; }
    @keyframes qqLook { 0%, 100% { transform: translateX(-2px); } 50% { transform: translateX(2px); } }
    .body { padding: 2px 12px 10px; overflow: auto; }
    .foot { font-size: 10.5px; color: #8a7fa8; padding: 6px 12px 9px; border-top: 1px solid #ece6f8; background: #fbfaff; }
    .mini { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, #5b2bb5, #7c4ddb); color: #fff;
            display: grid; place-items: center; cursor: pointer; box-shadow: 0 8px 22px rgba(43,35,64,.3);
            font: 700 14px ui-monospace, Consolas, monospace; position: relative; animation: qqBob 3.2s ease-in-out infinite; transition: filter .15s; }
    .mini.enter { animation: qqMiniIn .4s cubic-bezier(.2,.9,.3,1.4), qqBob 3.2s ease-in-out .4s infinite; }
    .mini:hover { filter: brightness(1.12); animation-play-state: paused; }
    @keyframes qqBob { 0%, 100% { transform: translateY(0); box-shadow: 0 8px 22px rgba(43,35,64,.3); } 50% { transform: translateY(-4px); box-shadow: 0 14px 26px rgba(43,35,64,.22); } }
    @keyframes qqMiniIn { from { transform: scale(.3) rotate(-20deg); opacity: 0; } to { transform: none; opacity: 1; } }
    .badge { animation: qqBadge .5s cubic-bezier(.3,1.8,.5,1) both; }
    @keyframes qqBadge { from { transform: scale(0); } to { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .panel, .panel *, .mini, .mini *, .eyes, .head, .face { animation: none !important; transition: none !important; } }
    .badge { position: absolute; top: -5px; right: -5px; background: #ff6b8b; color: #fff; border-radius: 999px; font: 700 10.5px Arial; padding: 2px 6px; }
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

  // Cutoff times and linehaul method (Salesforce) from cutoffs.js.
  const LINEHAUL = { "Standard linehaul route": "Standard", "Bespoke linehaul timings": "Bespoke" };
  const cutoffRec = (id) => (id && typeof QQ_CUTOFFS !== "undefined" && QQ_CUTOFFS.byId[String(id).slice(0, 15)]) || null;

  // AM for any account (not only fulfilment clients), from the account owner in cutoffs.js.
  function anyAmRow(id) {
    const x = cutoffRec(id);
    const am = x && x.am != null ? QQ_CUTOFFS.ams[x.am] : null;
    let val;
    if (!am) val = '<span class="warn">Not recorded</span>';
    else if (am[0] === "Team Infra") val = '<span class="warn">None assigned</span> <span class="muted-inline">(self-signup, Customer Support)</span>';
    else val = esc(am[0]) + (am[1] ? "" : ' <span class="muted-inline">(no longer active)</span>');
    return `<div class="row"><span class="lbl">AM</span><span class="val">${val}</span></div>`;
  }

  function cutoffRows(id) {
    const x = cutoffRec(id) || {};
    const times = [["Same day", x.sd], ["Next day", x.nd], ["4-hour", x.h4]].filter((t) => t[1]);
    const cut = times.length
      ? times.map((t) => `${t[0]} <b>${esc(t[1])}</b>`).join(" · ")
      : '<span class="warn">Not recorded</span>';
    let lh;
    if (!x.l) lh = '<span class="warn">Not recorded</span>';
    else if (LINEHAUL[x.l]) lh = `<b>${LINEHAUL[x.l]}</b>`;
    else lh = `${esc(x.l)} <span class="muted-inline">(not set to Standard or Bespoke)</span>`;
    if (x.lt) lh += `<div class="muted-inline" style="white-space:pre-line;margin-top:2px">Timing: ${esc(x.lt.trim())}</div>`;
    return `<div class="row"><span class="lbl">Cutoff</span><span class="val">${cut}</span></div>
        <div class="row"><span class="lbl">Linehaul</span><span class="val">${lh}</span></div>`;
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
        <div class="row"><span class="lbl">Quiqdash login</span><span class="val">${c.m.length ? copyable(c.m[0]) : '<span class="warn">Not recorded</span>'}</span></div>
        ${c.m.length ? impButton(c.m[0]) : ""}
        ${amRow(c.id)}
        <div class="row"><span class="lbl">BDM</span><span class="val">${c.o === "Team" ? "None (self-signup)" : esc(c.o || "Not recorded")}</span></div>
        ${c.pl ? `<div class="row"><span class="lbl">Platform</span><span class="val">${esc(c.pl)}</span></div>` : ""}
        ${ccDropdown(c, c.wc || inboundCode)}
        <div class="via">Matched on ${matchedLabel(hit)}<b>${esc(hit.matchedOn)}</b> · <a href="${QQ.salesforceUrl(c.id)}" target="_blank" rel="noopener">Open in Salesforce ↗</a></div>
      </div>`;
  }

  // "Who to CC": hidden until clicked, so the card stays short.
  // Client: the Quiqdash login and the ops contacts from Salesforce. Warehouse: the emails from
  // the Partner Facility POCs sheet (warehouses.js). Each email has Copy; "Copy all" copies them
  // separated by "; ", ready for the CC box.
  function ccDropdown(c, whCode) {
    const seen = new Set();
    const client = [];
    const add = (list, e, tag) => { const k = String(e || "").trim().toLowerCase(); if (k && !seen.has(k)) { seen.add(k); list.push({ e: String(e).trim(), tag }); } };
    c.m.forEach((e) => add(client, e, "Quiqdash login"));
    c.p.forEach((e) => add(client, e, "ops contact"));
    const w = whCode && QQ_WAREHOUSES.byCode[whCode];
    const wh = [];
    if (w) (w.emails || []).forEach((x) => add(wh, x.e, ""));
    if (!client.length && !wh.length) return "";
    const group = (title, list) => list.length ? `
      <div class="grp"><span>${esc(title)}</span><span class="mini-copy" data-copy="${esc(list.map((x) => x.e).join("; "))}" title="Copy all, separated by ; for the CC box">Copy all</span></div>
      ${list.map((x) => `<div class="em"><span>${esc(x.e)}${x.tag ? ` <span class="tag-s">${esc(x.tag)}</span>` : ""}</span><span class="mini-copy" data-copy="${esc(x.e)}">Copy</span></div>`).join("")}` : "";
    return `
      <details class="cc">
        <summary>Who to CC (${client.length + wh.length})</summary>
        ${group("Client", client)}
        ${w ? group("Warehouse · " + w.partner, wh) : ""}
      </details>`;
  }

  const impButton = (email) => `<div class="row"><span class="lbl"></span><span class="val"><button class="act imp" data-imp="${esc(email)}" title="Log in as this client in a private window. Your own Quiqdash login stays as it is.">Open as client ↗</button> <span class="imp-msg muted-inline"></span></span></div>`;
  const copyable = (email) => `${esc(email)} <span class="mini-copy" data-copy="${esc(email)}" title="Copy the email">Copy</span>`;

  // Quiqdash order page: o = {id, brandName, businessPartnerID, userEmail, userFullname}.
  // The order's user is a real Quiqdash user of the client, so impersonation uses that email.
  function orderHtml(o) {
    const id15 = String(o.businessPartnerID || "").slice(0, 15);
    const c = id15 ? QQ_DATA.clients.find((x) => x.id.slice(0, 15) === id15) : null;
    const byStaff = /@quiqup\.com$/i.test(o.userEmail || "");
    const login = o.userEmail && !byStaff ? o.userEmail : (c && c.m[0]) || "";
    const card = `
      <div class="card">
        <div class="name">${esc(c ? c.n : o.brandName || "Unknown client")} ${c ? `<span class="pill ${c.s}">${c.s}</span>${c.b ? '<span class="pill blocked">Orders blocked</span>' : ""}` : '<span class="pill Churned">Not a fulfilment client</span>'}</div>
        ${o.userEmail ? `<div class="row"><span class="lbl">Placed by</span><span class="val">${esc(o.userFullname || "")}${byStaff ? ' <span class="muted-inline">(Quiqup staff)</span>' : ""}</span></div>` : ""}
        <div class="row"><span class="lbl">Quiqdash login</span><span class="val">${login ? copyable(login) : '<span class="warn">Not known</span>'}</span></div>
        ${login ? impButton(login) : ""}
        ${c && c.m[0] && c.m[0].toLowerCase() !== login.toLowerCase() ? `<div class="row"><span class="lbl">Account email</span><span class="val">${copyable(c.m[0])}</span></div>` : ""}
        ${c ? `<div class="row"><span class="lbl">Warehouse</span><span class="val ${c.wc ? "" : "warn"}">${esc(c.w)}</span></div>
        ${warehousePoc(c.wc)}
        ${amRow(c.id)}
        ${cutoffRows(c.id)}
        <div class="row"><span class="lbl">BDM</span><span class="val">${c.o === "Team" ? "None (self-signup)" : esc(c.o || "Not recorded")}</span></div>
        ${ccDropdown(c, c.wc)}` : o.businessPartnerID ? `${anyAmRow(o.businessPartnerID)}
        ${cutoffRows(o.businessPartnerID)}` : ""}
        ${o.businessPartnerID ? `<div class="via">From Quiqdash order <b>${esc(o.id)}</b> · <a href="${QQ.salesforceUrl(o.businessPartnerID)}" target="_blank" rel="noopener">Open in Salesforce ↗</a></div>` : ""}
      </div>`;
    return { client: c, markup: `<div class="qq"><h3>Client of this order</h3>${card}</div>` };
  }

  // FF tracker columns A to J. G (Priority #) and I (Inbound Received Date) are left blank.
  const TRACKER_COLUMNS = ["New Client", "Client Name", "Status Update", "ASN ID", "# Of SKUs", "# Of Units", "Priority #", "Inbound Booked Date", "Inbound Received Date", "Inbound Expected Completion Date"];

  function trackerRow(ib) {
    return [ib.newClient || "No", ib.clientName, "Scheduled", ib.asn, ib.skus, ib.units, "", ib.bookedDateDmy, "", ib.expectedDateDmy];
  }

  function inboundCard(ib) {
    const cell = (k, v, wide) => `<div class="${wide ? "wide" : ""}"><span class="k">${k}</span><span class="v">${esc(v || "–")}</span></div>`;
    const whNote = ib.client && ib.client.wc === "" && ib.warehouse ? `<div class="muted">Salesforce has no warehouse for this client. The email says ${esc(ib.warehouseInEmail || ib.warehouse)}.</div>` : "";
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
    // Any other ASN in the ticket (e.g. "Inbound Completed" emails sent by Quiqup, with no client email).
    for (const a of QQ.findAsnClients(text)) {
      if (!all.some((h) => h.client.id === a.client.id)) all = [{ client: a.client, via: "asn", matchedOn: "ASN " + a.asn }, ...all];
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
          const m = (err && err.message) || String(err);
          say(/context invalidated/i.test(m) ? "Quiqi was updated. Reload this page and try again." : "Error: " + m, true);
        }
        el.disabled = false;
      });
    });
  }

  // The panel's minimised state, remembered across pages and tabs (Freshdesk and Quiqdash share it).
  // onChange(collapsed) runs once with the saved value and again whenever it changes in any tab.
  function rememberCollapsed(onChange) {
    try {
      chrome.storage.local.get("qqCollapsed").then((r) => onChange(!!r.qqCollapsed)).catch(() => {});
      chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.qqCollapsed) onChange(!!ch.qqCollapsed.newValue); });
    } catch (e) { /* storage not available: keep the default (open) */ }
  }
  function saveCollapsed(v) {
    try { chrome.storage.local.set({ qqCollapsed: !!v }); } catch (e) { /* Quiqi was reloaded: ignore */ }
  }

  // Loading state (v0.18): a message with animated dots over shimmering skeleton lines.
  const loadingHtml = (msg) => `<div class="loadbox"><div class="loadmsg">${esc(msg)}<span class="dots"></span></div><div class="skel"><i></i><i></i><i></i></div></div>`;

  // Shared by the panel (courier-qd.js) and the toolbar popup (popup.js).
  const courierButton = (id, courier) => `<button class="cbtn" id="${id}"${courier ? ` title="${esc(courier)}"` : ""}><span class="ico" aria-hidden="true"><span>🛵</span></span><b>Message courier</b><small>${esc(courier || "")}</small><span class="go" aria-hidden="true">→</span></button>`;

  return { courierButton, STYLES, PANEL_STYLES, loadingHtml, rememberCollapsed, saveCollapsed, html, orderHtml, wireCopy, esc, TRACKER_COLUMNS };
})();
