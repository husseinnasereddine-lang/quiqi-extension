// Quiqi background: "Open as client".
// Asks Quiqdash for a one-time impersonation link (the same /api/generate-actor-token call the
// Impersonate page makes, using the agent's own Quiqdash login) and opens it in a private
// (incognito) window. Unlike the Impersonate page, it does NOT sign the agent out, so their
// normal Quiqdash session keeps working. Closing the private window ends the client session.
// No passwords or keys are stored here: it only works if the agent can impersonate already.

const QD = "https://business-ae-beta.quiqup.com";
const TOKEN_PATH = "/api/generate-actor-token";

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-impersonate") return;
  openAsClient(String(msg.email || "").trim())
    .then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true; // reply comes later
});

// Packing list reader (packing.js): downloads one Freshdesk attachment. The attachment host
// doesn't let the Freshdesk page read files, but Quiqi's access to *.freshdesk.com does.
// Only Freshdesk addresses, at most 5 MB. Returns the file as base64.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-fetch-attachment") return;
  (async () => {
    let u;
    try { u = new URL(msg.url); } catch (e) { return { ok: false, error: "bad address" }; }
    if (u.protocol !== "https:" || !/\.freshdesk\.com$/i.test(u.hostname)) return { ok: false, error: "not a Freshdesk file" };
    const r = await fetch(u.toString(), { credentials: "include" });
    if (!r.ok) return { ok: false, error: "Freshdesk said " + r.status };
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 5 * 1024 * 1024) return { ok: false, error: "file over 5 MB" };
    let s = "";
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { ok: true, b64: btoa(s) };
  })().then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true;
});

// "Draft email to client" (draft-email.js): opens Reply on the same Freshdesk ticket (same thread)
// and fills it: the client's emails in CC (the warehouse and Quiqup CCs Freshdesk adds are removed)
// and the message above the agent's signature. To can't be changed on a Freshdesk reply: on
// Inbound Booked tickets it stays ffsupport@quiqup.com. It never clicks Send.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-draft-email") return;
  (async () => {
    const url = sender.tab && sender.tab.url ? new URL(sender.tab.url) : null;
    if (!url || !/\.freshdesk\.com$/i.test(url.hostname) || !/\/tickets\/\d+/.test(url.pathname)) return { ok: false, error: "Only works on a Freshdesk ticket." };
    const cc = (Array.isArray(msg.cc) ? msg.cc : []).map((e) => String(e).trim()).filter(Boolean);
    const [out] = await chrome.scripting.executeScript({
      target: { tabId: sender.tab.id, frameIds: [sender.frameId || 0] },
      world: "MAIN",
      func: fillFreshdeskReply,
      args: [cc, String(msg.html || "")],
    });
    return (out && out.result) || { ok: false, error: "Couldn't fill the reply." };
  })().then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true;
});

