// Pluks Pro checkout page.
//
// Supports two server modes transparently:
//   1. Hosted Razorpay Payment Links (Cloudflare Worker /pro/*):
//      POST /checkout -> redirect to Razorpay hosted link -> return to
//      ?paid=1&claim=... -> poll GET /claims/:claim -> show confirmation & backup key.
//   2. Standard Checkout (legacy /orders + checkout.js + /verify).
// When opened from the desktop app (?claim=…), the same claim token binds the
// payment so Pluks Desktop unlocks automatically with zero key copy-paste.
(function () {
  "use strict";

  var DEFAULT_PRO_API = "https://pluks-sync-relay.pluks-app.workers.dev/pro";
  var PRO_API = (window.PLUKS_PRO_API !== undefined ? window.PLUKS_PRO_API : DEFAULT_PRO_API).replace(/\/+$/, "");
  var CHECKOUT_JS = "https://checkout.razorpay.com/v1/checkout.js";
  var FALLBACK_PRICES = { USD: "$9", INR: "₹799" };
  var CLAIM_RX = /^[A-Za-z0-9_-]{16,64}$/;
  var EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var claim = CLAIM_RX.test(params.get("claim") || "") ? params.get("claim") : null;
  var returnedPaid = params.get("paid") === "1" || Boolean(params.get("razorpay_payment_link_id"));
  var prices = null;
  var checkoutMode = "orders";
  var serverConfigured = true;

  function indianVisitor() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return true;
    } catch (e) { /* old browser */ }
    return /-IN$/i.test(navigator.language || "");
  }

  function newWebClaim() {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  var currency = indianVisitor() ? "INR" : "USD";

  function renderCurrency() {
    var buttons = document.querySelectorAll(".cur-toggle button");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", String(buttons[i].dataset.cur === currency));
    }
    var display = prices && prices[currency] ? prices[currency].display : FALLBACK_PRICES[currency];
    $("buy-amount").textContent = display;
  }

  function showError(msg) {
    var el = $("buy-error");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function api(path, body) {
    return fetch(PRO_API + path, body === undefined ? { credentials: "omit" } : {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) { var e = new Error(j && j.error || "http_" + r.status); e.code = j && j.error; throw e; }
        return j;
      });
    });
  }

  function loadCheckout() {
    if (window.Razorpay) return Promise.resolve(window.Razorpay);
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = CHECKOUT_JS;
      s.onload = function () { window.Razorpay ? resolve(window.Razorpay) : reject(new Error("no_checkout")); };
      s.onerror = function () { reject(new Error("no_checkout")); };
      document.head.appendChild(s);
    });
  }

  function trackPro(event, props) {
    try {
      if (window.Pluks && window.Pluks.track) window.Pluks.track(event, props || {});
    } catch (_) {}
  }

  function showSuccess(result) {
    $("buy-form-wrap").hidden = true;
    if ($("buy-confirming")) $("buy-confirming").hidden = true;
    $("buy-success").hidden = false;
    $("success-email").textContent = result.email || "";
    $("license-box").textContent = result.license;
    $("success-app").hidden = !claim;
    $("buy-success").scrollIntoView({ behavior: "smooth", block: "center" });
    trackPro("pro_purchase_confirmed", { from_app: Boolean(claim) });
  }

  function setBusy(busy) {
    $("buy-btn").disabled = busy;
    $("buy-btn").textContent = busy ? "Opening checkout…" : "Buy Pluks Pro";
  }

  function redirectTo(url) {
    if (typeof window.__pluksRedirect === "function") {
      window.__pluksRedirect(url);
      return;
    }
    window.location.assign(url);
  }

  function buyViaPaymentLink(email) {
    if (!serverConfigured) {
      trackPro("pro_checkout_error", { code: "payments_not_configured", currency: currency });
      showError("Checkout isn't open yet — email parth.dixit@alumni.iitd.ac.in and you'll get a key by hand.");
      return;
    }
    setBusy(true);
    showError("");
    trackPro("pro_checkout_started", { currency: currency, from_app: Boolean(claim) });
    var activeClaim = claim || newWebClaim();
    api("/checkout", { claim: activeClaim, currency: currency, email: email })
      .then(function (res) {
        if (res && res.checkout_url) {
          redirectTo(res.checkout_url);
        } else {
          setBusy(false);
          trackPro("pro_checkout_error", { code: "missing_checkout_url", currency: currency });
          showError("Checkout is unavailable right now. Please try again in a minute.");
        }
      })
      .catch(function (e) {
        setBusy(false);
        trackPro("pro_checkout_error", { code: (e && e.code) || "network", currency: currency });
        showError(
          e && e.code === "payments_not_configured"
            ? "Checkout isn't open yet — email parth.dixit@alumni.iitd.ac.in and you'll get a key by hand."
            : "Checkout is unavailable right now. Please try again in a minute."
        );
      });
  }

  function buy(email) {
    if (!PRO_API) {
      trackPro("pro_checkout_error", { code: "no_api", currency: currency });
      showError("Checkout isn't open yet — email parth.dixit@alumni.iitd.ac.in and you'll get a key by hand.");
      return;
    }
    if (checkoutMode === "payment_link") {
      buyViaPaymentLink(email);
      return;
    }
    setBusy(true);
    showError("");
    trackPro("pro_checkout_started", { currency: currency, from_app: Boolean(claim) });
    var order;
    api("/orders", { currency: currency, email: email, claim: claim })
      .then(function (o) { order = o; return loadCheckout(); })
      .then(function (Razorpay) {
        var rz = new Razorpay({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          order_id: order.order_id,
          name: order.name,
          description: order.description,
          prefill: { email: order.email },
          notes: { product: "pluks_pro_lifetime" },
          theme: { color: "#FC4C02" },
          modal: { ondismiss: function () { setBusy(false); } },
          handler: function (resp) {
            $("buy-btn").textContent = "Confirming payment…";
            api("/verify", resp)
              .then(showSuccess)
              .catch(function () {
                setBusy(false);
                trackPro("pro_checkout_error", { code: "verify_failed", currency: currency });
                showError("Payment received, but confirming it failed. Your key will arrive by email within minutes — or use Resend below.");
              });
          },
        });
        rz.on && rz.on("payment.failed", function () {
          setBusy(false);
          trackPro("pro_checkout_error", { code: "payment_failed", currency: currency });
          showError("The payment didn't go through. You haven't been charged — try again or use another method.");
        });
        rz.open();
      })
      .catch(function (e) {
        setBusy(false);
        trackPro("pro_checkout_error", { code: (e && (e.code || e.message)) || "network", currency: currency });
        showError(
          e && e.code === "bad_email" ? "That email doesn't look right." :
          e && e.message === "no_checkout" ? "Couldn't load the payment window. Check your connection or ad blocker and retry." :
          "Checkout is unavailable right now. Please try again in a minute."
        );
      });
  }

  function pollReturnedClaim(claimToken) {
    if (!PRO_API || !claimToken) return;
    $("buy-form-wrap").hidden = true;
    if ($("buy-confirming")) $("buy-confirming").hidden = false;

    var attempts = 0;
    function tick() {
      attempts += 1;
      api("/claims/" + encodeURIComponent(claimToken))
        .then(function (data) {
          if (data && data.status === "paid" && data.license) {
            showSuccess(data);
            return;
          }
          if (attempts < 30) {
            setTimeout(tick, 1500);
          } else if ($("confirming-msg")) {
            $("confirming-msg").textContent =
              "Payment is still confirming. Return to Pluks — it will unlock automatically as soon as Razorpay settles.";
          }
        })
        .catch(function () {
          if (attempts < 30) setTimeout(tick, 2000);
        });
    }
    tick();
  }

  // ── Wire up ────────────────────────────────────────────────────────────
  var toggles = document.querySelectorAll(".cur-toggle button");
  for (var i = 0; i < toggles.length; i++) {
    toggles[i].addEventListener("click", function (ev) {
      currency = ev.currentTarget.dataset.cur;
      renderCurrency();
      trackPro("pro_currency_toggled", { currency: currency });
    });
  }

  $("buy-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = $("buy-email").value.trim();
    if (!EMAIL_RX.test(email)) { showError("Enter the email your license should go to."); return; }
    buy(email);
  });

  $("copy-btn").addEventListener("click", function () {
    var text = $("license-box").textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(function () { $("copy-btn").textContent = "Copied ✓"; })
      .catch(function () {
        var r = document.createRange();
        r.selectNodeContents($("license-box"));
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      });
  });

  $("resend-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = $("resend-email").value.trim();
    trackPro("pro_resend_requested", {});
    if (!EMAIL_RX.test(email) || !PRO_API) { $("resend-done").hidden = false; return; }
    api("/resend", { email: email }).catch(function () {}).then(function () { $("resend-done").hidden = false; });
  });

  $("buy-from-app").hidden = !claim;
  renderCurrency();
  if (PRO_API) {
    api("/price").then(function (p) {
      if (p && p.prices) prices = p.prices;
      if (p && p.mode === "payment_link") checkoutMode = "payment_link";
      if (p && typeof p.configured === "boolean") serverConfigured = p.configured;
      renderCurrency();
    }).catch(function () {});
  }
  if (returnedPaid && claim) {
    pollReturnedClaim(claim);
  }
})();
