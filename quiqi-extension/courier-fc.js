// "Message courier", the Freshchat side (v0.19). background.js runs this inside Freshchat's
// New conversation page. It picks the courier by phone, the RIDER number, the conversation properties
// and the template, and fills the template's blanks. It NEVER clicks Send: the agent does.
// After the agent sends, it checks the conversation is Resolved with the right properties, and if
// Freshchat didn't keep them it sets them and clicks Update.

window.__quiqiCourier = async (job) => {
  const RIDER = "97148714199";
  const PROPS = [["status", "Resolved"], ["cf_user", "Rider"], ["cf_type", "Need Help"], ["group", "Customer Support"], ["priority", "Medium"]];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

  // [test] // Test mode only: clicks Send, after checking the form is for the tester's number and has no blanks left.
  // [test] function autoSend(phone) {
    // [test] const sends = [...document.querySelectorAll("button")].filter((b) => /^send$/i.test(txt(b)) && seen(b) && !b.disabled);
    // [test] if (sends.length !== 1) stop("Couldn't tell which Send button to use. Check the message and click Send.");
    // [test] let form = sends[0];
    // [test] while (form && !/select message template/i.test(txt(form))) form = form.parentElement;
    // [test] const to = form && [...form.querySelectorAll(".ember-basic-dropdown-trigger")].some((e) => digits(txt(e)) === phone);
    // [test] if (!to) stop("The message isn't addressed to the test number, so it wasn't sent.");
    // [test] if (/add placeholder/i.test(txt(form))) stop("The message still has blanks, so it wasn't sent.");
    // [test] sends[0].click();
  // [test] }

  // After the agent clicks Send: wait for the conversation, then make sure it's Resolved.
  function watchSend(phone) {
    const MANUAL = "Set Status, User, Type and Group by hand.";
    const isSend = (e) => e.composedPath().some((b) => b.tagName === "BUTTON" && /^(update (&|and) )?send$/i.test(txt(b)));
    const onClick = (e) => {
      if (!/conversation-new/.test(location.pathname)) { window.removeEventListener("click", onClick, true); return; } // left without sending
      if (!e.isTrusted || !isSend(e)) return;
      window.removeEventListener("click", onClick, true);
      finish().catch((err) => say("Couldn't mark the conversation Resolved (" + err.message + "). " + MANUAL, "bad"));
    };
    // [test] if (job.autoSend) {
      // [test] cover("Sending to your test number…");
      // [test] autoSend(phone);
      // [test] finish().catch((err) => say("Couldn't mark the conversation Resolved (" + err.message + "). " + MANUAL, "bad")).finally(() => cover(""));
      // [test] return;
    // [test] }
    window.addEventListener("click", onClick, true);

    async function finish() {
      say("Sent. Marking the conversation Resolved…");
      // Only touch a conversation that shows this courier's number in Contact info.
      const onIt = () => /\/conversation\/\d+/.test(location.pathname) && leaves(/^\+?[\d\s-]{8,}$/).some((e) => digits(txt(e)) === phone);
      const path = (await waitFor(() => onIt() && field("priority") && options(field("status")).length, 45000)) && location.pathname;
      if (!path) { say("Couldn't see the new conversation after sending. Open it and check it's Resolved.", "bad"); return; }
      await sleep(1500); // let Freshchat finish loading the properties
      if (propertiesRight()) { say("Sent and Resolved.", "ok"); return; }
      cover("Sent! Marking it Resolved…");
      let failed;
      try { failed = await setProperties(); } finally { cover(""); }
      if (failed.length) { say("Couldn't set " + failed.join(", ") + ". " + MANUAL, "bad"); return; }
      const update = await waitFor(() => { const b = document.querySelector("fw-button[data-conversation-property-form]"); return b && !b.disabled && b; }, 5000);
      if (!update || location.pathname !== path) { say("Couldn't find Freshchat's Update button. " + MANUAL, "bad"); return; }
      const inner = update.shadowRoot && update.shadowRoot.querySelector("button");
      (inner || update).click();
      // Freshchat can move to another view once a conversation is resolved, so only report an error it shows.
      await sleep(3000);
      if (location.pathname === path && !propertiesRight()) { say("Freshchat didn't keep the properties. " + MANUAL, "bad"); return; }
      say("Sent and marked Resolved.", "ok");
    }
  }

  try {
    const { failed, phone } = await fill();
    watchSend(phone);
    // [test] if (job.autoSend) return { ok: true };
    cover("");
    if (failed.length) say("Message ready: check it and click Send. Couldn't set " + failed.join(", ") + " yet.");
    else say("Message ready: check it and click Send. Quiqi then marks it Resolved.");
    return { ok: true };
  } catch (e) {
    cover("");
    say(e.message || String(e), "bad");
    return { ok: false, error: e.message || String(e) };
  }
};
