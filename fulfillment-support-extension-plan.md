# Fulfilment Support Tool (Freshdesk): Plan

Status: planning only, nothing built yet
Owner: Hussein Nasereddine
Last updated: 7 Dec 2026 (Freshdesk and ID formats added)

## Goal

A tool for the fulfilment support team. When a support email arrives, it shows who the client is and pulls out the details the agent needs, so nobody has to search Salesforce, Quiqdash or Metabase by hand.

## Where it runs: Freshdesk

Support emails arrive in **Freshdesk**, so the tool should live there. Two ways to build it:

| Option | How it works | Pros | Cons |
|---|---|---|---|
| **A. Freshdesk custom app (recommended)** | A sidebar app on the ticket page, built with the Freshworks app SDK | Runs inside Freshdesk for every agent. Gets the ticket's requester, CC, subject and body directly from Freshdesk. No browser setup per person. | Has to be installed by a Freshdesk admin |
| B. Chrome extension on the Freshdesk page | Reads the ticket from the page or the Freshdesk API | Quick to prototype | Each agent installs it. Breaks if Freshdesk changes its page. Chrome only |

Plan with option A. Use option B only as a quick prototype if needed.

The trigger is "agent opens a ticket" (the sidebar loads). Later we could also run it when the ticket is created, and write the client, warehouse and order IDs onto the ticket as tags or fields, so they're searchable and usable in Freshdesk views and automations.

## Step 1: Identify the client from an incoming email

When a ticket is opened in Freshdesk, the app should:

1. Read the ticket requester's email address, and also the CC list.
2. Match that address to a fulfilment client:
   - first by the exact email address
   - then by the email domain (for example `@5ivepillars.com`)
3. Show a side panel with:
   - **Client name**
   - **Warehouse**: DIP, DWC (FSL), ES, Al Quoz 1 or EL (third-party)
   - **Status**: Live, Onboarding or Churned, and whether order submission is blocked
   - **POC for comms**: the ops contact name and email, plus the account owner at Quiqup
   - **Links**: open the account in Salesforce and in Quiqdash
4. If there's no match, show "Unknown sender" and let the agent pick the client by hand.
5. If several clients match (shared domain, agencies, parent and child accounts), list them all so the agent can choose.

### Data the extension needs (Salesforce Account fields)

| What we show | Field |
|---|---|
| Client name | `Name` |
| Client emails to match on | `Email__c`, `Business_Account_Email__c`, `Ops_POC_Email__c`, plus Contact emails |
| Warehouse | `Anchanto_Warehouse_Code__c` (DIP1, FSL1, ES1, QZ1, EL_DXB) |
| Status | `Fulfillment_Account_Status__c` |
| Orders blocked | `Block_Order_Submission__c` |
| Ops POC | `Ops_Contact__c`, `Ops_POC_Email__c` |
| Quiqup owner | Account Owner |

Warehouse code to name: DIP1 = Quiqup DIP · FSL1 = Quiqup DWC (FSL) · ES1 = Quiqup ES · QZ1 = Quiqup Al Quoz 1 · EL_DXB = Emirates Logistics (third-party) · DSV1 = KSA (out of scope for now).

### Known gaps to fix before go-live

- 20 live UAE clients have no warehouse recorded in Salesforce (see `Active Fulfilment Clients 2026-12-07.xlsx`). The panel should show "Warehouse not recorded" rather than a blank.
- Many accounts have no Ops POC email, so matching by domain will matter.

## Step 2: Pull order IDs out of the email

When the ticket (subject or body) mentions an order, the app should:

1. Detect **Quiqup order IDs** and **partner order IDs**.
2. Show every ID it found in the panel, de-duplicated, labelled as Quiqup order or partner order.
3. Make each ID clickable, opening the order in Quiqdash or Qadmin.
4. Optionally show the order's current state next to each ID, such as Pending, Picking Started, Ready for Collection or On Hold.

### ID formats

| ID | Example | Pattern |
|---|---|---|
| Quiqup order ID | `27919848` | 8 digits |
| Partner order ID | `9717253` | most often 7 digits, but it's the client's own reference, so it can vary (for example `#1234` or with letters) |

### Telling them apart

Both are plain numbers, so the digit count alone isn't safe: phone numbers, AWBs, invoice numbers and amounts can look the same. The extraction should use these signals, in order:

1. **Words next to the number:** "order", "order ID", "Quiqup order" lead to a Quiqup ID. "Partner order", "reference", "Shopify", "#" lead to a partner ID.
2. **Length:** 8 digits is probably a Quiqup order. 7 digits is probably a partner order.
3. **Lookup (best):** check each candidate number against the client's orders, matched in Step 1. If it matches an order ID or a partner order ID for that client, it's confirmed. If it matches nothing, show it as "unconfirmed" instead of hiding it.
4. **Ignore** numbers that are part of phone numbers (`+971…`, `05…`), amounts (`AED 1,250`), dates and email signatures.

Extraction rules should be tested against a set of real past Freshdesk tickets before go-live.

## Open questions

1. **Freshdesk app or Chrome extension?** Recommended: Freshdesk custom app. Who is the Freshdesk admin who can install it?
2. **Where does the client data come from?** Options:
   - live from Salesforce, which needs an API connection with read access
   - a Metabase question (like "FF Salesforce accounts"), refreshed every 1–2 hours
   - a small cached list that is refreshed daily

   Live is most accurate. The cached list is simplest and fastest.
3. **Partner order ID variations.** Besides 7 digits, which other formats do clients use? A sample of past tickets will show this.
4. **Order lookups.** Is there an API we can call to look up an order's status, or do we only link out to Quiqdash?
5. **Who uses it?** Only the fulfilment support team, or also CS, ops and BDMs?
6. **Data and access rules.** Client contact details will show in the browser. Who should see them?

## Later ideas (not in scope yet)

- Suggested reply templates based on the issue type
- Logging the email to the Salesforce account
- KSA (DSV) clients
- Alerts when a client with blocked orders emails in
