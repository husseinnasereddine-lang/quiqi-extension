# Quiqi •ᴗ•

**A Chrome extension that helps Quiqup's support team on Freshdesk tickets and Quiqdash orders, for Last Mile, Fulfilment and KSA.**

Quiqi reads the ticket or order you already have open, shows who the client is and what's missing, and prepares the next step for you. Emails are only **drafted**: you send them yourself. A WhatsApp message goes to a courier only when you click **Send** in Quiqi, and it changes an order only when you click a Save button.

> Version **0.23.0** · Internal tool for Quiqup staff · Private repository: it contains client data.

---

## Who it's for

| Team | Where it helps | What you get |
|---|---|---|
| 🚚 **Last Mile** | Quiqdash order pages | The client of the order, their Quiqdash login, **Open as client**, the **AM**, **cutoff times** and **linehaul** for every client that ordered in the last 12 months. |
| 📦 **Fulfilment** | Freshdesk tickets and Quiqdash orders | Client card, warehouse and POC, **Who to CC**, inbound details for the FF tracker, a **packing list reader**, a **gate pass check** (FSL and EL), and **automatic request emails** when something is missing. |
| 🇸🇦 **KSA** | Quiqdash KSA orders (toolbar popup) | Turns a national address code into a full address, or finds the code from the address text, then saves it to **Address 1** in one click. |

---

## Features

### 🚚 Last Mile: Quiqdash orders

Open any order at `business-ae-beta.quiqup.com/order/<id>` and the Quiqi panel appears in the bottom-right corner. The toolbar popup shows the same card.

- **Client of the order**, read from Quiqdash's own order data, so it works for every client.
- **Quiqdash login** with **Copy**, plus **Open as client**: logs you in as the client in a private window, without touching your own login.
- **AM** (account manager from Salesforce).
- **Cutoff times**: same day, next day and 4-hour.
- **Linehaul**: Standard or Bespoke, with any timing notes from Salesforce.
- Covers **4,861 accounts**: every account that ordered in the last 12 months, plus all fulfilment clients.

**Message courier**
- A **Message courier** button under the client card, with the courier's name. It opens a popup with the RIDER number's WhatsApp templates.
- Pick a template and Quiqi fills in the order number, customer and address. You type only what the order doesn't say, such as the reason.
- **Send** in the popup **sends it straight to the courier** on WhatsApp from the RIDER number, through Freshchat in a hidden tab. You stay on the order.
- Sets the conversation to Resolved, Rider, Need Help, Customer Support, Medium, with you as the agent. These go out together with the message.
- The popup then shows **Message sent!**, so you can call next.
- **Call courier**, next to Send, opens the Maqsam dialer and calls the courier from 97145490493. You control the call in the dialer.

### 📦 Fulfilment: Freshdesk tickets

Open a ticket on Freshdesk and the panel shows:

- **Client match** from the sender's email (exact email first, then domain) or from the **ASN**, which starts with the client's Salesforce Account ID.
- **Client card**: status, warehouse, warehouse POC, Quiqdash login (with Copy and **Open as client**), AM, BDM and a Salesforce link.
- **Who to CC**: the client's emails and the warehouse's emails, each with **Copy**, plus **Copy all** ready to paste.
- **Inbound details** from "Inbound Booked" emails: ASN, slot, warehouse, SKUs and units, with **Copy row** for the FF tracker.
- **Packing list reader**: reads the client's `.xlsx` or `.csv` and shows **SKUs, units, cartons and pallets**.
  - Recognises column names like Qty, Packed Qty, Pack Qty, Boxes, Carton ID and ranges like `1-10`.
  - Invoices and Quiqup's own ASN sheet are hidden.
  - Says **Not provided** when cartons and pallets are missing.
- **Gate pass check** (**FSL1 and EL_DXB only**): checks the booking's **plate number, courier name and courier contact**.
  - Each shows ✓, or why it isn't valid: missing, a placeholder like `TEST`, `0000` or `12345`, keyboard mash, or not a real phone number.
  - Quiqup Collection inbounds are skipped, because Quiqup's own driver collects.

**Automatic request emails**
- When the **packing list is missing**, the **gate pass details are missing or invalid**, or both, Quiqi opens **Reply** on the ticket by itself.
- It puts the client's emails in CC and writes one clear request. When both are missing, the request has two numbered parts.
- An animated popup flies out of the panel to say what's happening.
- **You only check it and click Send.** Quiqi never sends anything.
- It skips tickets where the request was already sent, or where a reply is already open.
- There's an on/off switch in the toolbar popup.

### 🇸🇦 KSA: receiver address

On a Quiqdash KSA order, click the Quiqi icon in the toolbar.

