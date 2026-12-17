// "Message courier", the Freshchat side (v0.19). background.js runs this inside Freshchat's
// New conversation page. It picks the courier by phone, the RIDER number, the conversation properties
// and the template, and fills the template's blanks. Then it clicks Send: the agent has already clicked Send in Quiqi's popup.
// The properties, Resolved included, go out with the message. Quiqi then watches for Freshchat's answer.
// Lines marked [manual] are the way before v0.23: the agent pressed Send in Freshchat. Kept in case it's needed again.

window.__quiqiCourier = async (job) => {
  const RIDER = "97148714199";
  const PROPS = [["status", "Resolved"], ["cf_user", "Rider"], ["cf_type", "Need Help"], ["group", "Customer Support"], ["priority", "Medium"]];

  const sleep = (ms) => new Promise((r) => (window.__quiqiTimer || setTimeout)(r, ms)); // courier-awake.js
  const waitFor = async (fn, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const v = fn(); if (v) return v; } return null; };
  const txt = (e) => (e.textContent || "").replace(/\s+/g, " ").trim();
  const digits = (s) => String(s || "").replace(/\D/g, "");
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const press = (e) => { for (const t of ["mousedown", "mouseup", "click"]) e.dispatchEvent(new MouseEvent(t, { bubbles: true, composed: true, cancelable: true, view: window })); };
  const setVal = (i, v) => {
    i.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, v);
    i.dispatchEvent(new Event("input", { bubbles: true }));
    i.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    i.dispatchEvent(new Event("change", { bubbles: true }));
  };
  // Visible elements with no children whose whole text matches.
  const leaves = (re) => [...document.querySelectorAll("*")].filter((e) => !e.children.length && re.test(txt(e)) && seen(e));
  // Freshworks' form fields are sealed components (shadow DOM): search inside them too.
  const deep = (sel, root) => {
    const out = [];
    const go = (r) => { out.push(...r.querySelectorAll(sel)); for (const e of r.querySelectorAll("*")) if (e.shadowRoot) go(e.shadowRoot); };
    if (root) go(root);
    return out;
  };
  // What the order page shows (background.js reads it): waiting, sending, sent, stopped (not sent) or unsure.
  const state = (s) => { window.__quiqiState = s; };
  state(null);
  const stop = (m) => { throw new Error(m); };

  const cover = (t) => { if (window.__quiqiCover) window.__quiqiCover(t); };

  // A small message at the top of Freshchat, so the agent knows what's happening.
  function say(text, kind) {
    let t = document.getElementById("quiqi-courier-note");
    if (!t) {
      t = document.createElement("div");
      t.id = "quiqi-courier-note";
      document.documentElement.appendChild(t);
    }
    const c = { ok: ["#e9f8ef", "#a9e0bf", "#1d6b3a"], bad: ["#fdecec", "#f3b8b8", "#a01f17"] }[kind] || ["#f6f3ff", "#d9cffc", "#5b2bb5"];
    t.style.cssText = `position:fixed;top:10px;left:28%;transform:translateX(-50%);z-index:2147483646;max-width:460px;padding:9px 16px;border-radius:14px;background:${c[0]};border:1px solid ${c[1]};color:${c[2]};font:600 13px/1.4 "Segoe UI",system-ui,sans-serif;box-shadow:0 8px 22px rgba(43,35,64,.18);pointer-events:none;`;
    t.textContent = "•ᴗ• " + text;
    clearTimeout(say.timer);
    if (kind === "ok") say.timer = setTimeout(() => t.remove(), 8000);
  }

  const fields = () => deep("fw-select", document.querySelector("#data-conversation-properties"));
  const field = (n) => fields().find((s) => s.name === n);
  const options = (s) => deep("fw-select-option", s.shadowRoot);
  const optionFor = (s, text) => options(s).find((o) => (o.text || "").trim().toLowerCase() === text.toLowerCase());
  const pickOption = async (name, opt) => {
    press(opt.shadowRoot.querySelector(".select-option") || opt.shadowRoot.querySelector("div"));
    return waitFor(() => { const s = field(name); return s && String(s.value) === String(opt.value); }, 3000);
  };

  // Sets the conversation properties. Returns the names that couldn't be set.
  async function setProperties() {
    const failed = [];
    let groupChanged = false;
    const agentBefore = String((field("agent") || {}).value || "");
    for (const [name, want] of PROPS) {
      const s = field(name);
      const opt = s && (await waitFor(() => optionFor(field(name), want), 4000));
      if (!opt) { failed.push(want); continue; }
      if (String(s.value) === String(opt.value)) continue;
      if (!(await pickOption(name, opt))) failed.push(want);
      else if (name === "group") groupChanged = true;
      await sleep(30);
    }
    // Choosing the group empties Agent a moment later: put the agent back.
    if (groupChanged && agentBefore && agentBefore !== "0") await waitFor(() => String((field("agent") || {}).value || "") !== agentBefore, 1500);
    const a = field("agent");
    if (a && agentBefore && agentBefore !== "0" && String(a.value) !== agentBefore) {
      const opt = await waitFor(() => options(field("agent")).find((o) => String(o.value) === agentBefore), 4000);
      if (!opt || !(await pickOption("agent", opt))) failed.push("Agent");
    }
    return failed;
  }
  const propertiesRight = () => PROPS.every(([n, want]) => { const s = field(n); const o = s && optionFor(s, want); return o && String(s.value) === String(o.value); });

  async function fill() {
    // 1. The courier, by phone.
    const search = await waitFor(() => document.querySelector("input.contact-search-field"), 30000);
    if (!search) stop("Freshchat's New conversation page didn't open. Are you signed in to Freshchat?");
    const phone = digits(job.phone);
    const contact = () => leaves(/^\+?[\d\s-]{8,}$/).find((e) => digits(txt(e)) === phone);
    // While Freshchat is still loading it can ignore or delay a search: search again a few times.
    let hit = null;
    for (const ms of [2500, 4000, 7000, 7000, 10000]) {
      const box = document.querySelector("input.contact-search-field") || search;
      press(box); if (box.value) setVal(box, ""); setVal(box, phone);
      hit = await waitFor(contact, ms);
      if (hit) break;
    }
    if (!hit) stop("Freshchat has no contact with the courier's number " + job.phone + ".");
    press(hit);

    // 2. From: WhatsApp, the RIDER number (the list's order changes, so match the number), Send Template.
    const riderRow = () => [...document.querySelectorAll("[role=button]")].find((e) => e.querySelector("[data-test-send-template]") && digits(txt(e)).includes(RIDER));
    if (!riderRow()) {
      // Freshchat sometimes opens this list by itself, and sometimes closes it again: try a few times.
      let wa = await waitFor(() => leaves(/^whatsapp$/i)[0], 300);
      for (let i = 0; i < 10 && !wa; i++) {
        const from = document.querySelector("[data-test-compose-from]");
        if (from) from.click();
        wa = await waitFor(() => leaves(/^whatsapp$/i)[0], 700);
      }
      if (!wa) stop("Couldn't find WhatsApp in Freshchat's From list.");
      press(wa);
    }
    const row = await waitFor(riderRow, 6000);
    if (!row) stop("Couldn't find the RIDER number in Freshchat's From list.");
    press(row.querySelector("[data-test-send-template]")); // only opens the template form

    // 3. The template.
    const trigger = () => {
      let p = leaves(/^select message template$/i).find((e) => e.tagName !== "BUTTON" && !e.closest("button"));
      while (p && !p.querySelector(".ember-basic-dropdown-trigger")) p = p.parentElement;
      return p && p.querySelector(".ember-basic-dropdown-trigger");
    };
    if (!(await waitFor(() => trigger() && txt(trigger()), 12000))) stop("Freshchat's template list didn't open.");
    if (txt(trigger()) !== job.template) {
      press(trigger());
      const opt = await waitFor(() => [...document.querySelectorAll(".ember-power-select-option, [role=option]")].find((o) => txt(o) === job.template), 6000);
      if (!opt) stop("The template " + job.template + " isn't on the RIDER number any more.");
      press(opt);
      if (!(await waitFor(() => trigger() && txt(trigger()) === job.template, 6000))) stop("Couldn't choose the template " + job.template + ".");
    }

    // 4. The blanks. They must match what Quiqi expects, or the values could land in the wrong place.
    const blanks = () => leaves(/^Add placeholder$/);
    const want = job.values.length;
    if (!(await waitFor(() => blanks().length === want, 5000))) stop("The template " + job.template + " has changed (" + blanks().length + " blanks, expected " + want + "). Fill it in by hand.");
    const saveBtn = () => [...document.querySelectorAll("button")].find((b) => txt(b) === "Save" && seen(b));
    for (let n = 0; n < want; n++) {
      press(blanks()[0]);
      const save = await waitFor(saveBtn, 5000);
      let box = save, ins = [];
      while (box && !ins.length) { box = box.parentElement; ins = box ? [...box.querySelectorAll("input")].filter((i) => i.type === "text" && seen(i)) : []; }
      if (!ins.length) stop("Couldn't open blank " + (n + 1) + " of the template. Fill it in by hand.");
      setVal(ins[ins.length - 1], job.values[n]); // the last box is "Enter Default Value"
      await sleep(50);
      press(save);
      if (!(await waitFor(() => !saveBtn() && blanks().length === want - n - 1, 5000))) stop("Freshchat didn't accept blank " + (n + 1) + " of the template. Check it by hand.");
    }

    // 5. The properties, last: setting them earlier closes the From list. Set before the agent sends,
    // so Freshchat sends them along with the message.
    await waitFor(() => field("priority") && options(field("status")).length, 10000);
    const failed = await setProperties();
    return { failed, phone };
  }

  // Clicks Send, after checking the form is for this courier's number and has no blanks left.
  function clickSend(phone) {
    const sends = [...document.querySelectorAll("button")].filter((b) => /^send$/i.test(txt(b)) && seen(b) && !b.disabled);
    if (sends.length !== 1) stop("Couldn't find Freshchat's Send button, so the message wasn't sent.");
    let form = sends[0];
    while (form && !/select message template/i.test(txt(form))) form = form.parentElement;
    const to = form && [...form.querySelectorAll(".ember-basic-dropdown-trigger")].some((e) => digits(txt(e)) === phone);
    if (!to) stop("The message isn't addressed to the courier's number, so it wasn't sent.");
    if (/add placeholder/i.test(txt(form))) stop("The message still has blanks, so it wasn't sent.");
    sends[0].click();
  }

  // The last check, on exactly what is about to leave the browser. Freshchat has once sent
  // "[Add placeholder]" although the form looked complete. Returns what's wrong, or "".
  function wrongIn(body, phone) {
    const plain = (s) => { const t = document.createElement("textarea"); t.innerHTML = String(s); return t.value.replace(/\s+/g, " ").trim(); };
    const texts = [];
    const walk = (o) => { if (typeof o === "string") texts.push(plain(o)); else if (o && typeof o === "object") Object.values(o).forEach(walk); };
    try { walk(JSON.parse(body)); } catch (e) { return "Quiqi couldn't check the message"; }
    if (!body.includes(phone)) return "The message wasn't addressed to the courier";
    if (texts.some((t) => /add placeholder/i.test(t))) return "Freshchat left a blank in the message";
    if (job.values.some((v) => !texts.includes(plain(v)))) return "Freshchat changed the details in the message";
    return "";
  }

  // Sending makes Freshchat ask its server to create the conversation, with the message and the
  // properties (Resolved included) in that one request. The page itself doesn't move on afterwards,
  // so watch the request: once the server accepts it, the message is sent.
  function sendAndWatch(phone) {
    const MANUAL = "Set Status, User, Type and Group by hand.";
    const resolvedId = String((optionFor(field("status"), "Resolved") || {}).value);
    let seenIt = false;
    // Returns false to stop the message before it leaves the browser.
    window.__quiqiOnCreate = (body, answer) => {
      if (seenIt) return true;
      seenIt = true;
      const wrong = wrongIn(body, phone);
      if (wrong) {
        cover("");
        say(wrong + ", so it wasn't sent.", "bad");
        state({ step: "stopped", error: wrong + ", so it wasn't sent. Click Send to try again." });
        return false;
      }
      state({ step: "sending" });
      finish(body, answer).catch(() => ({ step: "unsure" })).then((s) => { cover(""); state(s); });
      return true;
    };
    if (!window.__quiqiHooked) {
      window.__quiqiHooked = true;
      const { open, send } = XMLHttpRequest.prototype;
      XMLHttpRequest.prototype.open = function (method, url) { this.__quiqiUrl = String(url); return open.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function (body) {
        if (/\/conversation\/create\b/.test(this.__quiqiUrl) && window.__quiqiOnCreate) {
          const answer = new Promise((r) => this.addEventListener("loadend", () => r(this.status)));
          if (!window.__quiqiOnCreate(String(body), answer)) return undefined;
        }
        return send.apply(this, arguments);
      };
    }
    // [manual] state({ step: "waiting" }); // instead of the next 4 lines
    state({ step: "sending" });
    cover("Sending…");
    clickSend(phone);
    sleep(15000).then(() => { if (!seenIt) { cover(""); say("Couldn't see the message being sent. Check it here.", "bad"); state({ step: "unsure" }); } });

    async function finish(body, answer) {
      const status = await Promise.race([answer, sleep(45000)]);
      if (!(status >= 200 && status < 300)) { say("Freshchat didn't confirm the message was sent. Check before sending it again.", "bad"); return { step: "unsure" }; }
      // Quiqi closes this tab next: don't let Freshchat ask about leaving the page.
      window.onbeforeunload = null;
      window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true);
      let sentAs = "";
      try { sentAs = String(JSON.parse(body).properties.status); } catch (e) { /* checked below */ }
      if (sentAs === resolvedId) { say("Sent and Resolved.", "ok"); return { step: "sent", resolved: true }; }

      // It went out without Resolved: if Freshchat opens the conversation, set the properties and click Update.
      say("Sent. Marking the conversation Resolved…");
      const half = { step: "sent", resolved: false };
      const onIt = () => /\/conversation\/\d+/.test(location.pathname) && leaves(/^\+?[\d\s-]{8,}$/).some((e) => digits(txt(e)) === phone);
      const path = (await waitFor(() => onIt() && field("priority") && options(field("status")).length, 10000)) && location.pathname;
      if (!path) { say("Sent, but not marked Resolved. Open the conversation and resolve it.", "bad"); return half; }
      await sleep(1500); // let Freshchat finish loading the properties
      const failed = await setProperties();
      if (failed.length) { say("Couldn't set " + failed.join(", ") + ". " + MANUAL, "bad"); return half; }
      const update = await waitFor(() => { const b = document.querySelector("fw-button[data-conversation-property-form]"); return b && !b.disabled && b; }, 5000);
      if (!update || location.pathname !== path) { say("Couldn't find Freshchat's Update button. " + MANUAL, "bad"); return half; }
      ((update.shadowRoot && update.shadowRoot.querySelector("button")) || update).click();
      await sleep(3000);
      if (location.pathname === path && !propertiesRight()) { say("Freshchat didn't keep the properties. " + MANUAL, "bad"); return half; }
      say("Sent and marked Resolved.", "ok");
      return { step: "sent", resolved: true };
    }
  }

  try {
    let { failed, phone } = await fill();
    if (!propertiesRight()) {
      failed = await setProperties();
      if (!propertiesRight()) stop("Couldn't set " + (failed.join(", ") || "Resolved") + ", so the message wasn't sent. Try again.");
    }
    sendAndWatch(phone);
    // [manual] cover("");
    // [manual] if (failed.length) say("Message ready: check it and click Send. Couldn't set " + failed.join(", ") + " yet.");
    // [manual] else say("Message ready: check it and click Send. Quiqi then marks it Resolved.");
    return { ok: true };
  } catch (e) {
    cover("");
    say(e.message || String(e), "bad");
    return { ok: false, error: e.message || String(e) };
  }
};
