/**
 * Pluks website interactive demo.
 * When the user selects text in #demo-text, show a "Snagged!" toast
 * and copy it to clipboard — demonstrating exactly what the app does.
 */
(function () {
  const demoText = document.getElementById("demo-text");
  const toast = document.getElementById("demo-toast");
  const toastText = document.getElementById("demo-toast-text");

  if (!demoText || !toast || !toastText) return;

  let toastTimeout;
  let demoFirstAt = 0;
  let demoSelections = 0;

  function showToast(text) {
    const preview =
      text.length > 30 ? "\u201c" + text.slice(0, 30) + "\u2026\u201d" : "\u201c" + text + "\u201d";
    toastText.textContent = "Snagged! " + preview;
    toast.classList.add("show");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(function () {
      toast.classList.remove("show");
    }, 2400);
  }

  function handleSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    const selectedText = sel.toString().trim();
    if (!selectedText) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(selectedText).catch(function () {
        try { document.execCommand("copy"); } catch (_) {}
      });
    } else {
      try { document.execCommand("copy"); } catch (_) {}
    }

    showToast(selectedText);

    // Anonymous bucketed instrumentation — never sends the selected text.
    try {
      if (window.Pluks && window.Pluks.track) {
        if (!demoFirstAt) demoFirstAt = Date.now();
        demoSelections++;
        window.Pluks.track("demo_interacted", {
          selection_chars_bucket: window.Pluks.bucket(selectedText.length)
        });
        if (demoSelections === 3) {
          window.Pluks.track("demo_completed", {
            time_to_complete_ms: Date.now() - demoFirstAt
          });
        }
      }
    } catch (_) {}
  }

  document.addEventListener("mouseup", function () {
    setTimeout(handleSelection, 10);
  });
  document.addEventListener("keyup", function (e) {
    if (e.shiftKey || e.key === "Shift" || (e.key && e.key.startsWith("Arrow"))) {
      setTimeout(handleSelection, 10);
    }
  });

  function trackSite(event, props) {
    try {
      if (window.Pluks && window.Pluks.track) window.Pluks.track(event, props || {});
    } catch (_) {}
  }

  // Cross-device E2EE sync & direct Android APK launch tracking.
  (function crossDeviceLaunch() {
    const section = document.getElementById("cross-device");
    const apkBtn = document.getElementById("dl-android-apk");

    if (apkBtn) {
      apkBtn.addEventListener("click", function () {
        trackSite("download_clicked", {
          platform: "android_apk",
          cta_location: "cross_device"
        });
      });
    }

    if (section && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(function (entries) {
        if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
        trackSite("cross_device_teaser_viewed", {});
        observer.disconnect();
      }, { threshold: 0.35 });
      observer.observe(section);
    }
  })();
})();