// Runs inside the Freshdesk ticket page. Fills the reply out of sight: while it works, the reply box
// and the CC dropdown are invisible behind a "Quiqi is drafting the reply…" cover, so the agent
// doesn't see CCs being added and removed. The finished reply then appears in one go. Does NOT send.
async function fillFreshdeskReply(cc, html) {
  const COVER_ID = "quiqi-drafting-cover";
  const old = document.getElementById(COVER_ID);
  if (old) old.remove();
  const style = document.createElement("style");
  style.id = COVER_ID;
  // opacity (not visibility/display) so the fields can still be focused and filled.
  style.textContent = `
    .__module-tickets__ticket-details__ticket-actions__reply { position: relative !important; min-height: 120px; }
    .__module-tickets__ticket-details__ticket-actions__reply > * { opacity: 0 !important; pointer-events: none !important; }
    .__module-tickets__ticket-details__ticket-actions__reply::after {
      content: "Quiqi is drafting the reply…"; position: absolute; inset: 0; z-index: 50;
      display: flex; align-items: center; justify-content: center;
      background: #f6f3ff; border: 1px solid #d9cffc; border-radius: 8px;
      color: #5b3fd1; font: 600 14px/1.4 system-ui, sans-serif; }
    #ember-basic-dropdown-wormhole { opacity: 0 !important; }`;
  document.head.appendChild(style);
  try {
    return await fillReplyFields(cc, html);
  } finally {
    style.remove();
  }

async function fillReplyFields(cc, html) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const v = fn(); if (v) return v; await sleep(200); } return null; };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
  const ccIn = () => document.querySelector('input[aria-label="Cc combo box"]');
  const trigger = () => ccIn() && ccIn().closest(".ember-power-select-trigger");
  const chips = () => (trigger() ? [...trigger().querySelectorAll(".ember-power-select-multiple-option")] : []);
  const problems = [];

  // 1. Open Reply (unless a reply box is already open).
  const isOpen = () => document.querySelector("[data-test-id=to-field]");
  if (!isOpen()) {
    const b = document.querySelector("[data-test-id=ticket-action-reply-top]");
    if (!b) return { ok: false, error: "Couldn't find Freshdesk's Reply button on this ticket." };
    (b.querySelector("button") || b).click();
    if (!(await waitFor(isOpen))) return { ok: false, error: "Freshdesk's reply box didn't open in time. Try again." };
  }
  const editor = await waitFor(() => window.FroalaEditor && FroalaEditor.INSTANCES.length && FroalaEditor.INSTANCES[FroalaEditor.INSTANCES.length - 1]);
  if (!editor) return { ok: false, error: "Freshdesk's reply box didn't open in time. Try again." };
  await sleep(500);

  // 2. Show the CC box if Freshdesk hid it (it hides it when empty): the "Cc" link next to To.
  if (!ccIn()) {
    const link = [...document.querySelectorAll("a, button, span")].find((e) => e.textContent.trim() === "Cc" && e.offsetParent);
    if (link) link.click();
    await waitFor(ccIn, 3000);
  }
  if (!ccIn()) return { ok: false, error: "Couldn't find the CC box in the reply." };

  // 3. Add the client's emails first, so the CC row never empties (Freshdesk would hide it).
  const want = cc.map((e) => e.toLowerCase());
  for (const email of want) {
    if (chips().some((c) => c.textContent.toLowerCase().includes(email))) continue;
    const input = ccIn(); input.focus(); input.click();
    setVal(input, email);
    const opt = await waitFor(() => [...document.querySelectorAll(".ember-power-select-option")].find((o) => o.textContent.toLowerCase().includes(email)), 6000);
    if (opt) { opt.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })); await sleep(200); }
    else { problems.push("couldn't add " + email + " to CC"); setVal(input, ""); }
  }

  // 4. Remove every other CC (the warehouse and Quiqup addresses Freshdesk put in).
  for (let i = 0; i < 40; i++) {
    const other = chips().find((c) => !want.some((e) => c.textContent.toLowerCase().includes(e)));
    if (!other) break;
    const x = other.querySelector(".ember-power-select-multiple-remove-btn");
    if (!x) { problems.push("an old CC couldn't be removed"); break; }
    x.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); x.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })); x.click();
    await sleep(100);
  }

  // 5. Message: replace a short greeting like "Hi Partner," and keep the signature.
  try {
    const first = editor.el.firstElementChild;
    if (first && /^\s*(hi|hello|dear|good\s+\w+)\b[^\n]{0,40}$/i.test(first.innerText.trim())) first.remove();
    editor.html.set(html + editor.html.get());
    editor.events.trigger("contentChanged");
  } catch (e) { problems.push("couldn't write the message (" + e.message + ")"); }

  const box = document.querySelector("[data-test-id=to-field]");
  if (box && box.scrollIntoView) box.scrollIntoView({ block: "center" });
  return problems.length ? { ok: true, warning: problems.join("; ") } : { ok: true };
}
}

// "Message courier" (courier-qd.js): opens a new Freshchat conversation in a new tab and runs
// courier-fc.js there, which fills in the courier, the RIDER number and the template, and sends it.
const FRESHCHAT_NEW = "https://quiqup-org.myfreshworks.com/crm/messaging/a/847352403048532/inbox/0/0/conversation-new";
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-message-courier") return;
  (async () => {
    const job = { phone: String(msg.phone || ""), template: String(msg.template || ""), values: (Array.isArray(msg.values) ? msg.values : []).map(String) };
    if (!job.phone || !job.template) return { ok: false, error: "The courier's phone or the template is missing." };
    // [test] // Test mode: never message anyone but the tester.
    // [test] const t = (await chrome.storage.local.get("qqCourierTest")).qqCourierTest;
    // [test] const testOn = !!t && t.until > Date.now();
    // [test] if (testOn ? t.phone !== job.phone.replace(/\D/g, "") : msg.test) return { ok: false, error: "Test mode was changed. Close this and try again." };
    // The tab loaded ahead of time while the agent was choosing the message, if it's still there.
    let tab = null;
    try { const t = msg.tabId && (await chrome.tabs.get(msg.tabId)); if (t && String(t.url || t.pendingUrl || "").startsWith(FRESHCHAT_NEW)) tab = t; } catch (e) { /* closed */ }
    // [manual] The agent presses Send in Freshchat, so its tab is shown:
    // [manual] const ready = !!tab;
    // [manual] if (!tab) tab = await chrome.tabs.create({ url: FRESHCHAT_NEW, active: true });
    // Freshchat works in a hidden tab: the agent stays on the order page.
    if (!tab) tab = await chrome.tabs.create({ url: FRESHCHAT_NEW, active: false });
    // Cover the page as soon as it exists, so the agent doesn't see it being filled in.
    for (let i = 0; i < 40; i++) {
      try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", injectImmediately: true, files: ["courier-awake.js", "courier-cover.js"] }); break; }
      catch (e) { await new Promise((r) => setTimeout(r, 100)); } // the tab hasn't reached Freshchat yet
    }
    // [manual] if (ready) await showTab(tab);
    // Don't wait for the whole page: courier-fc.js starts as soon as Freshchat's contact box is there.
    let now = await chrome.tabs.get(tab.id);
    if (!String(now.url || "").startsWith("https://quiqup-org.myfreshworks.com/crm/messaging/")) { await waitForLoad(tab.id); now = await chrome.tabs.get(tab.id); }
    if (!String(now.url || "").startsWith("https://quiqup-org.myfreshworks.com/crm/messaging/")) { await showTab(tab); return { ok: false, error: "Sign in to Freshchat in the tab that opened, then try again." }; }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", files: ["courier-awake.js", "courier-cover.js", "courier-fc.js"] });
    const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: (j) => window.__quiqiCourier(j), args: [job] });
    const res = (out && out.result) || { ok: false, error: "Couldn't fill in the message." };
    // It stopped before Send: nothing went out, so don't leave the hidden tab behind.
    if (out && out.result && !res.ok) await chrome.tabs.remove(tab.id).catch(() => {});
    return { ...res, tabId: tab.id };
  })().then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true;
});

