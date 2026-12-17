# Quiqi extension: how it works

This folder is the Chrome extension itself. It's the folder you choose in **Load unpacked**. For a short overview of what Quiqi does for Last Mile, Fulfilment and KSA, see the [main README](../README.md). This page goes into more detail: what each feature does, how it gets its data, and what to do when something doesn't work.

**Version 0.23.0** · Quiqi never sends an email. It messages or calls a courier only when you click **Send** or **Call courier**, and it changes an order only when you click **Save to Address 1**.

---

## Install and update

1. In Chrome, go to `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose this folder (`quiqi-extension`).
3. Pin **Quiqi** from the puzzle-piece icon in the toolbar.
4. Open a Freshdesk ticket or a Quiqdash order. The panel appears in the bottom-right corner after a second.

**To update:** after pulling new code, click the reload icon on Quiqi in `chrome://extensions`, then refresh the Freshdesk or Quiqdash tab. A tab that was open before the reload still runs the old version until you refresh it.

**Permissions:** Chrome says Quiqi can read and change data on these sites:
- **freshdesk.com:** to read ticket text and attachments, and to fill in reply drafts.
- **business-ae-beta.quiqup.com:** to show the order panel, run Open as client, and save KSA addresses.
- **google.com:** to read search results for KSA addresses.

If **Load unpacked** is greyed out, company Chrome settings block unpacked extensions, and IT needs to allow it.

---

## The panel and the toolbar popup

- **Panel** (bottom right): appears on Freshdesk ticket pages and Quiqdash order pages.
  - Click **–** to shrink it to a small bobbing button. Quiqi remembers this on every tab until you click the button to open it again.
  - The number on the button shows when Quiqi found a client.
- **Toolbar popup** (the Quiqi icon): shows the same card for the page you're on.
  - **↻ Re-scan** reads the page again.
  - **Check other text instead** lets you paste any email by hand.
  - If you've selected text on the page, it reads only that.
  - The KSA address box and the **automatic drafts** on/off switch are here too.
- **Loading:** for the first 5 seconds on a ticket, the panel shows "Reading this ticket…". This stops it saying "Not a known client" while Freshdesk is still loading. On a Quiqdash order that's still loading, the popup keeps asking for up to 4 seconds.

---

## Freshdesk tickets (Fulfilment)

### Client match
- Finds every email address in the ticket, skipping Quiqup and Freshdesk addresses.
- An **exact email** match beats a **domain** match. Gmail, Hotmail and similar domains never match by domain.
- An **ASN** anywhere in the ticket (like `001P400000bpEDTIA2-261207-001`) also identifies the client, because it starts with the Salesforce Account ID. This covers Quiqup's own emails, such as "Inbound Completed".
- It reads the requester's email from Freshdesk's **Contact info** box. It skips the **Recent timeline** widget, because that lists other tickets.
- "Matched on" shows which email was recognised: **the Quiqdash login**, an **ops contact**, a **client contact**, or the **email domain**.
- **Scan selection:** select part of the email, then click this to check only that part.

### Client card
- **Status, warehouse and WH POC.** The POC comes from the Partner Facility POCs sheet in `warehouses.js`.
- **Quiqdash login** with **Copy**. This is the account's main email in Salesforce.
- **AM:** the Salesforce account owner.
  - "None assigned (self-signup, Customer Support)" means the account is owned by "Team Infra".
  - "(no longer active)" means the AM has left Salesforce.
- **BDM:** the person who signed the client.
- **Salesforce** link.

### Open as client
- Logs you in to Quiqdash **as the client in a private (incognito) window**. Your own login in normal Chrome stays as it is.
- It makes the same request as Quiqdash's Impersonate page, using your own Quiqdash login.
- You must be logged in to Quiqdash as yourself. If no Quiqdash tab is open, Quiqi opens one in the background.
- Only one client at a time: opening another client closes the previous private window.
- If Chrome blocks the window, open Quiqi's **Details** in `chrome://extensions` and turn on **Allow in Incognito**.

### Who to CC
- **Who to CC (n)** at the bottom of the client card. Click it to open.
- **Client:** the Quiqdash login and the ops contacts. **Warehouse:** the warehouse's emails.
- Each email has **Copy**. **Copy all** copies the group, separated by "; ", ready for the CC box.

### Inbound details
- From "Inbound Booked" emails: ASN, client, SKUs, units, booked date, expected date, slot (Dubai time), inbound type and warehouse.
- **Copy row** copies columns A to J for the FF tracker.

### Packing list
- Shows when the ticket is about an inbound.
- **Which files it reads:** the client's `.xlsx` or `.csv` attached to the ticket or its replies, up to 5 MB each.
  - Quiqup's own ASN sheet and any invoice, commercial, proforma, bill or receipt file are hidden.
  - PDFs and old `.xls` files are listed but not read.
- **What it shows:** **SKUs** (number of rows), **units**, **cartons** and **pallets**.
  - "Cartons and pallets: **Not provided**" when neither is given.
  - "**Not found**" when SKUs or units can't be found.
