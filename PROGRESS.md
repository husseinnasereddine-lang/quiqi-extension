# Fulfilment Support Extension: Progress

Last updated: 10 Dec 2026
Owner: Hussein Nasereddine

## Where things stand

The demo Chrome extension **Quiqi** (folder `quiqi-extension`, version 0.11.0) works for personal testing on Freshdesk. Hussein confirmed v0.7.1 works on 9 Dec; v0.8 (Open as client) and v0.9 (Quiqdash order panel) were confirmed working by Hussein on 9 Dec; so was v0.9.1 (popup on order pages). The KSA receiver address box (v0.10 to v0.10.2) was confirmed working by Hussein on 10 Dec. v0.9.3 (minimise remembered) and v0.9.4 (client from any ASN) were tested in Chrome on ticket 553493 on 11 Dec. It reads the open ticket and shows:
- the client, with status, warehouse, warehouse POC name, Quiqdash login email, account manager (AM), BDM and platform, plus which kind of email in the ticket matched (login, ops contact or domain)
- the inbound details from "Inbound Booked" emails

Order ID extraction was removed in v0.7.

On Quiqdash KSA orders, the popup also has a separate **KSA receiver address** box (v0.10): it reads the receiver's national address code and, on Search, gets the full address from Google, ready to copy. Since v0.11 **Save to Address 1** replaces the receiver's Address 1 with it in one click (no confirm step, no Copy button), with no form opening.

Pushing to the FF tracker sheet is not connected yet. The folder is now tracked with Git, on this computer only.

## Done

