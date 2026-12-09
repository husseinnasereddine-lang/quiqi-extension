// Quiqi core: finds the client and the order IDs in a piece of text.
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

  // Order IDs: Quiqup order = 8 digits (27919848), partner order = usually 7 digits (9717253).
  const QUIQUP_WORDS = /(quiqup|qq|tracking|order\s*(id|no\.?|number|#)?)\s*[:#.-]?\s*$/i;
  const PARTNER_WORDS = /(partner|reference|ref|shopify|store|client|customer|merchant)\s*(order)?\s*(id|no\.?|number|#)?\s*[:#.-]?\s*$/i;
  const SKIP_WORDS = /(aed|dhs|usd|sar|invoice|inv|tel|phone|mobile|mob|whatsapp|call|contact|trn|vat|iban|account|acc|po box|p\.o\.|plate|truck)\s*(no|number|#)?\s*[:.#-]?\s*$/i;

  function findOrderIds(text) {
    // Blank out phone numbers so their digits are not read as orders.
    const clean = text
      .replace(/\*/g, " ")
      .replace(/\+?\s?971[\s-]?\(?0?\)?\d[\d\s-]{6,12}/g, (m) => " ".repeat(m.length))
      .replace(/\b0?5\d[\s-]?\d{3}[\s-]?\d{4}\b/g, (m) => " ".repeat(m.length));

    const results = new Map();
    const re = /(?<![A-Za-z0-9]|\d[.,]|[\/:_-])#?(\d{7,8})(?![A-Za-z0-9]|[.,]\d|[\/:%_-])/g;
    let m;
    while ((m = re.exec(clean))) {
      const id = m[1];
      const before = clean.slice(Math.max(0, m.index - 40), m.index);
      if (SKIP_WORDS.test(before)) continue;

      let type = id.length === 8 ? "quiqup" : "partner";
      let sure = false;
      if (m[0].startsWith("#") || PARTNER_WORDS.test(before)) { type = "partner"; sure = true; }
      else if (QUIQUP_WORDS.test(before)) { sure = true; }

      const prev = results.get(id);
      if (!prev || (!prev.sure && sure)) results.set(id, { id, type, sure });
    }
    return [...results.values()].sort((a, b) => (a.type === b.type ? 0 : a.type === "quiqup" ? -1 : 1));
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
    const whText = (flat.match(/Inbound\s+\S+\s+at\s+(.+?)\s*:\s*\d{4}-\d{2}-\d{2}/i) || [])[1] || "";
    const whHit = WAREHOUSE_NAMES.find(([re]) => re.test(whText));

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

  function salesforceUrl(id) {
    return "https://quiqup.lightning.force.com/lightning/r/Account/" + id + "/view";
  }

  return { findEmails, matchClients, findOrderIds, parseInbound, salesforceUrl };
})();
