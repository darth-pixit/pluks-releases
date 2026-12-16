/**
 * Pluks site-wide direct download resolver & frictionless post-download modal.
 *
 * Solves two conversion leaks at once:
 *  1. Every download CTA across the homepage, /pro/, and all /articles/*.html
 *     resolves directly to the OS-matched installer (.dmg or .msi) — never
 *     dumping normal visitors onto a 15-file GitHub Releases page, and never
 *     failing when api.github.com hits its 60/hr unauthenticated IP rate limit.
 *  2. Clicking Download starts the installer immediately (zero email gate).
 *     A non-blocking post-download modal then offers a fallback link, quick
 *     install steps, and an optional release-notes/tips email form.
 */
(function () {
  "use strict";

  var RELEASES_API = "https://api.github.com/repos/darth-pixit/pluks-releases/releases/latest";
  var FALLBACK_TAG = "v0.13.1";
  var FALLBACK_BASE = "https://github.com/darth-pixit/pluks-releases/releases/download/" + FALLBACK_TAG + "/";
  var FALLBACK_URLS = {
    mac: FALLBACK_BASE + "Pluks_0.13.1_universal.dmg",
    win: FALLBACK_BASE + "Pluks_0.13.1_x64_en-US.msi",
    linux: FALLBACK_BASE + "Pluks_0.13.1_amd64.AppImage"
  };

  var LEADS_ENDPOINT = "https://script.google.com/macros/s/AKfycbzqtzRpJGWvZkKyjLfvd8LGX1zgYWuLbuUfzAAIX__fBSCYMfJR33FH9_a_wIMhMPwBlQ/exec";

  // ── OS & CPU detection ──────────────────────────────────────────────────
  function detectPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    var isIosLike =
      /iphone|ipad|ipod/.test(ua) ||
      (/macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (isIosLike) return "ios";
    if (/android/.test(ua)) return "android";
    if (ua.indexOf("windows") !== -1) return "win";
    if (ua.indexOf("mac os x") !== -1 || ua.indexOf("macintosh") !== -1) return "mac";
    return "linux";
  }

  // Returns true only when we can positively identify an Intel Mac. Anything
  // else — Apple Silicon, or undetectable — returns false so we default to
  // Apple Silicon (universal2 DMG wins over both when present).
  function isIntelMac() {
    try {
      var canvas = document.createElement("canvas");
      var gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (gl) {
        var dbg = gl.getExtension("WEBGL_debug_renderer_info");
        var renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
        if (/apple/i.test(renderer)) return false;
        if (/intel|amd|radeon|nvidia/i.test(renderer)) return true;
      }
    } catch (_) { /* ignore */ }
    return false;
  }

  var visitorPlatform = detectPlatform();

  function trackSite(event, props) {
    try {
      if (window.Pluks && window.Pluks.track) window.Pluks.track(event, props || {});
    } catch (_) {}
  }

  function postLeadToSheet(payload) {
    if (!LEADS_ENDPOINT) return;
    try {
      var blob = new Blob([JSON.stringify(payload)], { type: "text/plain" });
      var ok = navigator.sendBeacon && navigator.sendBeacon(LEADS_ENDPOINT, blob);
      if (!ok) {
        fetch(LEADS_ENDPOINT, {
          method: "POST",
          mode: "no-cors",
          keepalive: true,
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify(payload)
        }).catch(function () {});
      }
    } catch (_) {}
  }

  // ── Tag & normalize download CTAs across all pages ──────────────────────
  function upgradeArticleLinks() {
    // On article pages and /pro/, upgrade raw GitHub releases/latest links so
    // visitors get an instant OS-matched binary download instead of a 15-file
    // GitHub release listing.
    var links = document.querySelectorAll('a[href*="github.com/darth-pixit/pluks-releases/releases/latest"], a[data-dl-auto]');
    for (var i = 0; i < links.length; i++) {
      var el = links[i];
      if (el.hasAttribute("data-dl-mac") || el.hasAttribute("data-dl-win") || el.hasAttribute("data-dl-linux")) {
        continue;
      }
      var text = (el.textContent || "").toLowerCase();
      var targetOs;
      if (/\b(for windows|windows \.msi|\.msi)\b/.test(text)) {
        targetOs = "win";
      } else if (/\b(for mac|macos|\.dmg)\b/.test(text)) {
        targetOs = "mac";
      } else {
        targetOs = visitorPlatform === "win" ? "win" : "mac";
      }
      el.setAttribute(targetOs === "win" ? "data-dl-win" : "data-dl-mac", "");
      el.classList.add("btn-download");

      // Clarify generic "Download free" / "Download Pluks free" CTAs with OS
      // so visitors know the right installer will download immediately.
      if (el.hasAttribute("data-dl-auto") || /download( pluks)? free$/i.test((el.textContent || "").trim())) {
        if (visitorPlatform === "win" && targetOs === "win") {
          el.textContent = el.classList.contains("nav-cta")
            ? "Download for Windows"
            : "Download Pluks for Windows";
        } else if (visitorPlatform === "mac" && targetOs === "mac") {
          el.textContent = el.classList.contains("nav-cta")
            ? "Download for Mac"
            : "Download Pluks for Mac";
        }
      }
    }
  }

  function applyDownloadUrls(urls, tagName) {
    function setHrefs(selector, url) {
      if (!url) return;
      var nodes = document.querySelectorAll(selector);
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].setAttribute("href", url);
      }
    }
    setHrefs("[data-dl-mac]", urls.mac);
    setHrefs("[data-dl-win]", urls.win);
    setHrefs("[data-dl-linux]", urls.linux);
    var badge = document.getElementById("version-badge");
    if (badge && tagName) badge.textContent = tagName;
  }

  // Homepage OS card highlight + Windows CTA retargeting (runs synchronously
  // before release URLs are written so [data-dl-win] picks them up too).
  function highlightAndRetargetHomepage() {
    var cardId = null;
    if (visitorPlatform === "mac") cardId = "card-mac";
    else if (visitorPlatform === "win") cardId = "card-win";
    else if (visitorPlatform === "linux") cardId = "card-linux";

    var card = cardId && document.getElementById(cardId);
    if (card) {
      card.style.borderColor = "rgba(252,76,2,.5)";
      card.style.boxShadow = "0 0 0 1px rgba(252,76,2,.15), 0 8px 32px rgba(252,76,2,.15)";
      var btn = card.querySelector(".btn-download");
      if (btn) {
        btn.textContent =
          "\u2193 Download for " +
          (cardId === "card-mac" ? "macOS" : cardId === "card-win" ? "Windows" : "Linux");
      }
    }

    function retargetToWindows(el, label) {
      if (!el) return;
      el.removeAttribute("data-dl-mac");
      el.setAttribute("data-dl-win", "");
      var icon = el.querySelector(".apple-icon");
      if (icon) icon.remove();
      el.textContent = label;
    }

    if (cardId === "card-win") {
      retargetToWindows(document.getElementById("dl-mac"), "Download free for Windows");
      retargetToWindows(document.querySelector("nav .nav-cta"), "Download for Windows");
    }
  }

  highlightAndRetargetHomepage();
  upgradeArticleLinks();

  // Apply known-good direct binary URLs immediately so downloads work even on
  // instant clicks or when api.github.com rate-limits a shared IP (HTTP 403).
  applyDownloadUrls(FALLBACK_URLS, FALLBACK_TAG);

  // Refresh from live GitHub Releases API when available.
  fetch(RELEASES_API)
    .then(function (r) {
      if (!r.ok) return null;
      return r.json();
    })
    .then(function (release) {
      if (!release || !Array.isArray(release.assets) || release.assets.length === 0) return;
      var assets = release.assets;
      var macAsset =
        assets.find(function (a) { return /universal/i.test(a.name) && a.name.endsWith(".dmg"); }) ||
        (isIntelMac() ? assets.find(function (a) { return a.name.endsWith("_x64.dmg"); }) : null) ||
        assets.find(function (a) { return a.name.endsWith("_aarch64.dmg"); }) ||
        assets.find(function (a) { return a.name.indexOf(".dmg") !== -1; });
      var winAsset = assets.find(function (a) {
        return a.name.endsWith("_x64_en-US.msi") || a.name.endsWith(".msi");
      });
      var linuxAsset = assets.find(function (a) { return a.name.endsWith("_amd64.AppImage"); });
      applyDownloadUrls(
        {
          mac: macAsset ? macAsset.browser_download_url : null,
          win: winAsset ? winAsset.browser_download_url : null,
          linux: linuxAsset ? linuxAsset.browser_download_url : null
        },
        release.tag_name
      );
    })
    .catch(function () { /* keep FALLBACK_URLS */ });

  // ── Non-blocking post-download modal ────────────────────────────────────
  function ensureModal() {
    var existing = document.getElementById("dl-modal");
    if (existing) return existing;

    var wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.id = "dl-modal";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="dl-modal-title">' +
        '<button class="modal-close" id="dl-modal-close" aria-label="Close">\u00d7</button>' +
        '<div class="modal-icon">\u2726</div>' +
        '<h3 id="dl-modal-title">Pluks is downloading</h3>' +
        '<p class="modal-sub" id="dl-install-tip">Open the installer when it finishes — setup takes 10 seconds.</p>' +
        '<p class="modal-direct-wrap">' +
          '<a class="modal-direct-link" id="dl-direct-link" href="' + FALLBACK_URLS.mac + '">Didn\u2019t start? Download directly \u2193</a>' +
        "</p>" +
        '<form id="dl-form" class="modal-form" novalidate>' +
          '<p class="modal-opt-label">Optional: get release notes &amp; a 10-second setup guide</p>' +
          '<label class="modal-field">' +
            "<span>Email (optional)</span>" +
            '<input type="email" id="dl-email" placeholder="you@example.com" autocomplete="email">' +
          "</label>" +
          '<label class="modal-field">' +
            "<span>What best describes you? (optional)</span>" +
            '<select id="dl-persona">' +
              '<option value="" selected>Pick your role (optional)\u2026</option>' +
              '<option value="engineer">Engineer / Developer</option>' +
              '<option value="designer">Designer</option>' +
              '<option value="pm">Product / Project Manager</option>' +
              '<option value="researcher">Researcher / Analyst</option>' +
              '<option value="writer">Writer / Editor</option>' +
              '<option value="marketing">Marketing / Sales</option>' +
              '<option value="support">Customer Support</option>' +
              '<option value="student">Student</option>' +
              '<option value="other">Other</option>' +
            "</select>" +
          "</label>" +
          '<div class="modal-actions">' +
            '<button type="submit" class="btn-primary modal-submit">Send me tips</button>' +
            '<button type="button" class="modal-skip" id="dl-skip">No thanks, I\u2019m good</button>' +
          "</div>" +
          '<p class="modal-error" id="dl-error" hidden></p>' +
          '<p class="modal-done" id="dl-done" hidden>\u2713 You\u2019re in — check your inbox for setup tips.</p>' +
        "</form>" +
      "</div>";
    document.body.appendChild(wrap);
    return wrap;
  }

  function platformFromHref(href, el) {
    if (/dmg/i.test(href)) return /Intel|x64/i.test(href) ? "mac_intel" : "mac";
    if (/msi/i.test(href)) return "win";
    if (/AppImage/i.test(href)) return "linux_appimage";
    if (/\.deb/i.test(href)) return "linux_deb";
    if (el && el.hasAttribute("data-dl-win")) return "win";
    if (el && el.hasAttribute("data-dl-mac")) return "mac";
    if (el && el.hasAttribute("data-dl-linux")) return "linux_appimage";
    return "unknown";
  }

  function ctaLocation(el) {
    var section = el.closest && el.closest("section, footer, nav, aside");
    if (!section) return "unknown";
    if (section.classList.contains("hero")) return "hero";
    if (section.classList.contains("download")) return "download";
    if (section.classList.contains("article-cta")) return "article_cta";
    if (section.classList.contains("nav")) return "nav";
    if (section.classList.contains("footer")) return "footer";
    return section.id || (section.className ? section.className.split(" ")[0] : "unknown");
  }

  function triggerFileDownload(href) {
    if (!href || /^javascript:/i.test(href)) return;
    // Direct installer files from GitHub Releases send Content-Disposition:
    // attachment, so clicking a detached anchor initiates the browser download
    // immediately without navigating away from the post-download tips modal.
    var a = document.createElement("a");
    a.href = href;
    a.rel = "noopener";
    a.setAttribute("download", "");
    a.style.display = "none";
    a.addEventListener("click", function (ev) { ev.stopPropagation(); }, { once: true });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 100);
  }

  (function wirePostDownloadModal() {
    var modal = ensureModal();
    var closeBtn = document.getElementById("dl-modal-close");
    var skipBtn = document.getElementById("dl-skip");
    var form = document.getElementById("dl-form");
    var emailInput = document.getElementById("dl-email");
    var personaInput = document.getElementById("dl-persona");
    var errorEl = document.getElementById("dl-error");
    var doneEl = document.getElementById("dl-done");
    var tipEl = document.getElementById("dl-install-tip");
    var directLink = document.getElementById("dl-direct-link");
    if (!modal || !form) return;

    var lastPlatform = "unknown";

    function open(href, platform) {
      lastPlatform = platform;
      if (directLink && href) directLink.setAttribute("href", href);
      if (tipEl) {
        if (platform === "win") {
          tipEl.textContent = "Run the .msi installer when it finishes — Pluks starts automatically with a 14-day Pro trial.";
        } else if (platform === "mac" || platform === "mac_intel") {
          tipEl.textContent = "Open the .dmg, drag Pluks to Applications, and grant Accessibility (~10s). Includes a 14-day Pro trial.";
        } else {
          tipEl.textContent = "Open the installer when it finishes — setup takes 10 seconds and includes a 14-day Pro trial.";
        }
      }
      if (errorEl) errorEl.hidden = true;
      if (doneEl) doneEl.hidden = true;
      modal.setAttribute("data-download-href", href || "");
      modal.classList.add("show");
      modal.setAttribute("aria-hidden", "false");
      trackSite("download_modal_opened", { platform: platform });
    }

    function close(via) {
      if (modal.classList.contains("show") && via) {
        trackSite("download_modal_closed", { platform: lastPlatform || "unknown", via: via });
      }
      modal.classList.remove("show");
      modal.setAttribute("aria-hidden", "true");
      if (errorEl) errorEl.hidden = true;
      try { sessionStorage.setItem("pluks_dl_ok", "1"); } catch (_) {}
    }

    // Delegated click handler: NEVER blocks the download. Starts the download
    // immediately and opens the non-blocking post-download drawer once/session.
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest(".btn-download") : null;
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href) return;

      var platform = platformFromHref(href, a);
      trackSite("download_started", {
        platform: platform,
        cta_location: ctaLocation(a),
        page: location.pathname || "/"
      });

      // Record for tests / diagnostics.
      try { window.__pluksLastDownload = href; } catch (_) {}

      if (sessionStorage.getItem("pluks_dl_ok") === "1") {
        // Already saw the tips modal this session — let the browser follow
        // the direct binary link naturally.
        return;
      }

      e.preventDefault();
      triggerFileDownload(href);
      open(href, platform);
    });

    closeBtn && closeBtn.addEventListener("click", function () { close("close_button"); });
    skipBtn && skipBtn.addEventListener("click", function () { close("skip_button"); });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) close("backdrop");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal.classList.contains("show")) close("escape");
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = (emailInput && emailInput.value || "").trim();
      var persona = (personaInput && personaInput.value) || "other";
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!emailOk) {
        if (errorEl) {
          errorEl.textContent = "Please enter a valid email, or click \u201cNo thanks\u201d to skip.";
          errorEl.hidden = false;
        }
        trackSite("download_form_invalid", { reason: "invalid_email" });
        return;
      }
      if (errorEl) errorEl.hidden = true;

      try {
        var leads = JSON.parse(localStorage.getItem("pluks_leads") || "[]");
        leads.push({ email: email, persona: persona, ts: new Date().toISOString() });
        localStorage.setItem("pluks_leads", JSON.stringify(leads));
      } catch (_) {}
      try { sessionStorage.setItem("pluks_dl_ok", "1"); } catch (_) {}

      postLeadToSheet({
        email: email,
        persona: persona,
        platform: lastPlatform || "unknown",
        referrer_host: (function () {
          try { return document.referrer ? new URL(document.referrer).hostname : ""; }
          catch (_) { return ""; }
        })(),
        user_agent: navigator.userAgent || ""
      });

      trackSite("download_form_submitted", {
        platform: lastPlatform || "unknown",
        persona: persona
      });

      if (doneEl) doneEl.hidden = false;
      close();
    });
  })();

  // ── 1-click copy for Homebrew / CLI install commands ────────────────────
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-copy-cmd]") : null;
    if (!btn) return;
    var cmd = btn.getAttribute("data-copy-cmd");
    if (!cmd) return;
    var badge = btn.querySelector(".brew-cmd-badge");
    function markCopied() {
      if (badge) {
        badge.textContent = "Copied ✓";
        setTimeout(function () { badge.textContent = "Copy"; }, 1800);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cmd).then(markCopied).catch(markCopied);
    } else {
      markCopied();
    }
    trackSite("download_started", {
      platform: "mac_brew",
      cta_location: ctaLocation(btn),
      page: location.pathname || "/"
    });
  });
})();
