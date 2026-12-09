# Fulfilment Support Extension: Progress

Last updated: 9 Dec 2026
Owner: Hussein Nasereddine

## Where things stand

The demo Chrome extension **Quiqi** (folder `quiqi-extension`, version 0.5.0) works for personal testing on Freshdesk. It reads the open ticket and shows the client, order IDs and inbound details. Pushing to the FF tracker sheet is not connected yet.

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
| 7 Dec | Quiqi v0.4: inbound detection | Recognises "Inbound Booked" emails, for example ticket 540724 (Healix LLC). Fills FF tracker columns Aâ€“F, H and J. Finds the client from the ASN, which starts with the Salesforce Account ID. **Copy row** pastes A to J with G and I left blank. |

| 9 Dec | Quiqi v0.5: warehouse POC | One **WH POC** line on the client card: the POC name for the client's warehouse (name only, as Hussein asked). ES1 Ramesh, DIP1 Sukesh and Alvin, FSL1 Ramesh, EL_DXB Tasleem, QZ1 Waseem. From the "Partner Facility POCs" sheet. Hussein asked for the POC only, not the full contact card. |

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
2. Confirm the two assumptions above (New Client rule, Booked date = scheduled date).
3. Check whether partner order IDs open in the OMS, or only Quiqup order IDs.
4. Test Quiqi on more real tickets, and adjust the order ID rules for any misses.

## Open questions

- Confirm the warehouse mapping: Quiqup ES (ES1) = Eshopify and Quiqup DIP (DIP1) = Trilogi (GMG, DIP 2).
- What does the red highlight mean in the POC sheet (johnson@quiqup.com under DWC, Ron@emirateslogistics.com under EL)?

- Which other partner order ID formats do clients use, besides 7 digits?
- Should the warehouse come from the email (current) or from Salesforce when they disagree?
- How often should the client list be refreshed? It's currently a snapshot from 7 Dec 2026, so clients added later won't be recognised.
- Longer term: get a Freshdesk admin to allow a proper Freshdesk app for the whole team.

## Files in this folder

| File | What |
|---|---|
| `PROGRESS.md` | This file |
| `fulfillment-support-extension-plan.md` | The plan |
| `Active Fulfilment Clients 2026-12-07.xlsx` | Live fulfilment client list |
| `quiqi-extension/` | The Chrome extension (load it in `chrome://extensions` with Load unpacked). See its README. |
