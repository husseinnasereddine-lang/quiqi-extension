// Quiqi: packing list reader (v0.12).
// On a Freshdesk ticket, reads the packing list attached to the ticket or its replies (any
// spreadsheet except the ASN sheet and commercial invoice Quiqup sends), and finds the number of boxes
// (cartons) and pallets. It also picks up counts written in the email text, like "122 cartons".
// Template check: not done yet. Hussein will send the packing list template; until then Quiqi only
// reads the numbers. No email is sent to the client.
//
// How it reads the files: Freshdesk's own ticket API (/api/_/tickets/<id>, the one the agent page
// uses, with the agent's login) lists the attachments; Quiqi's background downloads each file
// (the attachment host blocks the page from reading it) and this file unpacks it here.
// Reads .xlsx and .csv. Old .xls files and PDFs are listed but not read yet.

const QQPacking = (() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAX_BYTES = 5 * 1024 * 1024;

  // The packing list template. null until Hussein sends it; then list the required headers here.
  const TEMPLATE = null; // e.g. { headers: ["SKU", "Description", "Quantity", "Carton No", "Pallet No"] }

  // ---------- Words that mean a box or a pallet ----------
  const BOX_WORD = /\b(cartons?|ctns?|boxes|box|cases?|packages?|pkgs?|parcels?|cbs)\b/i;
  const PALLET_WORD = /\b(pallets?|plts?|skids?)\b/i;
  // "Carton No", "Box #", "Pallet ID": an ID per row, to count. ("No. of cartons" is a count, to add up.)
  const ID_WORD = /(cartons?|ctns?|box(es)?|cases?|packages?|pkgs?|pallets?|plts?|skids?)\s*(no\b\.?|#|number|id\b|ref\b|seq)/i;
  const TOTAL_WORD = /\btotal\b|\bgrand\b|\bsum\b/i;
  const LABEL = /^\s*(\d[\d,]*\s*(x\s*)?)?(grand\s+)?(total\s*)?(no\.?|number|qty|quantity|#)?\s*(of\s*)?(cartons?|ctns?|boxes|box|cases?|packages?|pkgs?|parcels?|pallets?|plts?|skids?)\b[^a-z]{0,12}(count|qty|total)?\s*[:=?]?\s*\d*[\d,]*\s*$/i;
  // The units column: "Qty", "Quantity", "Quantity - Total SKU's", "Units". Not "Pack Qty" or "Qty per carton".
  // Also "Expected Qty", "Shipped Quantity", "Order Qty", "No. of units", "Packed Qty" (v0.14.5), "Qty Packed".
  const QTY_START = /^\s*((total|packed|expected|shipped|ship|ordered|order|received|delivered|actual|inbound|item|sku)[\s_-]*)?(no\.?[\s_-]*of[\s_-]*)?(qty|quantity|units?|pcs|pieces)\b/i;
  // "Pack Qty" / "Pack size" (units in one pack) is not the unit count; "Packed Qty" is.
  const NOT_QTY = /\bpack\b|per\b|carton|ctn|box|case|pallet|price|value|weight/i;
  const QTY_WORD = { test: (h) => QTY_START.test(h) && !NOT_QTY.test(h) };

  // ---------- Zip (xlsx is a zip of XML files) ----------
  async function unzip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("not a zip file");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commLen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commLen;
      files[name] = async () => {
        const lnl = dv.getUint16(local + 26, true), lel = dv.getUint16(local + 28, true);
        const start = local + 30 + lnl + lel;
        const raw = bytes.subarray(start, start + csize);
        if (method === 0) return dec.decode(raw);
        if (method !== 8) throw new Error("unsupported zip compression " + method);
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return await new Response(stream).text();
      };
    }
    return files;
  }

  const colIndex = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, "").toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

  // Returns [{name, rows: [[cell, ...], ...]}], cells as strings.
  async function readXlsx(bytes) {
    const files = await unzip(bytes);
    const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
    const shared = files["xl/sharedStrings.xml"] ? [...xml(await files["xl/sharedStrings.xml"]()).getElementsByTagName("si")].map((si) => [...si.getElementsByTagName("t")].map((t) => t.textContent).join("")) : [];
    // Sheet names and their files, in workbook order.
    const sheets = [];
    if (files["xl/workbook.xml"] && files["xl/_rels/workbook.xml.rels"]) {
      const rels = {};
      for (const r of xml(await files["xl/_rels/workbook.xml.rels"]()).getElementsByTagName("Relationship")) rels[r.getAttribute("Id")] = r.getAttribute("Target");
      for (const s of xml(await files["xl/workbook.xml"]()).getElementsByTagName("sheet")) {
        const rid = s.getAttribute("r:id") || s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
        let target = rels[rid] || "";
        target = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
        if (files[target]) sheets.push({ name: s.getAttribute("name"), file: target });
      }
    }
    if (!sheets.length) Object.keys(files).filter((f) => /^xl\/worksheets\/[^/]+\.xml$/.test(f)).sort().forEach((f, i) => sheets.push({ name: "Sheet" + (i + 1), file: f }));

    const out = [];
    for (const s of sheets) {
      const doc = xml(await files[s.file]());
      const rows = [];
      for (const r of doc.getElementsByTagName("row")) {
        const ri = Number(r.getAttribute("r")) - 1;
        const row = [];
        for (const c of r.getElementsByTagName("c")) {
          const ref = c.getAttribute("r");
          const t = c.getAttribute("t");
          const v = c.getElementsByTagName("v")[0];
          let val = "";
          if (t === "s") val = v ? shared[Number(v.textContent)] || "" : "";
          else if (t === "inlineStr") val = [...c.getElementsByTagName("t")].map((x) => x.textContent).join("");
          else val = v ? v.textContent : "";
          row[ref ? colIndex(ref) : row.length] = String(val).trim();
        }
        rows[ri >= 0 ? ri : rows.length] = row;
      }
      out.push({ name: s.name, rows: Array.from(rows, (r) => Array.from(r || [], (x) => x || "")) });
    }
    return out;
  }

  function readCsv(text) {
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === "," || ch === ";" || ch === "\t") { row.push(cell.trim()); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
    return [{ name: "CSV", rows }];
  }

  // ---------- Finding the counts in a sheet ----------
  const num = (s) => { const m = String(s || "").replace(/,/g, "").match(/^\s*-?\d+(\.\d+)?\s*$/); return m ? Number(m[0]) : null; };

  // "1-10", "1 to 10", "1~10": a range of carton numbers.
  function rangeSize(s) {
    const m = String(s || "").match(/^\s*(\d+)\s*(?:-|–|to|~)\s*(\d+)\s*$/i);
    return m && Number(m[2]) >= Number(m[1]) ? { from: Number(m[1]), to: Number(m[2]) } : null;
  }

  // Looks at one sheet for: a labelled total ("Total cartons: 122"), or a column of counts
  // ("No. of cartons") to add up, or a column of IDs ("Carton No") to count.
  // Returns { boxes, pallets, units, skuRows, notes: [] } with null where not found.
  function analyseSheet(rows) {
    const res = { boxes: null, pallets: null, units: null, skuRows: 0, boxHow: "", palletHow: "", unitsHow: "", header: [] };
    const found = { box: [], pallet: [] };

    // 1. Labelled totals: a cell with a box/pallet word and a number next to it (right, or below).
    rows.forEach((row, r) => row.forEach((cell, c) => {
      if (!cell || num(cell) !== null || cell.length > 40) return;
      const kind = PALLET_WORD.test(cell) ? "pallet" : BOX_WORD.test(cell) ? "box" : null;
      if (!kind) return;
      // Only short labels that are about boxes or pallets ("Total cartons", "No. of pallets:"),
      // not product names like "Gift Box Set".
      if (!LABEL.test(cell)) return;
      // Number written in the same cell: "122 Cartons", "Pallets: 3".
      const inCell = cell.match(/(\d[\d,]*)\s*(?:x\s*)?(cartons?|ctns?|boxes|box|cases?|packages?|pkgs?|pallets?|plts?|skids?)\b|(cartons?|ctns?|boxes|box|cases?|packages?|pkgs?|pallets?|plts?|skids?)\s*[:=]\s*(\d[\d,]*)/i);
      if (inCell) { found[kind].push({ n: Number((inCell[1] || inCell[4]).replace(/,/g, "")), how: `“${cell}”`, rank: TOTAL_WORD.test(cell) ? 0 : 1 }); return; }
      const right = row.slice(c + 1).find((x) => x !== "");
      if (right !== undefined && num(right) !== null && (TOTAL_WORD.test(cell) || /[:?]\s*$/.test(cell) || !rows[r + 1] || num((rows[r + 1] || [])[c]) === null)) {
        found[kind].push({ n: num(right), how: `“${cell}” ${right}`, rank: TOTAL_WORD.test(cell) ? 0 : 1 });
      }
    }));

    // 2. Header row: the row with the most text cells among the first 30 rows that names a column we know.
    let hr = -1, best = 0;
    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const row = rows[r] || [];
      const texts = row.filter((x) => x && num(x) === null).length;
      const known = row.some((x) => BOX_WORD.test(x) || PALLET_WORD.test(x) || QTY_WORD.test(String(x).trim()) || /^sku( code)?$/i.test(String(x).trim()));
      if (known && texts > best) { best = texts; hr = r; }
    }
    if (hr >= 0) {
      const header = rows[hr];
      res.header = header.filter(Boolean);
      // Data rows: below the header, until a "Total" row.
      const data = [];
      for (let r = hr + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        if (!row.some((x) => x)) continue;
        if (row.some((x) => x && TOTAL_WORD.test(x) && num(x) === null)) break;
        data.push(row);
      }
      const skuCol = header.findIndex((h) => /^(sku( code| id| no\.?)?|item code|item no\.?|article|product code|material)$/i.test(String(h).trim()));
      res.skuRows = skuCol >= 0 ? data.filter((r) => r[skuCol]).length : 0;
      header.forEach((h, c) => {
        if (!h) return;
        const kind = PALLET_WORD.test(h) ? "pallet" : BOX_WORD.test(h) ? "box" : null;
        const vals = data.map((r) => r[c]).filter((x) => x !== undefined && x !== "");
        if (!vals.length) {
          if (QTY_WORD.test(h.trim())) res.units = res.units ?? null;
          return;
        }
        if (!kind && QTY_WORD.test(h.trim())) {
          const nums = vals.map(num).filter((x) => x !== null);
          // The first quantity column wins.
          if (nums.length && res.units === null) { res.units = nums.reduce((a, b) => a + b, 0); res.unitsHow = `sum of “${h}”`; }
          return;
        }
        if (!kind) return;
        const ranges = vals.map(rangeSize);
        if (ID_WORD.test(h) || ranges.some(Boolean)) {
          // An ID per row: count distinct boxes/pallets (a range "1-10" counts as 10).
          const ids = new Set();
          vals.forEach((v, i) => { const rg = ranges[i]; if (rg) for (let k = rg.from; k <= rg.to && k - rg.from < 100000; k++) ids.add(String(k)); else ids.add(String(v).toLowerCase()); });
          // Ranked below a counted column ("Boxes: 50"): an ID can be a tracking number for the whole shipment (v0.14.6).
          found[kind].push({ n: ids.size, how: `distinct values in “${h}”`, rank: ranges.some(Boolean) ? 2 : 3 });
        } else {
          const nums = vals.map(num).filter((x) => x !== null);
          // Every line saying 1 can mean one carton per SKU, or a default nobody changed: say so.
          const allOnes = nums.length > 1 && nums.every((x) => x === 1);
          if (nums.length) found[kind].push({ n: nums.reduce((a, b) => a + b, 0), how: `sum of “${h}”` + (allOnes ? `, 1 per SKU line` : ""), rank: 2 });
        }
      });
      // No other quantity column: "Pack Qty" is the units (554837: Pack Qty 4800, Boxes 50) (v0.14.6).
      if (res.units === null) {
        const pc = header.findIndex((h) => /^\s*pack(ed)?[\s_-]*(qty|quantity)\s*$/i.test(String(h || "")));
        const nums = pc >= 0 ? data.map((r) => num(r[pc])).filter((x) => x !== null) : [];
        if (nums.length) { res.units = nums.reduce((a, b) => a + b, 0); res.unitsHow = `sum of “${header[pc]}”`; }
      }
      // A "Total" row with a number under the quantity column.
      if (res.units === null) {
        const qc = header.findIndex((h) => QTY_WORD.test(String(h || "").trim()));
        const tr = rows.slice(hr + 1).find((r) => (r || []).some((x) => x && TOTAL_WORD.test(x)));
        if (qc >= 0 && tr && num(tr[qc]) !== null) { res.units = num(tr[qc]); res.unitsHow = "Total row"; }
      }
    }

    const pick = (list) => list.sort((a, b) => a.rank - b.rank)[0] || null;
    const b = pick(found.box), p = pick(found.pallet);
    if (b) { res.boxes = b.n; res.boxHow = b.how; }
    if (p) { res.pallets = p.n; res.palletHow = p.how; }
    return res;
  }

  // Counts written in the email text: "Quantity: 122 cartons", "3 pallets", "No. of pallets: 2".
  function countsInText(text) {
    const out = { boxes: [], pallets: [] };
    const t = String(text || "").replace(/\s+/g, " ");
    const add = (kind, n, snippet) => { if (n > 0 && n < 100000 && !out[kind].some((x) => x.n === n)) out[kind].push({ n, snippet: snippet.trim() }); };
    for (const m of t.matchAll(/(\d[\d,]*)\s*(?:x\s*)?(cartons?|ctns?|boxes|cases|pallets?|plts?|skids?)\b/gi)) {
      add(PALLET_WORD.test(m[2]) ? "pallets" : "boxes", Number(m[1].replace(/,/g, "")), m[0]);
    }
    for (const m of t.matchAll(/(?:no\.?|number|total|#)\s*(?:of\s*)?(cartons?|ctns?|boxes|cases|pallets?|plts?)\s*[:\-]?\s*(\d[\d,]*)/gi)) {
      add(PALLET_WORD.test(m[1]) ? "pallets" : "boxes", Number(m[2].replace(/,/g, "")), m[0]);
    }
    return out;
  }

  // What kind of file this is, from its name.
  function role(name) {
    if (/^ASN_/i.test(name)) return "ASN (sent by Quiqup)";
    if (/^Commercial_Invoice_/i.test(name)) return "Commercial invoice (sent by Quiqup)";
    if (/pack|\bPL\b|p\.l\.|packing/i.test(name)) return "Packing list";
    // Invoices are not packing lists: hidden (v0.14.4).
    if (/invoice|commercial|proforma|\bbill\b|receipt/i.test(name)) return "Invoice";
    // Any other spreadsheet is read as the client's packing list, so one with an unusual name isn't missed.
    return "Packing list";
  }

  // ---------- Fetching the ticket's attachments ----------
  async function listAttachments(ticketId) {
    const get = async (u) => { const r = await fetch(u, { credentials: "same-origin", headers: { Accept: "application/json" } }); if (!r.ok) throw new Error("Freshdesk said " + r.status); return r.json(); };
    const t = await get(`/api/_/tickets/${ticketId}`);
    const out = ((t.ticket || t).attachments || []).map((a) => ({ ...a, from: "ticket" }));
    try {
      const c = await get(`/api/_/tickets/${ticketId}/conversations?per_page=100`);
      for (const conv of c.conversations || c || []) for (const a of conv.attachments || []) out.push({ ...a, from: conv.created_at || "reply" });
    } catch (e) { /* replies not readable: keep the ticket's own files */ }
    return out;
  }

  async function download(url) {
    const r = await chrome.runtime.sendMessage({ type: "qq-fetch-attachment", url });
    if (!r || !r.ok) throw new Error((r && r.error) || "download failed");
    const bin = atob(r.b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function readFile(a) {
    const name = a.name || "";
    const base = { name, role: role(name), size: a.size };
    // Only the client's packing list counts: Quiqup's own ASN sheet and commercial invoice are skipped.
    if (/sent by Quiqup/.test(base.role) || base.role === "Invoice") return null;
    if (/\.(xlsx|xlsm|csv)$/i.test(name)) {
      if (a.size > MAX_BYTES) return { ...base, error: "too big to read (over 5 MB)" };
      try {
        const bytes = await download(a.attachment_url);
        const sheets = /\.csv$/i.test(name) ? readCsv(new TextDecoder().decode(bytes)) : await readXlsx(bytes);
        const parts = sheets.map((s) => ({ sheet: s.name, ...analyseSheet(s.rows) }));
        return { ...base, sheets: parts };
      } catch (e) {
        const m = e.message || String(e);
        // Quiqi was reloaded in chrome://extensions while this tab stayed open: the old copy on
        // the page can't reach the new background any more. Reloading the tab fixes it.
        if (/context invalidated|receiving end does not exist/i.test(m)) return { ...base, error: "Quiqi was updated. Reload this page (F5) to read it." };
        return { ...base, error: "couldn't read it (" + m + ")" };
      }
    }
    if (/\.pdf$/i.test(name)) return { ...base, error: "PDF: Quiqi can't read PDFs yet (many are scans or screenshots). Open it to check the cartons and pallets." };
    if (/\.xls$/i.test(name)) return { ...base, error: "old Excel (.xls) file: Quiqi can't read it yet. Open it to check." };
    return null; // images, calendar invites, etc.
  }

  // ---------- State per ticket ----------
  const cache = new Map(); // ticketId -> { status: "loading"|"done"|"error", files, error }

  function load(ticketId, onDone) {
    if (cache.has(ticketId)) return cache.get(ticketId);
    const st = { status: "loading", files: [] };
    cache.set(ticketId, st);
    (async () => {
      try {
        const atts = await listAttachments(ticketId);
        st.files = (await Promise.all(atts.map(readFile))).filter(Boolean);
        st.status = "done";
      } catch (e) {
        st.status = "error"; st.error = e.message || String(e);
      }
      onDone();
    })();
    return st;
  }

  // ---------- Card ----------
  const fmt = (n) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("en-US"));

  function card(ticketId, text, onUpdate) {
    const st = load(ticketId, onUpdate);
    const fromText = countsInText(text);
    // Only show the card when there's something to say about boxes, pallets or packing lists.
    const relevant = /packing\s*list|carton|pallet|\bASN\b|inbound|gate\s*pass/i.test(text);
    if (!relevant && !(st.files || []).length) return "";

    // Gate pass (v0.17): FSL1 and EL need real courier details in the booking.
    const ib = typeof QQ !== "undefined" ? QQ.parseInbound(text) : null;
    const gp = ib && QQ.gatePass ? QQ.gatePass(ib) : null;
    const badGate = gp && !gp.ok ? gp.fields.filter((f) => !f.ok) : null;
    const canDraft = ib && typeof QQDraft !== "undefined";
    const noFiles = st.status === "done" && !st.files.length;
    const needs = { packing: noFiles, gate: badGate };

    let filesHtml;
    if (st.status === "loading") filesHtml = '<div class="empty">Reading the attached files…</div>';
    else if (st.status === "error") filesHtml = `<div class="warn">Couldn't list the attachments: ${esc(st.error)}</div>`;
    else if (!st.files.length) {
      // Inbound booked without a packing list: Quiqi drafts the request to the client by itself and
      // shows what it did as a note (never sent by Quiqi).
      filesHtml = '<div class="empty">No packing list attached to this ticket.</div>';
      if (canDraft) filesHtml = QQDraft.button(ib, ib.client, needs);
    }
    else filesHtml = st.files.map(fileHtml).join("");

    // Drafts the reply by itself when the ticket opens (draft-email.js decides if it's safe): for a
    // missing packing list, bad gate pass details, or both, in one email.
    if (canDraft && st.status === "done" && (noFiles || badGate)) QQDraft.maybeAuto(ticketId, ib, ib.client, text, needs);

    let gateHtml = "";
    if (gp) {
      const rows = gp.fields.map((f) => `<div class="row"><span class="lbl">${esc(f.label)}</span><span class="val">${f.value ? esc(f.value) : '<span class="warn">Not given</span>'}${f.ok ? " ✓" : f.value ? ` <span class="warn">✗ ${esc(f.why)}</span>` : ""}</span></div>`).join("");
      // The draft note sits here when the packing list is fine but the gate pass isn't.
      const note = badGate && canDraft && st.status === "done" && !noFiles ? QQDraft.button(ib, ib.client, needs) : "";
      gateHtml = `<h3>Gate pass · ${esc(ib.warehouseCode)}</h3><div class="card">${rows}${gp.ok ? '<div class="note ok">✓ Courier details look valid for the gate pass.</div>' : note}</div>`;
    }

    const textHtml = fromText.boxes.length || fromText.pallets.length
      ? `<div class="row"><span class="lbl">In the emails</span><span class="val">${[
          ...fromText.boxes.map((x) => `Cartons: <b>${fmt(x.n)}</b> <span class="muted-inline">(“${esc(x.snippet)}”)</span>`),
          ...fromText.pallets.map((x) => `Pallets: <b>${fmt(x.n)}</b> <span class="muted-inline">(“${esc(x.snippet)}”)</span>`),
        ].join("<br>")}</span></div>`
      : "";

    return `${gateHtml}<h3>Packing list</h3><div class="card">${filesHtml}${textHtml}</div>`;
  }

  function fileHtml(f) {
    if (f.error) return `<div class="row"><span class="lbl">${esc(f.role)}</span><span class="val">${esc(f.name)}<br><span class="warn">${esc(f.error)}</span></span></div>`;
    const lines = f.sheets.filter((s) => s.boxes !== null || s.pallets !== null || s.units !== null || s.skuRows || f.sheets.length === 1).map((s) => {
      const name = f.sheets.length > 1 ? `<span class="muted-inline">Sheet ${esc(s.sheet)}:</span> ` : "";
      // Cartons and pallets: one "Not provided" line when neither is in the sheet (v0.14.4).
      const counts = s.boxes === null && s.pallets === null
        ? 'Cartons and pallets: <span class="warn">Not provided</span>'
        : ["Cartons: " + (s.boxes !== null ? `<b>${fmt(s.boxes)}</b> <span class="muted-inline">(${esc(s.boxHow)})</span>` : '<span class="warn">Not provided</span>'),
           "Pallets: " + (s.pallets !== null ? `<b>${fmt(s.pallets)}</b> <span class="muted-inline">(${esc(s.palletHow)})</span>` : '<span class="warn">Not provided</span>')].join("<br>");
      // SKUs and units, always shown.
      const skus = "SKUs: " + (s.skuRows ? `<b>${fmt(s.skuRows)}</b>` : '<span class="warn">Not found</span>');
      const units = "Units: " + (s.units !== null ? `<b>${fmt(s.units)}</b>` : '<span class="warn">Not found</span>');
      return `${name}${counts}<br>${skus} · ${units}`;
    });
    return `<div class="row"><span class="lbl">${esc(f.role)}</span><span class="val">${esc(f.name)}<br>${lines.join("<br>") || '<span class="warn">Nothing readable</span>'}</span></div>`;
  }

  return { card, analyseSheet, countsInText, readXlsx, readCsv, role };
})();
