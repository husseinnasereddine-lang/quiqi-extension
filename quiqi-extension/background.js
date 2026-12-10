// Quiqi background: "Open as client".
// Asks Quiqdash for a one-time impersonation link (the same /api/generate-actor-token call the
// Impersonate page makes, using the agent's own Quiqdash login) and opens it in a private
// (incognito) window. Unlike the Impersonate page, it does NOT sign the agent out, so their
// normal Quiqdash session keeps working. Closing the private window ends the client session.
// No passwords or keys are stored here: it only works if the agent can impersonate already.

importScripts("ksa-background.js"); // KSA address lookup, kept separate

const QD = "https://business-ae-beta.quiqup.com";
const TOKEN_PATH = "/api/generate-actor-token";

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "qq-impersonate") return;
  openAsClient(String(msg.email || "").trim())
    .then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true; // reply comes later
});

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
