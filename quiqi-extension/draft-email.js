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

  // The message asking the client for the packing list. ib = the inbound from core.js (parseInbound).
  function packingListRequest(ib, client) {
    const name = ((client && client.n) || ib.clientNameInEmail || ib.clientName || "").replace(/\s*-\s*Fulfil+ment$/i, "");
    const when = [ib.scheduledDate ? ib.scheduledDate.split("-").reverse().join("/") : "", ib.scheduledTime ? ib.scheduledTime + " (Dubai time)" : ""].filter(Boolean).join(", ");
    const html = [
      `<p>Hi ${esc(name)} team,</p>`,
      `<p>Thank you for booking your inbound <b>${esc(ib.asn)}</b>${when ? `, scheduled for ${esc(when)}` : ""}${ib.warehouse ? ` at ${esc(ib.warehouse)}` : ""}.</p>`,
      `<p>We did not receive a packing list with this booking. Please reply to this email with the packing list for this shipment, showing:</p>`,
      `<ul><li>each SKU and its quantity</li><li>the number of cartons</li><li>the number of pallets (if any)</li></ul>`,
      `<p>The packing list is very important: the warehouse uses it to receive and check your stock, and without it receiving may be delayed.</p>`,
      `<p>Thank you,</p><p><br></p>`,
    ].join("");
    return { html };
  }

  // Button markup for the packing list box. Data goes through data-* attributes.
  function button(ib, client) {
    const cc = clientEmails(client);
    if (!cc.length) return `<div class="muted">No client email in Salesforce, so Quiqi can't draft the email.</div>`;
    const d = packingListRequest(ib, client);
    return `
      <div class="acts"><button class="act primary" data-draft-cc="${esc(JSON.stringify(cc))}" data-draft-html="${esc(d.html)}"
        title="Opens Reply on this ticket, filled in for the client. Nothing is sent until you click Send.">✉ Draft reply to client</button></div>
      ${statusHtml()}
      <div class="muted">Reply on this ticket with the client in CC: ${cc.map(esc).join(", ")}. Warehouse CCs are removed. Check it, then click Send yourself.</div>`;
  }

  function wire(root) {
    root.querySelectorAll("[data-draft-cc]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        const key = pageKey();
        // Show the message now, and keep it for redraws. The panel may have been redrawn by the time
        // the answer comes back, so look the message box up again each time.
        const say = (text, warn) => {
          statusByPage[key] = { text, warn: !!warn };
          const live = (document.getElementById("quiqi-host") || {}).shadowRoot || el.getRootNode();
          let msg = live.querySelector(".draft-msg");
          if (!msg) {
            const b = live.querySelector("[data-draft-cc]");
            if (b) { msg = document.createElement("div"); b.parentElement.insertAdjacentElement("afterend", msg); }
          }
          if (msg) { msg.className = "muted draft-msg" + (warn ? " warn" : ""); msg.textContent = text; }
        };
        el.disabled = true; say("Opening the reply…");
        try {
          const r = await chrome.runtime.sendMessage({ type: "qq-draft-email", cc: JSON.parse(el.dataset.draftCc), html: el.dataset.draftHtml });
          if (r && r.ok && r.warning) say("Reply drafted below, but " + r.warning + ".", true);
          else if (r && r.ok) say("✓ Reply drafted below on this ticket. Check it, then click Send.");
          else say((r && r.error) || "Couldn't draft the reply.", true);
        } catch (err) {
          const m = (err && err.message) || String(err);
          say(/context invalidated/i.test(m) ? "Quiqi was updated. Reload this page (F5) and try again." : "Error: " + m, true);
        }
        el.disabled = false;
      });
    });
  }

  return { clientEmails, packingListRequest, button, wire };
})();
