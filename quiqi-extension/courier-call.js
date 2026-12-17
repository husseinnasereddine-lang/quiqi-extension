// "Call courier", the Maqsam side (v0.21). background.js runs this inside Maqsam's dialer.
// It chooses the number to call from, fills in the courier's number and presses Call. The agent
// then controls the call in the dialer (mute, hold, hang up). It never interrupts a call in progress.

window.__quiqiCall = async (job) => {
  const FROM = "97145490493"; // always this number, never Maqsam's "Auto"
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const v = fn(); if (v) return v; } return null; };
  const digits = (s) => String(s || "").replace(/\D/g, "");
  const el = (id) => document.getElementById(id);
  const seen = (e) => !!e && e.getBoundingClientRect().width > 0;
  const onCall = () => seen(el("hangup-button"));
  const fail = (error) => ({ ok: false, error });

  if (onCall()) return fail("You're already on a call in Maqsam. Finish it first.");
  // The number box is switched off until the dialer is connected.
  const ready = await waitFor(() => onCall() || (seen(el("phone-input")) && !el("phone-input").disabled && el("select-identity") && el("select-identity").selectize), 20000);
  if (!ready) return fail("The Maqsam dialer isn't ready. Check it's online, then try again.");
  if (onCall()) return fail("You're already on a call in Maqsam. Finish it first.");

  const from = el("select-identity").selectize, box = el("phone-input"), call = el("call-button");
  from.setValue(FROM);
  if (from.getValue() !== FROM) return fail("Maqsam doesn't offer " + FROM + " to call from, so Quiqi didn't call.");

  box.focus();
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(box, job.phone);
  for (const t of ["input", "keyup", "change"]) box.dispatchEvent(new Event(t, { bubbles: true }));
  if (!(await waitFor(() => !call.disabled, 4000))) return fail("Maqsam didn't accept the number " + job.phone + ".");
  await sleep(300); // let the dialer settle, then check both numbers once more
  if (digits(box.value) !== digits(job.phone) || from.getValue() !== FROM || call.disabled || onCall()) return fail("The numbers in the dialer changed, so Quiqi didn't call. Try again.");

  call.click();
  if (!(await waitFor(onCall, 10000))) return fail("Maqsam didn't start the call. Check the dialer.");
  return { ok: true };
};