| Date | What | Notes |
|---|---|---|
| 7 Dec | List of active fulfilment clients | `Active Fulfilment Clients 2026-12-07.xlsx`: 226 Live (207 UAE, 19 KSA). From Metabase "FF Salesforce accounts". Also saved as a Claude Sheet. |
| 7 Dec | Warehouse coverage check | UAE warehouses DIP1 (65), FSL1/DWC (60), EL_DXB (30), ES1 (23), QZ1 (9). 20 live UAE clients have no warehouse in Salesforce, left blank on purpose. |
| 7 Dec | Project plan | `fulfillment-support-extension-plan.md` |
| 7 Dec | Freshdesk access check | API key disabled, no Custom apps section, so a Freshdesk app isn't possible for now. Went with a Chrome extension (no key or admin needed). |
| 7 Dec | Quiqi v0.1: client match + order IDs | Panel on Freshdesk ticket pages. Matches the sender by exact email, then by domain. Finds Quiqup order IDs (8 digits) and partner order IDs (usually 7 digits). Ignores phone numbers, amounts and invoice numbers. |
| 7 Dec | Quiqi v0.2: reads the page automatically | Clicking the icon reads the open ticket, no pasting. If text is selected, it reads only the selection. |
| 7 Dec | Quiqi v0.2.1: fix for "couldn't read" | Second way to read the page through the panel, support for `freshworks.com` addresses, and the error reason shown in the popup. Confirmed working by Hussein. |
| 7 Dec | Quiqi v0.3: order IDs open in the OMS | Click an ID to open `https://business-ae-beta.quiqup.com/order/<id>`. Separate Copy button. |
| 7 Dec | Quiqi v0.4: inbound detection | Recognises "Inbound Booked" emails, for example ticket 540724 (Healix LLC). Fills FF tracker columns A–F, H and J. Finds the client from the ASN, which starts with the Salesforce Account ID. **Copy row** pastes A to J with G and I left blank. |
| 9 Dec | Git set up | Git 2.56.1 installed. The folder is a local Git repository, with no GitHub link. Each change is saved as a commit. |
| 9 Dec | Quiqi v0.5: warehouse POC | One **WH POC** line on the client card, showing the POC name only: ES1 Ramesh, DIP1 Sukesh and Alvin, FSL1 Ramesh, EL_DXB Tasleem, QZ1 Waseem. From the "Partner Facility POCs" sheet, saved in `quiqi-extension/warehouses.js`. Uses the client's warehouse in Salesforce, or the inbound email's warehouse if Salesforce has none. A full contact card (address, emails, gate pass notes) was tried and dropped: Hussein wants the name only. No map links. Confirmed working by Hussein. |
| 9 Dec | Client card cleanup | Removed the "POC email" row. Those were the client's own contact emails from Salesforce, not warehouse POCs. Quiqi still uses them in the background to recognise the sender. |
| 9 Dec | Quiqdash login email research | The Salesforce account "Email" field (`email_c`) is the Quiqdash login email for nearly every fulfilment client. Checked against the Quiqdash user table `l1_core.core_users`: same email for all but about 13 clients. That table stopped updating on 1 Oct 2026. Not added to Quiqi yet. |
| 9 Dec | Quiqi v0.6: account manager | New `quiqi-extension/am-list.js`: the AM (Salesforce account owner, full name) for all 511 fulfilment accounts, from Metabase (`l1_crm.sf_accounts` + `l1_crm.sf_users`, same as question 460 "CS - Client Salesforce Details"). Slack (#fulfillment-cs-am) confirms the account owner is the AM. The client card shows **AM**. The old "Owner" line was really the BDM (from question 461) and is now labelled **BDM**. Confirmed working by Hussein. |
| 9 Dec | Healix warehouse set to EL | Hussein confirmed Healix LLC is at Emirates Logistics (EL_DXB). Salesforce has no warehouse for it, so it was set by hand in `quiqi-extension/data.js` (noted at the top of the file). Quiqi now shows Warehouse: Emirates Logistics (3PL) and WH POC: Tasleem. **Salesforce itself still needs updating.** Confirmed working by Hussein. |
| 9 Dec | Quiqi v0.7: client email, no order IDs | The client card shows **Client email**: the client's main email from Salesforce (the Email field), with a Copy button. Hussein found these emails accurate. It's the Quiqdash login email for nearly every client. **Order ID extraction removed**: Hussein judged it not useful enough. The Order IDs section, its links to the order system and the order rules in `core.js` are gone. Tested on sample text: Healix, Fred Perry and Longchamp show their emails, and an email mentioning an order number shows no order IDs. Confirmed working by Hussein. |
| 9 Dec | Quiqi v0.7.1: which email is the Quiqdash login | The "Client email" line is now **Quiqdash login**. The "Matched on" line says what kind of email in the ticket was recognised: the Quiqdash login, an ops contact, another client contact, or just the email domain. Prompted by Mohamed Hilal Group: the ticket came from ops contact procopio.bigtas@hilal.cc, while the login is ahmedromel@gmail.com. Confirmed working by Hussein. |
| 9 Dec | Quiqi v0.8: Open as client | **Pain point:** to impersonate a client, support had to log out, log in as the client, then log out and back in as themselves. **Finding:** Quiqdash's Impersonate page (`/impersonate`) asks `/api/generate-actor-token` for a one-time Clerk login link for the client, then signs the agent out on purpose before opening it. The sign-out is what causes the repeated logins. **Built:** an **Open as client** button under the Quiqdash login on the client card. It makes the same request with the agent's own Quiqdash login, does not sign them out, and opens the link in a small private (incognito) window. Closing that window logs the client out. One client at a time. New file `quiqi-extension/background.js`; Quiqi now also asks for access to business-ae-beta.quiqup.com. **Not yet tested in Chrome.** Only the button and its message were tested on a sample page. |
| 9 Dec | Quiqi v0.9: panel on Quiqdash order pages | Hussein asked for Quiqi on order pages like `business-ae-beta.quiqup.com/order/27943896`, to impersonate straight from an order. The page itself doesn't show the client's email, but the order details Quiqdash loads (orders-api `orderDetailsQuery`) include the client's Salesforce account ID, brand name, and the name and email of the Quiqdash user who placed the order. For order 27943896 that user is the client's own (a thegcco.com address), so it's the right email to impersonate. Quiqi now watches that answer (`qd-hook.js`) and shows a panel (`qd-content.js`): client name, who placed the order, the Quiqdash login with Copy and **Open as client**, plus warehouse, WH POC, AM and BDM for fulfilment clients. Works for non-fulfilment clients too (The Goods Collective isn't in the fulfilment list). If Quiqup staff placed the order, it falls back to the account's main email. **Tested:** the watcher picked up order 27943896 correctly in Quiqdash, and the panel showed correctly on sample orders. **Not tested in Chrome yet.** The Open as client button error from v0.8 is still being looked into. **Update:** Hussein confirmed the order panel and Open as client both work in Chrome. |
| 9 Dec | Quiqi v0.9.1: toolbar popup on Quiqdash orders | Clicking the Quiqi icon on a Quiqdash order page said "No known client on this page", because the popup only reads page text and the client's email isn't in it. The popup now asks the order panel for the order's client and shows the same card, with Open as client. Confirmed working by Hussein. |
| 9 Dec | Quiqi v0.9.2: reads Freshdesk's Contact info box | Ticket 552602 (The Dungeon FF) showed "Unknown sender". The email body had no client email, and the requester's email (`fulfillment@thedungeon.ae`) is only in Freshdesk's **Contact info** box. That box is a sealed-off web component (shadow DOM), so normal page reading skipped it. Quiqi (panel and popup) now also reads inside the Contact info box, and re-checks every 3 seconds because the box loads late. Checked on ticket 552602 in Chrome: the new reading finds `fulfillment@thedungeon.ae` and nothing else. After reloading Quiqi, the panel on ticket 552602 shows The Dungeon FF (Live, Quiqup DIP, AM Lejla Nicevic, matched on the Quiqdash login). It can take a few seconds after the page opens, because the Contact info box loads late. |
| 9 Dec | Ella cosmetics warehouse set to EL | Hussein confirmed Ella cosmetics (Live) is at Emirates Logistics (EL_DXB). Salesforce has no warehouse for it, so it was set by hand in `quiqi-extension/data.js`, like Healix. Quiqi now shows Warehouse: Emirates Logistics (3PL) and WH POC: Tasleem. **Salesforce itself still needs updating.** |
| 10 Dec | Quiqi v0.9.3: minimise is remembered | Hussein asked for the bottom-right panel to remember when he minimises it. Clicking **–** now saves that choice in Chrome (`chrome.storage.local`), shared by Freshdesk and Quiqdash pages and all tabs: the panel stays a small purple square on every ticket and order until it is opened again. The square shows a small number when a client is found (on Quiqdash order pages it always shows 1). Checked the save-and-share logic on a test page; **Seen working in Chrome on 11 Dec**: ticket 553493 opened with the panel already minimised to the square, showing 1. |
| 10 Dec | Quiqi v0.9.4: finds the client from any ASN | Ticket 553088 ("Inbound Completed - 001P400000bpEDTIA2-261207-001") showed no client. It's an email Quiqup sends itself (from ffsupport@quiqup.com), so there's no client email, and Quiqi only read ASNs from "Inbound Booked" emails (after an "ASN ID:" label). Quiqi now finds an ASN anywhere in the ticket and looks up the client from the Salesforce ID it starts with: here NARINS BEAUTY TRADING L.L.C (Live, Quiqup DIP). It also now **leaves out Freshdesk's right-hand widgets** such as "Recent timeline": on this ticket the timeline listed another client's ASN (Maison 7 DXB's), which would have shown the wrong client. Tested on sample text for Inbound Completed, Inbound Booked and a normal client email, and checked on ticket 553088 in Chrome that only its own ASN remains once the timeline is left out. **Tested in Chrome on 11 Dec** on ticket 553493 ("Re: Inbound Completed - 001P400000kGfzBIAS-261204-001", no client email in the ticket text): the panel showed Beech Undies LLC (Live, Emirates Logistics, WH POC Tasleem, AM Michelle Vaz, BDM Tim), the client the ASN starts with. The Contact info email (admin@beechundies.com) pointed to the same client, so only one card showed. The Recent timeline was left out of what Quiqi read. |
| 10 Dec | Quiqi v0.10: KSA receiver address lookup (separate part) | Built for a colleague who fixes KSA orders whose address is only a national address code. In the Quiqi popup on a Quiqdash order, a new **KSA receiver address** box shows the receiver's national address code (from the order's Receiver Info, e.g. EDPC4520). **Search** opens a Google search for the code in a tab behind the current one, reads the full address (Google's map card first, otherwise the first web result with the code and a postal code), closes the tab and shows the address with a **Copy** button and where it came from. If Google asks for a robot check, the tab is brought forward for the agent to do it; Quiqi never answers it. Free, no API key. Kept in its own files (`ksa-popup.js`, `ksa-background.js`); the rest of Quiqi is unchanged apart from loading them and the new Google permission. Tested on order 27948453 (reads EDPC4520) and on Google results for EDPC4520 (map card: "4520 Al Mughira Ibn Al Akhnas, EDPC4520, 7445، حي احد، Dammam 32263, Saudi Arabia") and RNMA7803 (Yandex web result: "Ibn Majah Street, RNMA7803, Al Mishael District, Riyadh, 14327"). Hussein confirmed it works in Chrome on 10 Dec. |
| 10 Dec | Quiqi v0.10.1: KSA lookup without opening a tab | Hussein confirmed v0.10 works but didn't want to see the Google tab. The popup now requests Google's results page directly and reads the address from it, so no tab or window opens. `ksa-background.js` was removed (the lookup is all in `ksa-popup.js`). Checked on Google's results page for EDPC4520 (map card) and RNMA7803 (Yandex web result): both addresses are in the page Google sends back. Confirmed working in Chrome by Hussein on 10 Dec. |
| 10 Dec | Quiqi v0.10.2: KSA map cards that show only the code | QBJB6968 gave no address. Google's map card showed the code on its own line, then "2337, As Sadah, Buraydah 52347, Saudi Arabia" without the code, and Quiqi expected the code inside the address line. Quiqi now takes the map card's line with the postal code, and adds the code in front if it's missing: "QBJB6968, 2337, As Sadah, Buraydah 52347, Saudi Arabia". Checked on Google's live results for QBJB6968, EDPC4520 and RNMA7803 (all three give the right address). Hussein confirmed v0.10.1 (no tab) and v0.10.2 work in Chrome on 10 Dec. |
| 11 Dec | Fraeya Garments Trading FZCO warehouse set to EL | Hussein confirmed Fraeya Garments Trading FZCO (Live) is at Emirates Logistics (EL_DXB). Salesforce has no warehouse for it, so it was set by hand in `quiqi-extension/data.js`, like Healix and Ella cosmetics. Quiqi now shows Warehouse: Emirates Logistics (3PL) and WH POC: Tasleem. **Salesforce itself still needs updating.** |
| 13 Dec | Combo demo deleted | The untracked `cs-ops-escalations-demo` mock-up (Order action + Escalation in one popup) was deleted at Hussein's request. |
| 13 Dec | Quiqi v0.11.0: Save to Address 1 (KSA) | Hussein asked for the fetched KSA address to go into the receiver's Address 1 without opening any form, on the normal order link or `/ops`. Checked both: on an In Transit order (27691266) both pages are read-only and Edit / Admin edit are greyed out. On a Pending order (27981101, Address 1 = EMMA9147) normal page **Actions > Edit** and `/ops` receiver **Edit** (Admin edit, Receiver tab) both have a receiver Address 1 box (`destination.address.address1`) that Quiqi can fill so Quiqdash's form keeps the text (tested, then put back and cancelled; nothing saved). A first version that drove Quiqdash's edit form was dropped: Hussein didn't want to see any form. **Save to Address 1** (two clicks: click, then click again to confirm) now sends the same request Admin edit sends: `PUT https://platform-api.quiqup.com/quiqdash/orders/waypoints/{order}` with the agent's own Quiqdash sign-in (Clerk token, template "default"), body `address1` (the new address, replacing the old one completely), `address2`, `apartment_number`, `town`, `country`, `coordinates` (current values from the order, unchanged), `pin_check_type: oms_update`, `waypoint_type: destination`. Current values come from the order details Quiqdash loads (`qd-hook.js` now keeps the receiver's address). Refuses when the receiver's Edit is greyed out on `/ops` or the status is In Transit / Out for delivery / Delivered / Cancelled / Returned. On success it shows the old Address 1 and reloads the order. The receiver reader now also works on `/ops` and with an edit form open. Checked without writing: the API address and sign-in exist on the page, and the status check reads "In Transit" on 27691266. **The save was built but never sent, as Hussein asked: he will test it.** Unknowns for that test: the exact field names in the order details answer (Quiqi tries `destination.address.*` then `destination.*`), whether `town` is filled there, and whether the API accepts agents who aren't admins. Hussein then confirmed it works on a real order (13 Dec). |
| 13 Dec | Mock Quiqdash built, then deleted | A local mock Quiqdash (`quiqdash-demo/`) was built to test Save to Address 1 freely, then deleted the same day at Hussein's request, along with Quiqi's `localhost:8787` permissions. |
| 13 Dec | Save to Address 1: one click | Hussein asked for one button after Search. The confirm click and the Copy address button were removed: **Save to Address 1** is now the only button and saves on the first click. Not yet tried in Chrome. |

