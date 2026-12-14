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

Chrome will say Quiqi can read and change data on freshdesk.com sites and on business-ae-beta.quiqup.com. Freshdesk is how it reads the ticket text: it only reads, and only when you open a ticket or click the icon. On Quiqdash it shows the panel on order pages and is used when you click **Open as client**.

If Developer mode or Load unpacked is greyed out, company Chrome settings block unpacked extensions, and IT would need to allow it.

To update after a change: go to `chrome://extensions` and click the reload icon on Quiqi, then reload the Freshdesk tab.

## What it does

**Client match (Step 1)**
- Finds every email address in the ticket text and skips Quiqup and Freshdesk addresses.
- An exact email match beats a domain match. Gmail, Hotmail and similar domains never match by domain.
- If an exact match exists, other clients on the same domain are listed underneath as a one-line hint.
- An ASN anywhere in the ticket (like `001P400000bpEDTIA2-261207-001`) also identifies the client, because it starts with the client's Salesforce Account ID. This covers emails Quiqup sends itself, such as "Inbound Completed", which have no client email.
- Also reads the requester's email from Freshdesk's **Contact info** box, and skips the right-hand widgets such as **Recent timeline**, which list the requester's other tickets.

**Quiqdash login**
- The client's main email from the Salesforce account (the Email field). It's the Quiqdash login email for nearly every client. **Copy** copies it.
- The "Matched on" line at the bottom says which kind of email in the ticket was recognised:
  - **the Quiqdash login**: the sender used the account's login email.
  - **ops contact**: one of the ops contact emails listed on the account (Ops POC Email in Salesforce).
  - **client contact**: another contact email on the account.
  - **email domain**: no exact email matched, only the domain (like @hilal.cc).

**Open as client (v0.8)**
- The button under the Quiqdash login logs you in as that client in a small **private (incognito) window**. Your own Quiqdash login in normal Chrome stays as it is.
- Close the private window to log the client out.
- How it works: it makes the same request as Quiqdash's Impersonate page (`/api/generate-actor-token`), using your own Quiqdash login. The Impersonate page then signs you out; Quiqi doesn't, and opens the client link in the private window instead.
- You need to be logged in to Quiqdash (`business-ae-beta.quiqup.com`) as yourself. If no Quiqdash tab is open, Quiqi opens one in the background.
- One client at a time: opening another client closes the previous private window.
- If Chrome blocks the private window, go to `chrome://extensions`, open Quiqi's **Details** and turn on **Allow in Incognito**.
- If the Quiqdash team changes that request, the button will stop working until Quiqi is updated.

**On Quiqdash order pages (v0.9)**
- Open any order in Quiqdash (`business-ae-beta.quiqup.com/order/<id>`) and the Quiqi panel shows the order's client: name, who placed the order, their Quiqdash login email (with **Copy** and **Open as client**), and for fulfilment clients also the warehouse, WH POC, AM and BDM.
- Works for every client, not only fulfilment: it reads the client from the order itself.
- The email comes from the order's data: the Quiqdash user who placed the order. If a Quiqup staff member placed it, Quiqi uses the account's main email instead (fulfilment clients only).
- How it reads it: Quiqdash loads the order's details in the background; Quiqi watches that one answer (`qd-hook.js`) and takes four fields: account ID, brand name, and the name and email of the user who placed the order. It changes nothing on the page and sends nothing elsewhere. It also keeps the receiver's current address from that answer, used only when you click the KSA box's **Save to Address 1**.

**Minimise is remembered (v0.9.3)**
- Click **–** to shrink the panel to a small purple square. It stays small on every ticket and order, in every tab, until you click the square to open it again.
- The square shows a small number when Quiqi has found a client, so you know when it's worth opening.

**Who to CC (v0.12)**
- At the bottom of the client card (Freshdesk and Quiqdash orders), a closed **Who to CC (n)** line. Click it to open.
- **Client:** the Quiqdash login and the ops contact emails from Salesforce. **Warehouse:** the warehouse's emails from the Partner Facility POCs sheet.
- Each email has **Copy**; **Copy all** copies the group separated by "; ", ready to paste in the CC box.

**Draft email when the packing list is missing (v0.12)**
- On an Inbound Booked ticket with no packing list attached, the packing list box shows **✉ Draft reply to client**.
- It opens **Reply on the same ticket** (same thread) and fills it in behind a "Quiqi is drafting the reply…" card, so you only see the finished reply:
  - **CC:** the client's Quiqdash login email and ops contact emails (from Salesforce). The CCs Freshdesk adds by default (warehouse and Quiqup addresses) are removed.
  - **To:** Freshdesk doesn't allow changing it on a reply. On Inbound Booked tickets it stays ffsupport@quiqup.com.
  - **Message:** asks for the packing list (SKUs and quantities, number of cartons, number of pallets). It replaces the "Hi Partner," greeting and sits above your signature.
