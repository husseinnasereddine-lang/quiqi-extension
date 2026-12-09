// Warehouse contacts. Source: "Partner Facility POCs" sheet (PDF export, 9 Dec 2026).
// Keyed by the Salesforce warehouse code (Anchanto_Warehouse_Code__c).
// "calls" is the POC row of the sheet; Quiqi shows only that on the client card.
// The rest (address, emails, notes) is kept here for later use.
// "flag: true" marks emails highlighted in red in the source sheet.
const QQ_WAREHOUSES = {
  source: "Partner Facility POCs, 9 Dec 2026",
  byCode: {
    ES1: {
      partner: "Eshopify",
      address: "Rex Warehouse 10B, 24 Street, Al Quoz Ind. 4th, Al Quoz, Dubai",
      emails: [{ e: "afeez@eshopifyfulfillment.com" }],
      calls: [{ n: "Ramesh", t: "+971 50 177 0675" }],
      fourHour: { n: "Oliver", t: "+971 56 219 9520" }, // listed under "For 4 HRS" in the sheet, not as POC
      notes: [],
    },
    DIP1: {
      partner: "Trilogi",
      address: "GMG Warehouse, DIP 2, Dubai, Warehouse No: 10",
      emails: [
        { e: "sooraj.r@ghn.ae" },
        { e: "sijo.steephan@gmg.com" },
        { e: "anton.nsg@gmg.com" },
        { e: "3pl@trilogilogistics.com" },
        { e: "3PLHCDC@gmg.com" },
      ],
      calls: [
        { n: "Sukesh", t: "+971 56 416 0368" },
        { n: "Alvin", t: "+971 54 247 7698" },
      ],
      notes: [],
    },
    FSL1: {
      partner: "FSL (DWC)",
      address: "Freight Systems Limited DWC, WH Code: FB-87 (Dubai South)",
      emails: [
        { e: "kishan.aedxb@freightsystems.com" },
        { e: "gaurav.shandilya@freightsystems.com" },
        { e: "sohan.aedxb@freightsystems.com" },
        { e: "abhinay.aedxb@freightsystems.com" },
        { e: "princess.aedxb@freightsystems.com" },
        { e: "johnson@quiqup.com", flag: true },
      ],
      calls: [{ n: "Ramesh", t: "+971 50 177 0675" }],
      notes: ["🚨 Gate pass required (GPs are valid for 48 hours)", "Gate 4 · Offloading dock: security team will advise"],
    },
    EL_DXB: {
      partner: "Emirates Logistics",
      address: "Emirates Logistics LLC, DWC Branch",
      emails: [
        { e: "josesachin@retaillogis.com" },
        { e: "laurence@emirateslogistics.com" },
        { e: "ajay@retaillogis.com" },
        { e: "jagadish@retaillogis.com" },
        { e: "johnson@quiqup.com" },
        { e: "Ron@emirateslogistics.com", flag: true },
        { e: "bright@emirateslogistics.com" },
      ],
      calls: [{ n: "Tasleem", t: "+971 56 688 2512" }],
      notes: ["🚨 Gate pass required (GPs are valid for 48 hours)", "Pass through the mainland"],
    },
    QZ1: {
      partner: "Quiqup Al Quoz",
      address: "Quiqup Delivery LLC, Street 14B, Warehouse 1, 38 Al Marabea' St, Al Quoz",
      emails: [{ e: "Waseem@quiqup.com" }],
      calls: [{ n: "Waseem", t: "+971 56 997 4579" }],
      notes: [],
    },
  },
};