### Account managers of live fulfilment clients (9 Dec 2026)

227 live clients (208 UAE, 19 KSA), not counting one test account and one warehouse sub-account. Source: Metabase, raw tables nobody has checked yet.

| AM | Live clients |
|---|---|
| Tatiana Zouein | 93 (41%) |
| Lejla Nicevic | 39 |
| Michelle Vaz | 25 |
| Rajab Elali | 21 |
| Maha H Raees | 14 |
| Nayla Fadlallah | 11 (all KSA) |
| None assigned ("Team Infra", self-signup) | 9 |
| Khushpreet Kaur | 7 |
| Karishma Iyer, Houssam Alameddine, Beth Carter, Tim Linssen | 8 together |

- Many of Tatiana's accounts are likely run by Customer Support, not her personally. In October Houssam handed his self-signup accounts to support, and he's the BDM on 28 of her 93.
- The AM and the BDM are different people for 172 of the 227 live clients.

**AM vs BDM:**
- **AM (account manager)** is the account owner in Salesforce: the person looking after the client now.
- **BDM (business development manager)** is the salesperson who signed the client (Salesforce field `bdm_c`). They usually stop handling the client once it's live.

## FF tracker mapping (as built)

| Col | Header | Value |
|---|---|---|
| A | New Client | "Yes" if the client is Onboarding in Salesforce, else "No" *(to confirm)* |
| B | Client Name | Salesforce name (from the ASN) |
| C | Status Update | "Scheduled" |
| D | ASN ID | From the email |
| E | # Of SKUs | Expected SKUs |
| F | # Of Units | Expected Quantity |
| G | Priority # | left blank |
| H | Inbound Booked Date | Scheduled date, Dubai time, DD/MM/YYYY *(to confirm)* |
| I | Inbound Received Date | left blank |
| J | Inbound Expected Completion Date | H + 3 days |

