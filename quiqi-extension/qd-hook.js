// Quiqi on Quiqdash (runs inside the page, before Quiqdash's own code).
// Quiqdash loads an order's details with one request ("orderDetailsQuery" to orders-api).
// This watches for that answer and passes four fields to Quiqi's panel (qd-content.js):
// the client's account ID, brand name, and the Quiqdash user who placed the order.
// It changes nothing and sends nothing anywhere else. It also keeps the receiver's address from that
// answer in the page, for the KSA "Save to Address 1" button (ksa-popup.js).

(() => {
  const realFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await realFetch.apply(this, args);
    try {
      const url = String((args[0] && args[0].url) || args[0]);
      const body = args[1] && typeof args[1].body === "string" ? args[1].body : "";
      if (url.includes("orders-api.quiqup.com/graph") && body.includes("orderDetailsQuery")) {
        res.clone().json().then((j) => {
          const n = j && j.data && j.data.orders && j.data.orders.edges && j.data.orders.edges[0] && j.data.orders.edges[0].node;
          if (!n) return;
          // Kept in the page for Quiqi's KSA "Save to Address 1": the receiver's current address, so a
          // save can send the other address fields back unchanged. Only read when the agent clicks Save.
          window.__quiqiOrders = window.__quiqiOrders || {};
          window.__quiqiOrders[String(n.clientOrderID)] = { destination: n.destination || null, state: n.state || "" };
          window.postMessage({
            __quiqi: "order",
            order: { id: String(n.clientOrderID), brandName: n.brandName, businessPartnerID: n.businessPartnerID, userEmail: n.userEmail, userFullname: n.userFullname },
          }, location.origin);
        }).catch(() => {});
      }
    } catch (e) { /* never break Quiqdash */ }
    return res;
  };
})();