- **How it counts:**
  - **Units:** from Qty, Quantity, Units, Expected Qty, Shipped Qty or Packed Qty. Pack Qty counts as units only when the sheet has no other quantity column, because on most sheets it means units per pack.
  - **Cartons:** from a counted column like **Boxes** or "No. of cartons", or a labelled total ("Total cartons: 122"). Without those, it counts the different IDs in a Carton ID column, where "1-10" counts as 10. A counted column beats an ID column: a single tracking number in "Carton ID" doesn't count as 1 carton.
- **Counts in the email text** are also shown, like "Quantity: 122 cartons".
- **Reading the files:** Quiqi lists them through Freshdesk's own ticket data, using your login. It downloads them in the background and reads them inside the browser. Nothing is sent anywhere else.

### Gate pass check (FSL1 and EL_DXB only)
- A **Gate pass** box shows the booking's **Plate number, Courier name and Courier contact**, each with ✓ or why it isn't valid:
  - **Missing:** "Not provided yet" counts as missing.
  - **Placeholder:** TEST, N/A, `0000`, `12345`, `+971500000000`.
  - **Keyboard mash:** like `sfdtggdf`.
  - **Plate:** has more than 6 digits. Letters only (like "AD") is accepted for now.
  - **Contact:** not a UAE mobile or landline (`05…`, `04…`, `+971…`), or a foreign number starting with `+`.
- **Not checked:** other warehouses (DIP1, ES1, QZ1), and **Quiqup Collection** inbounds, because Quiqup's own driver collects.

### Automatic request email
- **When it runs:** Quiqi drafts by itself when the **packing list is missing**, the **gate pass details are missing or not valid**, or both. The draft starts about 2 seconds after the attachments are read.
- **What it does:**
  - Opens **Reply on the same ticket**.
  - Puts the client's Quiqdash login and ops contacts in **CC**, and removes the warehouse and Quiqup CCs Freshdesk adds.
  - Writes the request above your signature, with the ASN, slot and warehouse filled in. When both are missing, it's one email with two numbered parts.
  - **To** stays ffsupport@quiqup.com, because Freshdesk doesn't allow changing it on a reply.
- **What you see:** a popup flies out of the panel saying what's missing and that the email is being drafted. A coloured note in the panel shows the result.
- **What you do:** check the draft, edit it if needed, and click **Send**. Quiqi never sends.
- **When it skips:** a reply box is already open, the request was already sent on the ticket, or the client has no email in Salesforce.
- **Discarding:** to drop a draft, click the bin icon and confirm with **Yes**. Without the Yes, Freshdesk keeps the draft.
- **Turning it off:** untick "Draft the packing list request automatically" in the toolbar popup.

---

## Quiqdash orders (Last Mile and Fulfilment)

Open `business-ae-beta.quiqup.com/order/<id>` and the panel shows the order's client:

- **Client name** and who placed the order.
- **Quiqdash login** with **Copy** and **Open as client**. If a Quiqup staff member placed the order, Quiqi shows the account's main email instead, for fulfilment clients only.
- **AM.**
- **Cutoff:** same day · next day · 4-hour.
- **Linehaul:** Standard or Bespoke, plus any timing notes. If Salesforce has "Fulfillment" instead, Quiqi shows that rather than guessing.
- These cover **every client**, not only fulfilment: 4,861 accounts that ordered in the last 12 months.
- **Fulfilment clients** also get the warehouse, WH POC, BDM and Who to CC.
- "Not recorded" means the account isn't in the snapshot.

**How it reads the order:** Quiqdash loads the order's details in the background. `qd-hook.js` watches that answer and takes the account ID, brand name, the name and email of the person who placed the order, and the receiver's address (used only for KSA). It changes nothing on the page.

### Message courier

The **Message courier** button is under the client card, in the panel and in the toolbar popup. The courier's details are only on the order's Ops page, so from the normal order page the button goes there first.

1. Pick one of the 8 WhatsApp templates of the RIDER number (+97148714199). Quiqi fills in the order number, customer and address.
2. Add what's missing, such as the reason, check it, and click **Send**. **This sends it straight to the courier.** Freshchat does it in a hidden tab, so you stay on the order. It takes about 5 to 10 seconds.
3. The popup shows **Message sent!**, with **Call courier** next to it. If Quiqi can't confirm the message went out, it says so: check Freshchat before sending again.

- **Checks before sending:** the message is addressed to the courier's number, no blanks are left, and the properties below are set. If not, nothing is sent and the popup says why. Quiqi checks once more on the message as it leaves the browser.

- **Conversation properties:** Resolved, Rider, Need Help, Customer Support, Medium, with you as the agent. They go out together with the message. If it goes out without Resolved, Quiqi tells you.
- **The extra Freshchat tab:** it opens in the background with the popup to save time, and closes if you close the popup without sending.
- **Finding the courier:** by phone number, so the name in Freshchat can be different. The courier must already be a Freshchat contact.
- **If a template changes in WhatsApp,** Quiqi stops and says so. Update `TEMPLATES` in `courier-qd.js`.