## Next steps

1. **Connect the FF tracker** so the **Add to FF tracker** button works:
   - Confirm the FF tracker is a Google Sheet, not Excel.
   - Confirm Hussein has edit access.
   - Get the tab name for each warehouse (DIP, DWC, ES, Al Quoz, EL).
   - Claude writes an Apps Script. Hussein adds it to the sheet (Extensions, then Apps Script) and deploys it as a web app (Execute as: Me; Access: Anyone, protected by a secret key). Hussein shares the web app link and Claude wires it into Quiqi.
2. Tell the Quiqdash engineers that Quiqi relies on `/api/generate-actor-token`, so they don't change it without warning.
3. Confirm the two assumptions above (New Client rule, Booked date = scheduled date).
4. Test Quiqi on more real tickets.
5. Fix the small issues found in the 9 Dec code review:
   - When the ASN client isn't recognised, column A of the copied row says "No" instead of being left blank.
   - The popup reads every frame on the page, so text from other tickets on screen can get mixed in.
   - The plan file still says "nothing built yet".

## Open questions

- Confirm the warehouse mapping: Quiqup ES (ES1) = Eshopify and Quiqup DIP (DIP1) = Trilogi (GMG, DIP 2). The WH POC names rely on this.
- Who updates the warehouse of Healix and Ella cosmetics (both EL_DXB) in Salesforce? If the client list is refreshed from Salesforce before that, the hand fix in `data.js` will be lost.
- Client email: about 13 clients log in to Quiqdash with a different email from the one Salesforce has. Quiqi shows the Salesforce one. Should those 13 be corrected in Salesforce?
- Is Tatiana the real AM for her 93 live clients, or the default owner for accounts handled by Customer Support? Worth asking her.
- How often should `am-list.js` be refreshed? AMs change in Salesforce, and Quiqi only knows the 9 Dec list.
- Should the warehouse come from the email or from Salesforce when they disagree? Today the inbound card uses the email, and the WH POC uses Salesforce first.
- How often should the client list be refreshed? It's currently a snapshot from 7 Dec 2026, so clients added later won't be recognised. The warehouse POC list is from 9 Dec 2026.
- Longer term: get a Freshdesk admin to allow a proper Freshdesk app for the whole team.

## Files in this folder

| File | What |
|---|---|
| `PROGRESS.md` | This file |
| `fulfillment-support-extension-plan.md` | The plan |
| `Active Fulfilment Clients 2026-12-07.xlsx` | Live fulfilment client list |
| `quiqi-extension/` | The Chrome extension (load it in `chrome://extensions` with Load unpacked). See its README. |
| `quiqi-extension/am-list.js` | Account manager for each fulfilment client (9 Dec 2026) |
| `quiqi-extension/warehouses.js` | Warehouse POC list. Edit it when a POC changes. |
| `.gitignore` | Files Git should skip (temp and system files) |