async function showTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

// The courier popup asks how the message is going. Once it's sent and Resolved, Freshchat's tab is
// closed and the order page is in front again.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || (msg.type !== "qq-courier-status" && msg.type !== "qq-courier-show")) return;
  (async () => {
    let tab = null;
    try { tab = await chrome.tabs.get(msg.tabId); } catch (e) { /* closed */ }
    if (!tab || !String(tab.url || "").startsWith("https://quiqup-org.myfreshworks.com/")) return { step: "gone" };
    if (msg.type === "qq-courier-show") { await showTab(tab); return { step: "shown" }; }
    const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: () => window.__quiqiState || null });
    const s = (out && out.result) || { step: "gone" };
    if (s.step === "sent" || s.step === "stopped") { // stopped: nothing went out
      // Only change tabs if Freshchat is the one in view: the agent may be in the dialer by now.
      if (s.resolved || s.step === "stopped") {
        if (tab.active && sender.tab) await chrome.tabs.update(sender.tab.id, { active: true });
        await chrome.tabs.remove(tab.id).catch(() => {});
      }
      // [manual] else if (sender.tab) await showTab(sender.tab);
    }
    return s;
  })().then(reply, () => reply({ step: "gone" }));
  return true;
});

// While the courier popup is open on the order page, Freshchat loads in a background tab, so it's ready
// when the agent clicks Send. If the popup is closed without sending (or the order page is), so is the tab.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "qq-courier-preload") return;
  let tabId = null, keep = false, gone = false;
  const drop = () => { if (tabId && !keep) chrome.tabs.remove(tabId).catch(() => {}); };
  port.onMessage.addListener((m) => { if (m && m.keep) keep = true; });
  port.onDisconnect.addListener(() => { gone = true; drop(); });
  const from = port.sender && port.sender.tab;
  chrome.tabs.create({ url: FRESHCHAT_NEW, active: false, ...(from ? { index: from.index + 1, windowId: from.windowId } : {}) }).then((t) => {
    tabId = t.id;
    keepAwake(t.id);
    if (gone) drop(); else port.postMessage({ tabId });
  }).catch(() => {});
});

