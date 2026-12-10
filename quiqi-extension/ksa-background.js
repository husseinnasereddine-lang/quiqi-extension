// Quiqi KSA address lookup (background part). Kept apart from the rest of Quiqi.
// When the agent clicks "Search" in the popup, this opens a normal Google search for the
// receiver's national address code (e.g. EDPC4520) in a tab behind the current one, reads the
// full address from the results, closes the tab and sends the address back to the popup.
// One search per click, in the agent's own browser: nothing runs on its own.

const KSA_CODE = /^[A-Z]{4}\d{4}$/;

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "ksa-lookup") return;
  ksaLookup(String(msg.code || "").toUpperCase().replace(/\s/g, ""))
    .then(reply, (e) => reply({ ok: false, error: e.message || String(e) }));
  return true; // reply comes later
});

async function ksaLookup(code) {
  if (!KSA_CODE.test(code)) return { ok: false, error: "That isn't a national address code (4 letters + 4 numbers)." };
  const url = "https://www.google.com/search?hl=en&q=" + encodeURIComponent(code);
  const tab = await chrome.tabs.create({ url, active: false });
  let keepTab = false;
  try {
    await ksaWaitForLoad(tab.id);
    const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: ksaReadGoogle, args: [code] });
    const r = (out && out.result) || {};
    let result;
    if (r.captcha) {
      keepTab = true;
      await chrome.tabs.update(tab.id, { active: true });
      result = { ok: false, error: "Google wants to check you're not a robot. Do that in the Google tab that just opened, then click Search again." };
    } else if (r.address) {
      result = { ok: true, code, address: r.address, source: r.source };
    } else {
      result = { ok: false, notFound: true, error: "Google didn't show an address for " + code + ".", searchUrl: url };
    }
    // Remember it, so closing and reopening the popup still shows the answer.
    await chrome.storage.session.set({ ["ksa:" + code]: result });
    return result;
  } finally {
    if (!keepTab) { try { await chrome.tabs.remove(tab.id); } catch (e) { /* already closed */ } }
  }
}

// Runs inside the Google results page. Reads text only; clicks nothing.
async function ksaReadGoogle(code) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const C = code.toUpperCase();
  if (location.pathname.startsWith("/sorry")) return { captcha: true };
  for (let k = 0; k < 24; k++) {
    const t = (document.body && document.body.innerText) || "";
    if (/Map results|Web results|Search Results|did not match any documents/i.test(t)) break;
    await sleep(250);
  }
  if (document.querySelector("#captcha-form, form[action*='sorry'], iframe[src*='recaptcha']")) return { captcha: true };

  const lines = document.body.innerText.split("\n").map((s) => s.trim()).filter(Boolean);
  const clean = (s) => s.replace(/\s*Read more\s*$/i, "").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();

  // 1. Google's own map card: "Map results" / street line / line with the code.
  const mi = lines.findIndex((l) => /^Map results$/i.test(l));
  if (mi >= 0) {
    for (let k = mi + 1; k < Math.min(mi + 7, lines.length); k++) {
      if (!lines[k].toUpperCase().includes(C)) continue;
      const prev = lines[k - 1];
      const usePrev = k - 1 > mi && !lines[k].includes(prev) && !/^(Directions|Share|Website)$/i.test(prev);
      return { address: clean(usePrev ? prev + ", " + lines[k] : lines[k]), source: "Google map card" };
    }
  }

  // 2. First web result whose text has the code and a 5-digit postal code.
  for (let k = 0; k < lines.length; k++) {
    const l = lines[k];
    if (!l.toUpperCase().includes(C) || !/\b\d{5}\b/.test(l)) continue;
    const sentence = l.split(/(?<=\.)\s+/).find((s) => s.toUpperCase().includes(C)) || l;
    let site = "";
    for (let b = k - 1; b >= Math.max(0, k - 4); b--) {
      const m = lines[b].match(/^https?:\/\/([^\s›/]+)/);
      if (m) { site = m[1].replace(/^www\./, ""); break; }
    }
    return { address: clean(sentence.replace(/^[A-Z][a-z]{2} \d{1,2}, \d{4}\s*[—-]\s*/, "")), source: site ? "web result from " + site : "Google results" };
  }
  return {};
}

function ksaWaitForLoad(tabId) {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(onUpd); clearTimeout(t); resolve(); };
    const onUpd = (id, info) => { if (id === tabId && info.status === "complete") done(); };
    const t = setTimeout(done, 15000);
    chrome.tabs.onUpdated.addListener(onUpd);
  });
}
