# Quiqi: fulfilment support helper (demo)

A small Chrome extension for testing the idea in `fulfillment-support-extension-plan.md`.

- **On a Freshdesk ticket page:** a purple panel appears in the bottom-right corner. It shows which fulfilment client sent the email: status, warehouse, warehouse POC, Quiqdash login email, account manager, BDM and a Salesforce link. For "Inbound Booked" emails it also shows the inbound details for the FF tracker.
- **From the toolbar icon:** open a Freshdesk ticket (or any page with an email) and click the Quiqi icon. It reads the page straight away and shows the results. If you've selected text on the page, it reads only that. **↻ Re-scan** reads the page again, and **Check other text instead** lets you paste text by hand.

It needs no Freshdesk API key and sends nothing anywhere. It reads the text on the page and compares it with a client list saved inside the extension.

## Install (only for you)

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder (`quiqi-extension`).
4. Pin **Quiqi** from the puzzle-piece icon in the toolbar.
5. Open any ticket in Freshdesk. The panel appears after a second, or click the Quiqi icon.

Chrome will say Quiqi can read and change data on freshdesk.com sites. That's how it reads the ticket text. It only reads, and only when you open a ticket or click the icon.

If Developer mode or Load unpacked is greyed out, company Chrome settings block unpacked extensions, and IT would need to allow it.

To update after a change: go to `chrome://extensions` and click the reload icon on Quiqi, then reload the Freshdesk tab.

## What it does

**Client match (Step 1)**
- Finds every email address in the ticket text and skips Quiqup and Freshdesk addresses.
- An exact email match beats a domain match. Gmail, Hotmail and similar domains never match by domain.
- If an exact match exists, other clients on the same domain are listed underneath as a one-line hint.

**Quiqdash login**
- The client's main email from the Salesforce account (the Email field). It's the Quiqdash login email for nearly every client. **Copy** copies it.
- The "Matched on" line at the bottom says which kind of email in the ticket was recognised:
  - **the Quiqdash login**: the sender used the account's login email.
  - **ops contact**: one of the ops contact emails listed on the account (Ops POC Email in Salesforce).
  - **client contact**: another contact email on the account.
  - **email domain**: no exact email matched, only the domain (like @hilal.cc).

Order ID extraction was removed in v0.7: it wasn't useful enough.

**Account manager (AM) and BDM**
- **AM** is the client's account owner in Salesforce, with full name, from `am-list.js` (same source as Metabase question 460 "CS - Client Salesforce Details").
- "None assigned (self-signup, Customer Support)" means Salesforce has no person on the account ("Team Infra").
- "(no longer active)" means the AM has left Salesforce.
- **BDM** is the person who signed the client (first name only). Before v0.6 this line was labelled "Owner" by mistake.

**Warehouse POC**
- The client card shows a **WH POC** line under Warehouse: the POC name for that client's warehouse.
- It uses the client's warehouse in Salesforce. If Salesforce has none, it uses the warehouse from an inbound email.
- Source: the "Partner Facility POCs" sheet, saved in `warehouses.js`. Edit that file when a POC changes.

## Limits of this demo

- **The client list is a snapshot** from Metabase ("FF Salesforce accounts"), taken 7 Dec 2026: 442 UAE fulfilment accounts (Live, Onboarding and Churned). It won't know about clients added after that date.
- **It reads whatever text is on the page.** If Freshdesk shows other tickets or contacts on the same screen, it can pick up their emails too. Use **Scan selection** (select the email text, then click the button) to check just that part.
- KSA clients are not included.

## Files

| File | What it is |
|---|---|
| `manifest.json` | Extension settings (runs on `*.freshdesk.com`) |
| `content.js` | The panel on Freshdesk pages |
| `popup.html`, `popup.js` | The paste-and-check window |
| `core.js` | Client matching and inbound email reading |
| `render.js` | Shared look of the results |
| `am-list.js` | Account manager for each fulfilment client (511 accounts, 9 Dec 2026) |
| `warehouses.js` | Warehouse POC list (partner, address, calls, emails, notes) |
| `data.js` | Client snapshot. It contains client contact emails, so don't share it outside Quiqup |
| `icons/` | Toolbar icons |