### Call courier

The green **Call courier** button is next to **Send** in the courier popup. You don't need to pick a message. **It calls on one click.**

- Quiqi uses the Maqsam dialer you already have open, or opens one in a small window next to the order. Mute, hold and hang up there, and keep it open during the call.
- Calls always come from **97145490493**. If Maqsam doesn't offer that number, Quiqi doesn't call.
- If you're already on a call, Quiqi shows the dialer and doesn't start another.
- You must be signed in to Maqsam, with the microphone allowed.

---

## KSA receiver address (toolbar popup)

On a Quiqdash KSA order, click the Quiqi icon. The **KSA receiver address** box shows the receiver's name, city and code.

- **Search** (when the order has a national address code like `RNMA7803`): Quiqi asks Google for the code's results page in the background, with no new tab. It then shows the full address and where it came from.
- **Find national address** (when there's no code, but Address 1 has text): Quiqi searches the address text in up to 4 ways.
  - It only takes a code whose 4 digits match the address's **building number**.
  - When the address has no building number, it only takes a code from Google's map card.
- **Format** (English and Arabic results, Arabic digits converted):
  ```
  JFRA8084، 8084 هشام بن حجيرة، 3316, AR Rayaan District, Jeddah 23753
  ```
  That's the code, building and street, additional number, district, city, and the **postal code at the end**. "Saudi Arabia" is dropped.
- **Save to Address 1**, or **Save address + national address** after a reverse search:
  - One click, no confirm step, so check the address first.
  - It sends the same request as Quiqdash's Admin edit, using your own login.
  - It **replaces** Address 1. Address 2, apartment, town, country and map pin are sent back unchanged.
  - The popup shows the old Address 1, then the page reloads.
- **When it won't save:** the receiver's Edit is greyed out, or the order is In Transit, Out for delivery, Delivered, Cancelled or Returned. If Quiqdash refuses the change, the popup shows its answer.

**Tips:**
- After reloading Quiqi, refresh the order page once, so Quiqi can read the receiver's address.
- If Google asks you to prove you're not a robot, open the linked search, do the check, then click Search again.

---

## Data inside the extension

These lists are saved in the extension and refreshed by hand:

| File | What | Snapshot |
|---|---|---|
| `data.js` | 442 UAE fulfilment clients: names, emails, warehouse, status, Salesforce IDs | 7 Dec 2026 |
| `am-list.js` | Account manager for each fulfilment client | 9 Dec 2026 |
| `cutoffs.js` | AM, cutoff times and linehaul for 4,861 accounts | 14 Dec 2026 |
| `warehouses.js` | Warehouse partners, POCs, calls and emails | edit when a POC changes |

These files contain client contact details. **Keep them inside Quiqup.**

---

## Files

| File | What it does |
|---|---|
| `manifest.json` | Extension settings: which sites it runs on, and its permissions |
| `content.js` | Panel on Freshdesk tickets: reads the ticket text and redraws as it loads |
| `qd-hook.js` | Runs inside Quiqdash and passes the order's client details to Quiqi |
| `qd-content.js` | Panel on Quiqdash orders |
| `popup.html`, `popup.js` | Toolbar popup |
| `core.js` | Client matching, inbound email reading, gate pass check |
| `render.js` | Shared design, animations, loading states, client and order cards |
| `packing.js` | Packing list reader (`.xlsx` and `.csv`) |
| `draft-email.js` | Automatic request emails and the flying popup |
| `ksa-popup.js` | KSA address search, reverse search, format and save |
| `courier-qd.js` | Message courier on the order page: button, popup and the list of templates |
| `courier-fc.js` | Message courier in Freshchat: fills in the message, sends it and checks it was accepted |
| `courier-awake.js` | Keeps Freshchat working at normal speed while its tab is hidden |
| `courier-call.js` | Call courier in Maqsam's dialer: caller number, courier's number, Call |
| `courier-cover.js` | The cover shown over Freshchat while it's being filled in |
| `background.js` | Open as client, packing list file downloads, filling in the reply draft, and opening Freshchat for Message courier |
| `data.js`, `am-list.js`, `cutoffs.js`, `warehouses.js` | Saved data (see above) |
| `icons/` | Toolbar icons |

---

## Known limits

- On Freshdesk, the client list covers **UAE fulfilment clients** only. Last Mile clients are recognised on Quiqdash orders.
- **PDF** packing lists are not read.
- **KSA:**
  - Google gives no code for an address without a building number, or for a map pin alone.
  - Quiqdash ignores a separate postal code, so it stays in Address 1.
  - Saving the national address after a reverse search isn't confirmed on a real order yet.
- **Page changes:** if Freshdesk, Freshchat or Quiqdash change their pages, a feature may stop working until Quiqi is updated.
