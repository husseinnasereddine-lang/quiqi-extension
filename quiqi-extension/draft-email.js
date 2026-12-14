// Quiqi: "Draft email to client" (v0.12).
// When an Inbound Booked ticket has no packing list, the packing list box offers a button that
// opens Reply on the same ticket (same thread) and fills it in:
//   CC: the client's Quiqdash login email and ops contact emails (from Salesforce). The CCs Freshdesk
//       adds by default (warehouse and Quiqup addresses) are removed.
//   To: can't be changed on a Freshdesk reply. On Inbound Booked tickets it stays ffsupport@quiqup.com.
//   Message: asks for the packing list, above the agent's own signature.
// It NEVER clicks Send: the agent reads it, edits if needed, and sends.
//
// background.js runs fillFreshdeskReply() inside the page (MAIN world), because the reply editor
// (Froala) and the CC picker (Ember power-select) are only reachable there.

const QQDraft = (() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // The last result of the button, per ticket. Opening the reply changes the page, which makes the
  // panel redraw; keeping the result here means the message survives the redraw.
  const statusByPage = {};
  const pageKey = () => location.pathname;
  const statusHtml = () => { const s = statusByPage[pageKey()]; return s ? `<div class="muted draft-msg${s.warn ? " warn" : ""}">${esc(s.text)}</div>` : ""; };

  // The client's emails for CC: Quiqdash login first, then ops contacts, no repeats.
  function clientEmails(client) {
    const seen = new Set(), out = [];
    [...((client && client.m) || []), ...((client && client.p) || [])].forEach((e) => {
      const k = String(e || "").trim().toLowerCase();
      if (k && !seen.has(k)) { seen.add(k); out.push(String(e).trim()); }
    });
    return out;
  }

  // What is missing: needs = { packing: true|false, gate: [bad gate pass fields] | null } (v0.17).
  const needGate = (needs) => !!(needs && needs.gate && needs.gate.length);
  function needsText(needs) {
    const p = !!(needs && needs.packing), g = needGate(needs);
    return p && g ? "📦🚚 No packing list, and the gate pass details are missing or not valid"
      : g ? "🚚 Gate pass details are missing or not valid"
      : "📦 No packing list attached";
  }
  function needsTitle(needs) {
    const p = !!(needs && needs.packing), g = needGate(needs);
    return p && g ? "No packing list or gate pass details 📦🚚" : g ? "Gate pass details missing 🚚" : "No packing list included 📦";
  }

  // The message to the client. ib = the inbound from core.js (parseInbound). Asks for the packing
  // list, the gate pass (courier) details, or both, in one email (v0.17).
  function requestEmail(ib, client, needs) {
    needs = needs || { packing: true };
    const p = !!needs.packing, g = needGate(needs);
    const name = ((client && client.n) || ib.clientNameInEmail || ib.clientName || "").replace(/\s*-\s*Fulfil+ment$/i, "");
    const when = [ib.scheduledDate ? ib.scheduledDate.split("-").reverse().join("/") : "", ib.scheduledTime ? ib.scheduledTime + " (Dubai time)" : ""].filter(Boolean).join(", ");
    const out = [
      `<p>Hi ${esc(name)} team,</p>`,
      `<p>Thank you for booking your inbound <b>${esc(ib.asn)}</b>${when ? `, scheduled for ${esc(when)}` : ""}${ib.warehouse ? ` at ${esc(ib.warehouse)}` : ""}.</p>`,
    ];
    if (p && g) out.push(`<p>Before the inbound, we need two things from you:</p>`);
    if (p) out.push(
      p && g ? `<p><b>1. Packing list</b></p>` : "",
      `<p>We did not receive a packing list with this booking. Please reply to this email with the packing list for this shipment, showing:</p>`,
      `<ul><li>each SKU and its quantity</li><li>the number of cartons</li><li>the number of pallets (if any)</li></ul>`,
      `<p>The packing list is very important: the warehouse uses it to receive and check your stock, and without it receiving may be delayed.</p>`,
    );
    if (g) out.push(
      p && g ? `<p><b>2. Courier details for the gate pass</b></p>` : "",
      `<p>We need valid courier details to request the gate pass${ib.warehouse ? ` at ${esc(ib.warehouse)}` : ""}. These details in the booking are missing or not valid:</p>`,
      `<ul>${needs.gate.map((f) => `<li>${esc(f.label)}: ${f.value ? `“${esc(f.value)}” (${esc(f.why)})` : "not given"}</li>`).join("")}</ul>`,
      `<p>Please reply with the vehicle's plate number (with the emirate and plate code, for example Dubai Q 11372), the courier's full name and their mobile number. Without them the warehouse can't issue a gate pass, and the vehicle may be refused at the gate.</p>`,
    );
    out.push(`<p>Thank you,</p><p><br></p>`);
    return { html: out.filter(Boolean).join("") };
  }
  const packingListRequest = (ib, client) => requestEmail(ib, client, { packing: true });

  // The note in the panel. No button any more (v0.14.1): the reply is drafted automatically.
  function button(ib, client, needs) {
    const cc = clientEmails(client);
    if (!cc.length) return `<div class="warn">No client email in Salesforce, so Quiqi can't draft the request.</div>`;
    const s = statusByPage[pageKey()] || { text: needsText(needs || { packing: true }) + ". Quiqi is drafting the request to the client…" };
    return `<div class="${noteClass(s)}">${esc(s.text)}</div>`;
  }

  // Status as a note: green when drafted, red when something went wrong, yellow otherwise.
  const noteClass = (s) => "note draft-msg" + (s.warn ? " bad" : /^✓/.test(s.text) ? " ok" : "");

  // Shows a message under the button and keeps it for redraws. The panel may have been redrawn by the
  // time the answer comes back, so the message box is looked up again each time.
  function sayFor(key) {
    return (text, warn) => {
      statusByPage[key] = { text, warn: !!warn };
      const live = (document.getElementById("quiqi-host") || {}).shadowRoot;
      if (!live) return;
      const msg = live.querySelector(".draft-msg");
      if (msg) { msg.className = noteClass({ text, warn }); msg.textContent = text; }
    };
  }

  // Opens Reply and fills it (background.js). Never sends.
  // ---------- Popup (v0.14.3) ----------
  // A small Quiqi card that jumps out of the Quiqi panel (bottom right), flies up to the top of the
  // page and says "No packing list included, drafting an email…". When the draft is ready the face
  // turns green, sparkles pop, a little envelope flies down to the reply box, and after a few seconds
  // the card flies back into the panel. Shadow DOM keeps Freshdesk's styles out. Agents who turned on
  // "reduce motion" in their system get a plain fade instead.
  const TOAST_W = 360;
  const TOAST_CSS = `
    .t { position: fixed; top: 18px; left: calc(50% - ${TOAST_W / 2}px); width: ${TOAST_W}px; box-sizing: border-box; z-index: 2147483647;
      display: flex; gap: 12px; align-items: center; padding: 12px 14px 12px 12px;
      background: #fff; border: 1px solid #e4d8fb; border-radius: 18px; box-shadow: 0 12px 34px rgba(91,43,181,.25);
      font: 13px -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #2b2340; transform-origin: 50% 50%; }
    .face { position: relative; width: 44px; height: 44px; border-radius: 14px; flex: none; display: grid; place-items: center;
      background: linear-gradient(135deg, #5b2bb5, #7c4ddb); color: #fff; font: 700 13px ui-monospace, Consolas, monospace;
      box-shadow: inset 0 -3px 0 rgba(0,0,0,.15); animation: bob 1.1s ease-in-out infinite; transition: background .4s; }
    .face .eyes { display: inline-block; animation: blink 3.2s infinite; }
    .t.done .face { animation: pop .55s ease; background: linear-gradient(135deg, #1d9b55, #34c27a); }
    .t.bad .face { animation: shake .5s ease; background: linear-gradient(135deg, #b42318, #e0533f); }
    .title { font-weight: 700; font-size: 14px; }
    .sub { color: #6b6480; margin-top: 2px; }
    .dots::after { content: ""; animation: dots 1.2s steps(4) infinite; }
    .x { margin-left: auto; align-self: flex-start; border: 0; background: none; color: #8a7fa8; font-size: 16px; cursor: pointer; padding: 0 2px; }
    .fx { position: fixed; z-index: 2147483647; pointer-events: none; font-size: 16px; line-height: 1; }
    @keyframes bob { 0%,100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-4px) rotate(4deg); } }
    @keyframes blink { 0%,92%,100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
    @keyframes pop { 0% { transform: scale(.6); } 60% { transform: scale(1.2) rotate(8deg); } 100% { transform: scale(1); } }
    @keyframes shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
    @keyframes dots { 0% { content: ""; } 25% { content: "."; } 50% { content: ".."; } 75% { content: "..."; } }
    @media (prefers-reduced-motion: reduce) { .face, .face .eyes, .dots::after { animation: none !important; } }`;
  const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let toastTimer = null;

  // Where the card comes from and goes back to: the Quiqi panel (or the bottom-right corner).
  function panelPoint() {
    const p = document.getElementById("quiqi-host");
    const r = p && p.getBoundingClientRect();
    if (r && r.width) return { x: r.left + r.width / 2, y: r.top + Math.min(r.height, 60) / 2, el: p };
    return { x: innerWidth - 40, y: innerHeight - 40, el: null };
  }
  // The offset from the card's resting place to a point on the page.
  function offsetTo(t, pt) {
    const r = t.getBoundingClientRect();
    return { dx: pt.x - (r.left + r.width / 2), dy: pt.y - (r.top + r.height / 2) };
  }
  // The Quiqi panel gives a little hop when the card leaves or comes home.
  function hop(el) {
    if (el && el.animate && !calm()) el.animate([{ transform: "scale(1)" }, { transform: "scale(1.18) rotate(-6deg)" }, { transform: "scale(.95) rotate(3deg)" }, { transform: "scale(1)" }], { duration: 520, easing: "ease-out" });
  }
  // Small things that fly from one point to another (sparkles, the envelope).
  function fly(root, char, from, to, opts = {}) {
    const s = document.createElement("span");
    s.className = "fx"; s.textContent = char;
    s.style.left = from.x - 8 + "px"; s.style.top = from.y - 8 + "px";
    root.appendChild(s);
    const dx = to.x - from.x, dy = to.y - from.y, lift = opts.lift || 0;
    const a = s.animate([
      { transform: "translate(0,0) scale(.4) rotate(0deg)", opacity: 0 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(${opts.mid || 1.2}) rotate(${opts.spin || 0}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${opts.end || 0.6}) rotate(${(opts.spin || 0) * 2}deg)`, opacity: opts.keep ? 1 : 0 },
    ], { duration: opts.ms || 700, easing: "cubic-bezier(.3,.7,.4,1)", delay: opts.delay || 0, fill: "both" });
    a.onfinish = () => s.remove();
  }

  function toast(state, sub, title) {
    let host = document.getElementById("quiqi-toast");
    let fresh = false;
    if (!host) {
      host = document.createElement("div");
      host.id = "quiqi-toast";
      host.attachShadow({ mode: "open" }).innerHTML = `<style>${TOAST_CSS}</style><div class="t"></div>`;
      document.documentElement.appendChild(host);
      fresh = true;
    }
    const root = host.shadowRoot;
    const t = root.querySelector(".t");
    const look = {
      busy: ["•ᴗ•", title || "No packing list included 📦", `Drafting an email to the client<span class="dots"></span>`],
      done: ["^ᴗ^", "Email drafted ✉️", "It's ready below. Check it, then hit Send."],
      bad: ["•_•", "Couldn't draft the email", esc(sub || "")],
    }[state];
    t.className = "t " + state;
    t.innerHTML = `<div class="face"><span class="eyes">${look[0]}</span></div><div><div class="title">${look[1]}</div><div class="sub">${look[2]}</div></div><button class="x" title="Close">×</button>`;

    // Fly back into the Quiqi panel, then disappear.
    const close = () => {
      clearTimeout(toastTimer);
      const home = panelPoint();
      if (calm() || !t.animate) { host.remove(); return; }
      const o = offsetTo(t, home);
      const a = t.animate([
        { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate(${o.dx * 0.35}px, ${o.dy * 0.2 - 40}px) scale(.8) rotate(-8deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${o.dx}px, ${o.dy}px) scale(.1) rotate(20deg)`, opacity: 0 },
      ], { duration: 750, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
      a.onfinish = () => { host.remove(); hop(home.el); };
    };
    t.querySelector(".x").onclick = close;

    // Jump out of the Quiqi panel and fly to the top of the page.
    if (fresh) {
      const from = panelPoint();
      hop(from.el);
      if (!calm() && t.animate) {
        const o = offsetTo(t, from);
        t.animate([
          { transform: `translate(${o.dx}px, ${o.dy}px) scale(.12) rotate(-25deg)`, opacity: 0 },
          { transform: `translate(${o.dx * 0.45}px, ${o.dy * 0.25 - 90}px) scale(.75) rotate(10deg)`, opacity: 1, offset: 0.55 },
          { transform: "translate(0, 8px) scale(1.06) rotate(-2deg)", offset: 0.85 },
          { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
        ], { duration: 950, easing: "cubic-bezier(.25,.8,.35,1)" });
        // A little trail of sparkles behind it.
        for (let i = 0; i < 5; i++) {
          const k = i / 5;
          fly(root, ["✨", "💜", "⭐"][i % 3], { x: from.x, y: from.y }, { x: from.x + (innerWidth / 2 - from.x) * (0.3 + k * 0.5), y: from.y + (18 - from.y) * (0.3 + k * 0.5) - 60 }, { delay: i * 70, ms: 650, spin: 90 });
        }
      }
    }

    // Drafted: sparkles pop around the face and an envelope flies down to the reply box.
    if (state === "done" && !calm()) {
      const f = t.querySelector(".face").getBoundingClientRect();
      const c = { x: f.left + f.width / 2, y: f.top + f.height / 2 };
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        fly(root, i % 2 ? "✨" : "💚", c, { x: c.x + Math.cos(ang) * 46, y: c.y + Math.sin(ang) * 46 }, { ms: 650, delay: 120, mid: 1.3, end: 0.4 });
      }
      const box = document.querySelector("[data-test-id=to-field]");
      const b = box && box.getBoundingClientRect();
      if (b && b.width) fly(root, "✉️", c, { x: b.left + 60, y: b.top + b.height / 2 }, { ms: 1100, delay: 250, lift: 120, mid: 1.8, end: 0.8, spin: 10 });
    }

    clearTimeout(toastTimer);
    if (state !== "busy") toastTimer = setTimeout(close, state === "done" ? 5500 : 9000);
  }

  async function draft(cc, html, auto, needs) {
    const say = sayFor(pageKey());
    const what = needsText(needs || { packing: true });
    say(auto ? what + ". Quiqi is drafting the request to the client…" : "Opening the reply…");
    if (auto) toast("busy", "", needsTitle(needs || { packing: true }));
    try {
      const r = await chrome.runtime.sendMessage({ type: "qq-draft-email", cc, html });
      const done = auto ? "✓ " + what.replace(/^\S+\s/, "") + ", so Quiqi drafted the request below. Check it, then click Send." : "✓ Reply drafted below on this ticket. Check it, then click Send.";
      if (r && r.ok && r.warning) { say("Reply drafted below, but " + r.warning + ".", true); if (auto) toast("done"); }
      else if (r && r.ok) { say(done); if (auto) toast("done"); }
      else { say((r && r.error) || "Couldn't draft the reply.", true); if (auto) toast("bad", (r && r.error) || ""); }
    } catch (err) {
      const m = (err && err.message) || String(err);
      const text = /context invalidated/i.test(m) ? "Quiqi was updated. Reload this page (F5) and try again." : "Error: " + m;
      say(text, true);
      if (auto) toast("bad", text);
    }
  }

  function wire(root) {
    root.querySelectorAll("[data-draft-cc]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        el.disabled = true;
        await draft(JSON.parse(el.dataset.draftCc), el.dataset.draftHtml, false);
        el.disabled = false;
      });
    });
  }

  // ---------- Automatic draft (v0.14.1) ----------
  // When an Inbound Booked ticket has no packing list, Quiqi drafts the reply by itself each time the
  // ticket is opened, so the agent only has to check it and click Send. It is skipped, with a message
  // in the panel, when: the agent turned it off in the popup, the ticket already contains the packing
  // list request (it was sent), or a reply box is already open (a draft Freshdesk saved, or the agent
  // is typing: never overwritten).
  const AUTO_KEY = "qqAutoDraft"; // false = off (default on)
  const ASKED = /did not receive a packing list|please (share|send|provide)[^.\n]{0,60}packing list/i;
  const ASKED_GATE = /valid courier details to request the gate pass|please (share|send|provide)[^.\n]{0,80}(gate pass|courier details|plate number)/i;
  let current = null; // the ticket already handled in this visit

  // Called when the agent leaves a ticket, so opening it again drafts again if needed.
  function reset() {
    current = null;
    Object.keys(statusByPage).forEach((k) => delete statusByPage[k]);
  }

  function maybeAuto(ticketId, ib, client, text, needs) {
    needs = needs || { packing: true };
    if (!ticketId || current === ticketId) return;
    const cc = clientEmails(client);
    if (!cc.length || !ib || !ib.asn) return;
    current = ticketId;
    Object.keys(statusByPage).forEach((k) => delete statusByPage[k]);
    const say = sayFor(pageKey());
    setTimeout(async () => {
      try {
        if (!new RegExp("tickets/" + ticketId + "(\\D|$)").test(location.pathname)) { current = null; return; } // agent moved on
        const st = await chrome.storage.local.get(AUTO_KEY);
        if (st[AUTO_KEY] === false) return say(needsText(needs) + ". Automatic draft is off (Quiqi popup).", true);
        const replyOpen = !!document.querySelector("[data-test-id=to-field]");
        const page = text + "\n" + ((document.querySelector("main") || document.body).innerText || "");
        // Only ask for what hasn't been asked on this ticket already.
        const left = { packing: needs.packing && !ASKED.test(page), gate: needGate(needs) && !ASKED_GATE.test(page) ? needs.gate : null };
        if (!left.packing && !needGate(left)) {
          return say(replyOpen ? "The request is already drafted below. Check it, then click Send." : "The request was already sent on this ticket.");
        }
        if (replyOpen) return say("A reply is already open on this ticket, so Quiqi left it as it is.");
        await draft(cc, requestEmail(ib, client, left).html, true, left);
      } catch (e) { say("Couldn't draft the reply: " + (e.message || e), true); }
    }, 1500);
  }

  return { reset, clientEmails, packingListRequest, requestEmail, button, wire, maybeAuto, toast, AUTO_KEY };
})();
