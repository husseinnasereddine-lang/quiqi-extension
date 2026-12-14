// Quiqi core: finds the client and any inbound booking in a piece of text.
// Used by both the Freshdesk panel (content.js) and the popup (popup.js).

const QQ = (() => {
  const INTERNAL_DOMAINS = ["quiqup.com", "freshdesk.com", "freshworks.com", "freshdeskmail.com"];
  const STATUS_RANK = { Live: 0, Onboarding: 1, Churned: 2 };

  function findEmails(text) {
    const found = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
    return [...new Set(found.map((e) => e.trim().toLowerCase()))];
  }

  function isInternal(email) {
    const domain = email.split("@")[1] || "";
    return INTERNAL_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
  }

  // Returns [{client, via: "email" | "domain", matchedOn}], exact email matches first.
  function matchClients(text) {
    const emails = findEmails(text).filter((e) => !isInternal(e));
    const hits = new Map();
    for (const email of emails) {
      for (const i of QQ_DATA.emailIndex[email] || []) {
        if (!hits.has(i) || hits.get(i).via === "domain") {
          hits.set(i, { client: QQ_DATA.clients[i], via: "email", matchedOn: email });
        }
      }
    }
    for (const email of emails) {
      const domain = email.split("@")[1];
      for (const i of QQ_DATA.domainIndex[domain] || []) {
        if (!hits.has(i)) hits.set(i, { client: QQ_DATA.clients[i], via: "domain", matchedOn: "@" + domain });
      }
    }
    return [...hits.values()].sort(
      (a, b) =>
        (a.via === "email" ? 0 : 1) - (b.via === "email" ? 0 : 1) ||
        STATUS_RANK[a.client.s] - STATUS_RANK[b.client.s]
    );
  }

  // ---------- Inbound booking emails ----------
  // Example: "Inbound 001P4000012LWpfIAG-261116-002 at Emirates Logistics: 2026-11-19 09:00 UTC – 2026-11-19 10:00 UTC"
  const WAREHOUSE_NAMES = [
    [/emirates\s*logistics|\bEL\b|EL_DXB/i, "Emirates Logistics (EL)", "EL_DXB"],
    [/\bDIP1?\b|trilogi/i, "Quiqup DIP", "DIP1"],
    [/\bDWC\b|\bFSL1?\b|freight\s*systems/i, "Quiqup DWC (FSL)", "FSL1"],
    [/al\s*quoz|\bQZ1?\b/i, "Quiqup Al Quoz 1", "QZ1"],
    [/\bES1?\b|eshopify/i, "Quiqup ES", "ES1"],
  ];
  const DUBAI_OFFSET_HOURS = 4;
  const EXPECTED_DAYS_AFTER = 3;

  function field(text, label) {
    const re = new RegExp(label + "\\s*\\*?\\s*:\\s*\\*?\\s*([^\\n\\r]+)", "i");
    const m = text.match(re);
    return m ? m[1].replace(/\*/g, "").trim() : "";
  }

  function toDubai(dateStr, timeStr) {
    const d = new Date(dateStr + "T" + timeStr + ":00Z");
    if (isNaN(d)) return null;
    return new Date(d.getTime() + DUBAI_OFFSET_HOURS * 3600 * 1000); // read with getUTC* = Dubai wall clock
  }
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const hm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;

  function findClientBySalesforceId(sfId) {
    if (!sfId) return null;
    const id15 = sfId.slice(0, 15);
    return QQ_DATA.clients.find((c) => c.id === sfId || c.id.slice(0, 15) === id15) || null;
  }

  function parseInbound(text) {
    text = text.replace(/\*/g, "");
    if (!/ASN\s*ID|Upcoming inbound|Inbound Booked/i.test(text)) return null;

    const asn = (field(text, "ASN\\s*ID").match(/[A-Za-z0-9]{15,18}-\d{6}-\d{3}|[A-Za-z0-9-]{6,}/) || [""])[0];
    if (!asn) return null;

    const clientFromText =
      (text.match(/Upcoming inbound from\s+(.+?)\s*(=|\n|$)/i) || [])[1] ||
      (text.match(/Inbound Booked with\s+(.+?)\s+-\s+/i) || [])[1] || "";

    const flat = text.replace(/\s+/g, " ");
    // "Inbound <ASN> at Emirates Logistics: 2026-…". Only after an ASN, and a short name without ":",
    // so "inbound scheduled at your facility below: ASN ID: …" isn't taken as the warehouse.
    // Freshdesk's page often hides that first line: then use the subject's code, e.g. "[EL_DXB]".
    const whText = (flat.match(/Inbound\s+[A-Za-z0-9]{15,18}-\d{6}-\d{3}\s+at\s+([^:]{2,40}?)\s*:\s*\d{4}-\d{2}-\d{2}/i) || [])[1] || "";
    const whTag = (flat.match(/\[(EL_DXB|DIP1|FSL1|ES1|QZ1)\]/i) || [])[1] || "";
    const whHit = WAREHOUSE_NAMES.find(([re]) => re.test(whText)) || (whTag ? WAREHOUSE_NAMES.find(([re]) => re.test(whTag)) : null);

    // Scheduled window, given in UTC in the email; shown in Dubai time.
    const sched = field(text, "Scheduled\\s*Date\\s*(?:&|and)?\\s*Time");
    const sm = sched.match(/(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s*UTC(?:\s*[–-]\s*(?:(\d{4}-\d{2}-\d{2})\s+)?(\d{1,2}:\d{2})\s*UTC)?/i);
    let scheduledDate = "", scheduledTime = "", expectedDate = "", scheduledUtc = sched;
    if (sm) {
      const start = toDubai(sm[1], sm[2].padStart(5, "0"));
      const end = sm[4] ? toDubai(sm[3] || sm[1], sm[4].padStart(5, "0")) : null;
      if (start) {
        scheduledDate = ymd(start);
        scheduledTime = hm(start) + (end ? " – " + hm(end) : "");
        const exp = new Date(start.getTime() + EXPECTED_DAYS_AFTER * 86400 * 1000);
        expectedDate = ymd(exp);
      }
    }

    const sfId = (asn.match(/^([A-Za-z0-9]{15,18})-/) || [])[1] || "";
    const client = findClientBySalesforceId(sfId);

    const dmy = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
    return {
      asn,
      newClient: client ? (client.s === "Onboarding" ? "Yes" : "No") : "",
      bookedDateDmy: dmy(scheduledDate),
      expectedDateDmy: dmy(expectedDate),
      clientName: client ? client.n : clientFromText.trim(),
      clientNameInEmail: clientFromText.trim(),
      client,
      warehouse: whHit ? whHit[1] : whText || "",
      warehouseCode: whHit ? whHit[2] : "",
      warehouseInEmail: whText,
      inboundType: field(text, "Inbound\\s*Type"),
      scheduledDate,
      scheduledTime,
      scheduledUtc,
      expectedDate,
      skus: (field(text, "Expected\\s*SKUs").match(/[\d,]+/) || [""])[0].replace(/,/g, ""),
      units: (field(text, "Expected\\s*Quantity").match(/[\d,]+/) || [""])[0].replace(/,/g, ""),
      plate: field(text, "Plate\\s*Number"),
      courier: field(text, "Courier\\s*Name"),
      courierContact: field(text, "Courier\\s*Contact"),
    };
  }

  // Any ASN in the text (e.g. "Inbound Completed" emails, which have no client email).
  // An ASN starts with the client's Salesforce Account ID: 001P400000bpEDTIA2-261207-001.
  // Returns [{client, asn}], one per client.
  function findAsnClients(text) {
    const out = new Map();
    for (const m of text.matchAll(/\b(001[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?)-\d{6}-\d{3}\b/g)) {
      const c = findClientBySalesforceId(m[1]);
      if (c && !out.has(c.id)) out.set(c.id, { client: c, asn: m[0] });
    }
    return [...out.values()];
  }

  function salesforceUrl(id) {
    return "https://quiqup.lightning.force.com/lightning/r/Account/" + id + "/view";
  }

  // ---------- Gate pass (v0.17) ----------
  // FSL1 (Freight Systems) and EL_DXB (Emirates Logistics) issue a gate pass for the courier, so the
  // inbound email's Courier Details must be real: a plate number, the courier's name and a phone
  // number. Returns null for other warehouses, else { ok, fields: [{ key, label, value, ok, why }] }.
  const GATE_PASS_WAREHOUSES = /^(FSL1|EL_DXB)$/;
  const PLACEHOLDER = /^(test(ing)?|tbc|tbd|tba|n\/?a|na|none|nil|null|no|unknown|later|x+|-+|\.+|0+|1+|123\d*|abc|asdf\w*|qwerty|dummy|sample|courier|driver|name|plate|contact)$/i;
  // Keyboard mashing: 4+ letters with no vowel ("gdfsgdfg", "sfdtggdf", "fdgdf").
  const MASHED = (v) => { const l = v.replace(/[^a-z]/gi, ""); return l.length >= 4 && !/[aeiouy]/i.test(l); };

  const FAKE_DIGITS = (d) => /^(\d)\1+$/.test(d) || "0123456789".includes(d) || /0{6,}$/.test(d);

  function checkPlate(v) {
    if (!v) return "not given";
    if (PLACEHOLDER.test(v)) return "not a real plate number"; // letters like "Q … DXB" have no vowels, so no MASHED check here
    const digits = v.replace(/\D/g, "");
    // Letters only ("AD") is accepted for now (Hussein, 14 Dec, ticket 554808); keyboard mashing is not.
    if (!digits && MASHED(v)) return "not a real plate number";
    if (digits.length > 6) return "too many digits for a plate number";
    if (digits.length >= 4 && FAKE_DIGITS(digits)) return "looks like a placeholder";
    return "";
  }

  function checkName(v) {
    if (!v) return "not given";
    if (PLACEHOLDER.test(v) || MASHED(v)) return "not a real name";
    if ((v.match(/[a-z\u0600-\u06FF]/gi) || []).length < 2) return "not a real name";
    return "";
  }

  function checkPhone(v) {
    if (!v) return "not given";
    if (/[a-z]{2,}/i.test(v)) return "not a phone number";
    let d = v.replace(/\D/g, "");
    if (/^(00)?971/.test(d)) d = "0" + d.replace(/^(00)?971/, ""); // +971 50… → 050…
    if (/^5\d{8}$/.test(d)) d = "0" + d;                            // 50… → 050…
    if (d.length >= 5 && FAKE_DIGITS(d.replace(/^05/, ""))) return "looks like a placeholder";
    if (/^05\d{8}$/.test(d) || /^0[2-9]\d{7}$/.test(d)) return "";  // UAE mobile or landline
    if (/^\+/.test(v.trim()) && d.length >= 8 && d.length <= 15) return ""; // other country, with +
    return "not a valid phone number";
  }

  function gatePass(ib) {
    if (!ib || !GATE_PASS_WAREHOUSES.test(ib.warehouseCode || "")) return null;
    if (/quiqup\s*collection/i.test(ib.inboundType || "")) return null;
    const fields = [
      { key: "plate", label: "Plate number", value: ib.plate || "", why: checkPlate(ib.plate || "") },
      { key: "courier", label: "Courier name", value: ib.courier || "", why: checkName(ib.courier || "") },
      { key: "contact", label: "Courier contact", value: ib.courierContact || "", why: checkPhone(ib.courierContact || "") },
    ].map((f) => ({ ...f, ok: !f.why }));
    return { ok: fields.every((f) => f.ok), fields };
  }

  return { findEmails, matchClients, parseInbound, findAsnClients, salesforceUrl, gatePass };
})();