- **Quiqi never sends it.** Check it, edit if needed, and click **Send** yourself. To drop it, use the bin icon next to Send.
- A PDF or other file counts as a packing list being there, so the button doesn't show. PDFs aren't read yet: open them to check.

**Packing list: cartons and pallets (v0.12)**
- On a Freshdesk ticket about an inbound (ASN, packing list, cartons, pallets or gate pass in the text), the panel shows a **Packing list** box.
- It reads the packing list attached to the ticket or its replies (any spreadsheet the client sends). Quiqup's own ASN sheet and commercial invoice are skipped. For each file it shows the number of **boxes** (cartons) and **pallets**, and how it found them: a labelled total ("Total cartons: 122"), the sum of a column ("No. of cartons"), or the number of different values in an ID column ("Carton No", where "1-10" counts as 10). It also shows the SKU lines and total units.
- It also shows counts written in the emails themselves, like "Quantity: 122 cartons".
- Reads .xlsx and .csv; old .xls files and PDFs are listed but not read yet.
- **Template check: not set up yet.** Once the packing list template is added (`TEMPLATE` at the top of `packing.js`), Quiqi will say whether the client's file follows it. It never emails the client.
- How it reads the files: Freshdesk's own ticket data (with your Freshdesk login) lists the attachments, and Quiqi downloads each file (up to 5 MB) and reads it inside the browser. Nothing is sent anywhere else.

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

**KSA receiver address (separate part, v0.10)**
- For KSA orders where the receiver's address is only a national address code (4 letters + 4 numbers, like `EDPC4520`).
- Open the order in Quiqdash and click the Quiqi icon. The **KSA receiver address** box shows the receiver's name, city and code.
- Click **Search** and wait a few seconds. Quiqi asks Google for the results page of the code (no tab or window opens), reads the full address and shows it.
- The box says where the address came from (Google's map card or a website such as Yandex Maps). Check it matches the order.
- **Save to Address 1** (v0.11): the only button under the address. One click saves; there's no confirm step, so check the address first. No form opens. Quiqi sends the same request Quiqdash's Admin edit sends when you save the receiver address, with your own Quiqdash sign-in. Whatever was in the receiver's Address 1 is **replaced** by the new address; Address 2, apartment, town, country and map pin are sent back unchanged. The popup says what Address 1 was before, then the order page reloads to show the new one. Works on the normal order link and on `/ops`.
- Quiqi refuses, and changes nothing, when the receiver's Edit is greyed out on `/ops` or the order is In Transit, Out for delivery, Delivered, Cancelled or Returned. If Quiqdash refuses the change, the popup shows its answer.
- After reloading Quiqi, reload the order page once: Quiqi reads the receiver's current address as the page loads.
- There's no Copy button any more; the address text can still be selected and copied by hand.
- The box now also works on `/ops` pages and while an edit form is open.
- If Google asks you to prove you're not a robot, the box links to the search: open it, do the check, then click Search again.
- If Google has no address for the code, the box says so and links to the search.
- Free, no key needed. It lives in its own files and doesn't touch the client lookup.

## Limits of this demo

- **The client list is a snapshot** from Metabase ("FF Salesforce accounts"), taken 7 Dec 2026: 442 UAE fulfilment accounts (Live, Onboarding and Churned). It won't know about clients added after that date.
- **It reads whatever text is on the page.** If Freshdesk shows other tickets or contacts on the same screen, it can pick up their emails too. Use **Scan selection** (select the email text, then click the button) to check just that part.
- KSA clients are not included (the KSA address box only reads the order's receiver).
- The KSA address comes from public Google results, so some codes won't be found and a web result can be wrong: always check it.

## Files

| File | What it is |
|---|---|
| `manifest.json` | Extension settings (runs on `*.freshdesk.com`; reads Google results only for the KSA address search) |
| `content.js` | The panel on Freshdesk pages |
| `popup.html`, `popup.js` | The paste-and-check window |
| `core.js` | Client matching and inbound email reading |
| `qd-hook.js`, `qd-content.js` | The panel on Quiqdash order pages |
| `background.js` | "Open as client": gets the impersonation link and opens the private window |
| `ksa-popup.js` | KSA receiver address box and its Google lookup (separate from the rest) |
| `render.js` | Shared look of the results |
| `am-list.js` | Account manager for each fulfilment client (511 accounts, 9 Dec 2026) |
| `warehouses.js` | Warehouse POC list (partner, address, calls, emails, notes) |
| `data.js` | Client snapshot. It contains client contact emails, so don't share it outside Quiqup |
| `icons/` | Toolbar icons |
