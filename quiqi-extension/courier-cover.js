// "Message courier": a full-page cover over Freshchat while Quiqi fills in the message, so the agent
// doesn't see the steps. background.js adds it as soon as the tab opens; courier-fc.js removes it when
// the message is ready or something fails. It removes itself after 2 minutes whatever happens.

window.__quiqiCover = (text) => {
  const ID = "quiqi-courier-cover";
  let c = document.getElementById(ID);
  if (!text) { if (c) c.remove(); clearTimeout(window.__quiqiCoverTimer); return; }
  if (!c) {
    c = document.createElement("div");
    c.id = ID;
    c.style.cssText = "position:fixed;inset:0;z-index:2147483645;";
    // Inside a shadow root, so Quiqi never mistakes the cover's own text for Freshchat's.
    c.attachShadow({ mode: "open" }).innerHTML = `<style>
      .w { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 14px; background: linear-gradient(160deg, #f7f4fd, #e6dcfa); color: #5b2bb5; font: 600 16px/1.4 "Segoe UI", system-ui, sans-serif; cursor: progress; }
      .f { width: 84px; height: 84px; border-radius: 26px; display: grid; place-items: center; background: linear-gradient(135deg, #5b2bb5, #7c4ddb); color: #fff; font: 700 24px ui-monospace, Consolas, monospace; box-shadow: 0 14px 34px rgba(91,43,181,.35); animation: b 1.6s ease-in-out infinite; }
      .r { width: 220px; height: 34px; overflow: hidden; border-bottom: 2px dashed #c9b5f5; }
      .r span { display: inline-block; font-size: 24px; animation: g 2.2s linear infinite; }
      @keyframes b { 50% { transform: translateY(-7px); } }
      @keyframes g { from { transform: translateX(225px); } to { transform: translateX(-40px); } }
      @media (prefers-reduced-motion: reduce) { .f, .r span { animation: none; } .r { text-align: center; } }
    </style><div class="w" role="status"><div class="f" aria-hidden="true">•ᴗ•</div><div class="r" aria-hidden="true"><span>🛵</span></div><div class="t"></div></div>`;
    document.documentElement.appendChild(c);
  }
  c.shadowRoot.querySelector(".t").textContent = text;
  clearTimeout(window.__quiqiCoverTimer);
  window.__quiqiCoverTimer = setTimeout(() => window.__quiqiCover(""), 120000);
};
window.__quiqiCover("Getting your message ready…");
