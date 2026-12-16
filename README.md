# Pluks — Select-to-Copy Clipboard Manager for macOS, Windows & Android

**Select text. It's already copied.**

[Pluks](https://pluks.app/) is a tiny (< 10 MB), native Rust + Tauri clipboard manager and X-Windows-style select-to-copy utility for **macOS 11+**, **Windows 10/11**, and **Android 8.0+**. Highlight any text with your mouse or trackpad and it's copied automatically—no `⌘C` or `Ctrl+C` required—while keeping a fast, searchable, 100% local clipboard history (`⌘⇧V` / `Ctrl+Shift+V`).

- **Website:** [https://pluks.app](https://pluks.app/)
- **Pluks Pro ($9 one-time, 14-day free trial):** [https://pluks.app/pro/](https://pluks.app/pro/)
- **Latest Releases:** [Releases](https://github.com/darth-pixit/pluks-releases/releases/latest)
- **Homebrew Tap:** [darth-pixit/homebrew-tap](https://github.com/darth-pixit/homebrew-tap)

---

## Install

### macOS (Apple Silicon & Intel — Universal Binary)

**Via Homebrew (recommended):**
```bash
brew install --cask darth-pixit/tap/pluks
```

**Direct installer:**
- Download the latest universal `.dmg` from [pluks.app](https://pluks.app/#download) or [Releases](https://github.com/darth-pixit/pluks-releases/releases/latest).
- Signed and notarized with Apple Developer ID.

### Windows 10 / 11 (64-bit)

- Download the latest `.msi` installer from [pluks.app](https://pluks.app/#download) or [Releases](https://github.com/darth-pixit/pluks-releases/releases/latest).
- Install- and run-tested on every release.

### Android (Companion APK for Cross-Device Sync)

- Direct signed APK (Android 8.0+): [Pluks-android-latest.apk](https://github.com/darth-pixit/pluks-releases/releases/download/android-latest/Pluks-android-latest.apk)
- SHA-256 checksum & release notes: [android-latest](https://github.com/darth-pixit/pluks-releases/releases/tag/android-latest)

---

## Key Features

- **Automatic select-to-copy (system-wide):** Drag or double-click any text in any app and it lands on your clipboard automatically. Optional press-and-hold paste lets you copy and paste without touching the keyboard.
- **Searchable local clipboard history (200 clips free forever):** Press `⌘⇧V` (Mac) or `Ctrl+Shift+V` (Windows) to search text snippets, links, code, screenshots, and screen recordings.
- **100% local-first & privacy-safe:** Automatically detects and skips macOS secure text inputs and concealed password-manager clipboard entries (`org.nspasteboard.ConcealedType` / Windows clipboard exclusion flags). Copied text never leaves your device by default.
- **Tiny native footprint:** Built in Rust with Tauri—under 10 MB (not Electron), instant launch, minimal memory.
- **Pluks Pro (optional $9 one-time unlock, 14-day free trial, no subscription):**
  - **End-to-end encrypted Cross-Device Sync** (Mac, Windows & Android) over direct LAN or zero-knowledge XChaCha20-Poly1305 cloud relay, paired via QR or 6-word SPAKE2 code.
  - **Unlimited clipboard history** (lifts the 200-clip free window).
  - **Saved clips tab** for permanent snippets that never roll off.
  - **Draft Recovery (Mac & Windows):** Recover accidentally deleted text or swallowed prompts locally without keystroke logging.

---

## How Pluks Compares (2026)

| Feature | Pluks | Maccy | Paste | Raycast | Ditto |
|---|---|---|---|---|---|
| **Price** | **Free** (optional $9 once Pro) | Free (GitHub) / $9.99 MAS | $29.99/yr or $89.99 lifetime | Free core · $8/mo Pro | Free |
| **System-wide select-to-copy** | **Yes** | No | No | No | No |
| **Platforms** | **macOS, Windows, Android** | macOS | macOS, iOS | macOS, Windows, iOS | Windows |
| **Searchable history** | **200 free · Unlimited (Pro)** | 200 default | Unlimited | 3 months free | Unlimited |
| **Cross-device clipboard sync** | **E2EE LAN + Cloud (Pro)** | No | iCloud | Clips don't sync | LAN |
| **Local-first by default** | **Yes** | Yes | iCloud when syncing | Yes | Yes |
| **Draft Recovery** | **Yes (Pro)** | No | No | No | No |

Detailed head-to-head guides: [Pluks vs. Paste](https://pluks.app/articles/paste-app-alternative.html) · [Pluks vs. Maccy](https://pluks.app/articles/maccy-alternative.html) · [Ditto & Win+V Alternative](https://pluks.app/articles/ditto-and-win-v-alternative.html) · [Mac & Windows Clipboard Manager Guide](https://pluks.app/articles/clipboard-manager-for-mac-and-windows.html)

---

## About This Repository

This repository hosts the public release binaries, signed update manifests (`latest.json`), and SHA-256 checksums for Pluks. Application source code is maintained privately.

Questions, feedback, or bug reports: `parth.dixit@alumni.iitd.ac.in`