- **Search by code**: with a national address code like `RNMA7803`, Quiqi gets the full address from Google.
- **Find national address**: when there's no code but Address 1 has text, Quiqi searches that text and finds the code. The code must match the address's building number.
- **One clean format**, from English or Arabic results, with Arabic digits converted:
  ```
  JFRA8084، 8084 هشام بن حجيرة، 3316, AR Rayaan District, Jeddah 23753
  ```
  That's code, building and street, additional number, district, city, and the postal code at the end. "Saudi Arabia" is dropped.
- **Save to Address 1** in one click, using the same request as Quiqdash's own Admin edit. It refuses when Quiqdash doesn't allow editing, for example when the order is In Transit, and shows what Address 1 was before.

### ✨ Design

- Animated panel: it pops out of the corner, cards slide in, and Quiqi's face blinks and looks around while reading.
- Shows **"Reading this ticket…"** while a page loads, instead of a wrong "Not a known client".
- **Minimise** to a small bobbing button. The choice is remembered across tabs.
- Respects your computer's **reduced motion** setting.

---

## Install

1. Download or clone this repository.
2. In Chrome, go to `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the **`quiqi-extension`** folder.
4. Pin **Quiqi** from the puzzle-piece icon in the toolbar.
5. Open a Freshdesk ticket or a Quiqdash order. The panel appears after a second.

**To update:** pull the latest code, click reload on Quiqi in `chrome://extensions`, then refresh the tab.

If **Load unpacked** is greyed out, company Chrome settings block unpacked extensions, and IT needs to allow it. For **Open as client**, turn on **Allow in Incognito** in Quiqi's Details.

---

## Safety and privacy

- **Never sends email.** Every reply is a draft that you send yourself.
- **Messages or calls a courier only when you click Send or Call courier.** Both happen on that one click.
- **Changes a Freshchat conversation only after you send a courier message from Quiqi**: it marks that conversation Resolved and fills its properties.
- **Changes an order only when you click Save.** Today that's only Save to Address 1 for KSA orders.
- **Uses your own logins** for Freshdesk, Freshchat, Maqsam and Quiqdash. It needs no API keys.
- **Works only with:** `*.freshdesk.com`, `business-ae-beta.quiqup.com`, Freshchat (`quiqup-org.myfreshworks.com`, for courier messages), Maqsam (`portal.mq.maqsam.com`, for courier calls) and Google search (for KSA addresses).
- **Contains client data:** names, emails, Salesforce IDs and AMs, in `data.js`, `am-list.js` and `cutoffs.js`. Keep this repository private and inside Quiqup.

---

## Data snapshots

Quiqi uses lists saved inside the extension, which are refreshed by hand:

| File | What | Last refreshed |
|---|---|---|
| `data.js` | 442 UAE fulfilment clients (Live, Onboarding, Churned) | 7 Dec 2026 |
| `am-list.js` | Account manager for each fulfilment client | 9 Dec 2026 |
| `cutoffs.js` | AM, cutoff times and linehaul for 4,861 accounts | 14 Dec 2026 |
| `warehouses.js` | Warehouse POCs and emails (Partner Facility POCs sheet) | edit when a POC changes |

A client added or changed in Salesforce after these dates won't show the change until the file is refreshed.

---

## Project files

| Path | What |
|---|---|
| `quiqi-extension/` | The Chrome extension (load this folder) |
| `quiqi-extension/content.js` | Panel on Freshdesk tickets |
| `quiqi-extension/qd-hook.js`, `qd-content.js` | Panel on Quiqdash orders |
| `quiqi-extension/popup.html`, `popup.js` | Toolbar popup |
| `quiqi-extension/core.js` | Client matching, inbound email reading, gate pass check |
| `quiqi-extension/packing.js` | Packing list reader |
| `quiqi-extension/draft-email.js` | Automatic request emails and the popup animation |
| `quiqi-extension/ksa-popup.js` | KSA address search, reverse search, format and save |
| `quiqi-extension/render.js` | Shared design, animations and loading states |
| `quiqi-extension/background.js` | Open as client, packing list file downloads, and filling in the reply draft |
| `PROGRESS.md` | Build log: every version, what was tested and what's next |
| `fulfillment-support-extension-plan.md` | The original plan |

---

## Known limits

- The client list on Freshdesk covers **UAE fulfilment clients**. Last Mile clients are recognised on Quiqdash orders, not on Freshdesk tickets.
- **PDF packing lists** are listed but not read.
- **KSA:** Google gives no national address code for an address without a building number, or for a map pin alone. Quiqdash ignores a separate postal code field, so the postal code stays in Address 1.
- If Quiqdash or Freshdesk change their pages, a feature may stop working until Quiqi is updated.