// "Call courier" (courier-qd.js): shows Maqsam's dialer and runs courier-call.js there, which calls the
// courier. Uses the dialer that's already open, or opens one in a small window next to the order.
const DIALER = "https://portal.mq.maqsam.com/phone/dialer";
let calling = false;
async function callCourier(msg, sender) {
  // 05… and 00971… become +971…
  const n = String(msg.phone || "").replace(/\D/g, "").replace(/^00/, "").replace(/^0(5\d{8})$/, "971$1");
  if (!/^[1-9]\d{9,14}$/.test(n)) return { ok: false, error: "This isn't a full phone number: " + msg.phone };
  // [test] // Test mode: never call anyone but the tester.
  // [test] const t = (await chrome.storage.local.get("qqCourierTest")).qqCourierTest;
  // [test] const testOn = !!t && t.until > Date.now();
  // [test] if (testOn ? t.phone !== n : msg.test) return { ok: false, error: "Test mode was changed. Close this and try again." };

  const open = (await chrome.tabs.query({ url: DIALER + "*" })).filter((x) => !x.discarded);
  for (const x of open) {
    const [out] = await chrome.scripting.executeScript({ target: { tabId: x.id }, func: () => { const h = document.getElementById("hangup-button"); return !!h && h.getBoundingClientRect().width > 0; } });
    if (out && out.result) { await showTab(x); return { ok: false, error: "You're already on a call in Maqsam. Finish it first." }; }
  }
  let tab = open[0];
  if (tab) await showTab(tab);
  else {
    const at = {};
    try { const w = await chrome.windows.get(sender.tab.windowId); at.left = Math.max(0, w.left + 24); at.top = Math.max(0, w.top + 90); } catch (e) { /* Chrome chooses the place */ }
    const win = await chrome.windows.create({ url: DIALER, type: "popup", focused: true, width: 400, height: 800, ...at });
    tab = win.tabs[0];
    await waitForLoad(tab.id);
  }
  const now = await chrome.tabs.get(tab.id);
  if (!String(now.url || "").startsWith(DIALER)) return { ok: false, error: "Sign in to Maqsam in the window that opened, then try again." };
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", files: ["courier-call.js"] });
  const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: (j) => window.__quiqiCall(j), args: [{ phone: "+" + n }] });
  return (out && out.result) || { ok: false, error: "Couldn't start the call. Check the dialer." };
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-call-courier") return;
  if (calling) { reply({ ok: false, error: "A call is already starting." }); return; }
  calling = true;
  callCourier(msg, sender).then(reply, (e) => reply({ ok: false, error: e.message || String(e) })).finally(() => { calling = false; });
  return true;
});

// Adds courier-awake.js to a tab as soon as it reaches Freshchat.
async function keepAwake(tabId) {
  for (let i = 0; i < 40; i++) {
    try { await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", injectImmediately: true, files: ["courier-awake.js"] }); return; }
    catch (e) { await new Promise((r) => setTimeout(r, 100)); }
  }
}

async function openAsClient(email) {
  if (!email) return { ok: false, error: "No Quiqdash login email for this client." };

  // 1. A normal (not private) Quiqdash tab where the agent is logged in as themselves.
  let tab = (await chrome.tabs.query({ url: QD + "/*" })).find((t) => !t.incognito);
  if (!tab) {
    tab = await chrome.tabs.create({ url: QD + "/", active: false });
    await waitForLoad(tab.id);
  }

  // 2. Ask Quiqdash for the one-time link, from inside that tab (it uses the agent's login).
  let res;
  try {
    const [out] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      func: getImpersonationLink,
      args: [email, TOKEN_PATH],
    });
    res = out && out.result;
  } catch (e) {
    return { ok: false, error: "Couldn't use the Quiqdash tab (" + (e.message || e) + "). Reload it and try again." };
  }
  if (!res || !res.ok) {
    if (res && (res.status === 401 || res.status === 403)) {
      await chrome.tabs.update(tab.id, { active: true });
      return { ok: false, error: "Log in to Quiqdash as yourself first (the Quiqdash tab is now open), then try again." };
    }
    return { ok: false, error: "Quiqdash refused: " + ((res && res.error) || "unknown error") };
  }

  const link = new URL(res.url);
  link.searchParams.set("redirect_url", QD + "/");

  // 3. Only one client at a time: private windows share one login, so close the last one first.
  const { lastWin } = await chrome.storage.session.get("lastWin");
  if (lastWin) { try { await chrome.windows.remove(lastWin); } catch (e) { /* already closed */ } }

  // 4. Open the link in a private window.
  try {
    const win = await chrome.windows.create({ url: link.toString(), incognito: true, type: "popup", width: 1280, height: 860, focused: true });
    await chrome.storage.session.set({ lastWin: win.id });
  } catch (e) {
    return { ok: false, error: "Chrome blocked the private window (" + (e.message || e) + "). In chrome://extensions, open Quiqi's Details, turn on \"Allow in Incognito\", then try again." };
  }
  return { ok: true };
}

// Runs inside the Quiqdash page.
async function getImpersonationLink(email, path) {
  // Make sure Clerk has a fresh session token before calling the API.
  for (let i = 0; i < 25 && !(window.Clerk && window.Clerk.loaded); i++) await new Promise((r) => setTimeout(r, 200));
  try { if (window.Clerk && window.Clerk.session) await window.Clerk.session.getToken(); } catch (e) { /* ignore */ }
  try {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: email }), credentials: "same-origin" });
    let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok || !j || !j.url) return { ok: false, status: r.status, error: (j && j.error) || "HTTP " + r.status };
    return { ok: true, url: j.url };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function waitForLoad(tabId) {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(onUpd); clearTimeout(t); resolve(); };
    const onUpd = (id, info) => { if (id === tabId && info.status === "complete") done(); };
    const t = setTimeout(done, 20000);
    chrome.tabs.onUpdated.addListener(onUpd);
  });
}
