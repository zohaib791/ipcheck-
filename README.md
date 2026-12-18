# IPCheck — Real-Time IP Address Checker

> ⚡ See what the internet sees. Public IP, geolocation, ISP/ASN, security signals, and WebRTC leak detection — all in your browser. No backend. No logs. No build step.

[![License: MIT](https://img.shields.io/badge/License-MIT-7c5cff?style=flat-square)](LICENSE)
[![No dependencies](https://img.shields.io/badge/dependencies-0-2ec4b6?style=flat-square)](#)
[![Size](https://img.shields.io/badge/size-~15%20KB-ff7a59?style=flat-square)](#)
[![Static site](https://img.shields.io/badge/deploy-Cloudflare%20Pages-7c5cff?style=flat-square)](#)

---

## ✨ What it does

A tiny, fast, privacy-respecting IP toolkit that runs **entirely in your browser**. It combines a public IP lookup with local browser checks so you can see both what the internet sees about you and what your browser might leak.

- 🌍 **Real-time public IP** — fetched on page load, refreshed on tab focus and reconnect
- 📍 **Geolocation** — city, region, country, coordinates, timezone, local time, currency
- 🏢 **Network info** — ISP, organization, ASN
- 🛡️ **Security signals** — proxy / VPN / Tor / hosting / anonymous flags + heuristic risk score
- 🕵️ **WebRTC leak check** — detects whether your browser exposes a local IP
- 🔎 **Lookup any IP** — IPv4 or IPv6, with shareable `?ip=8.8.8.8` URLs
- 🖥️ **Browser & connection panel** — user agent, platform, language, screen, network, connection type
- 🕘 **Recent lookups** — last 8 IPs stored locally, one click to re-check
- 🎨 **Custom theme** — midnight aurora palette (violet / coral / teal), dark + light modes, no Tailwind
- 📱 **Responsive** — mobile-first, `prefers-reduced-motion` aware
- 🔒 **Hardened** — strict CSP, HSTS, `X-Frame-Options: DENY`, no external fonts, no trackers
- 💰 **Ad-ready** — labelled ad slots, AdSense-ready pages, `ads.txt`, `_headers` CSP template

---

## 🚀 Why another IP checker?

Most IP checkers are slow ad walls that phone home. IPCheck is:

| | Typical IP checker | IPCheck |
|---|---|---|
| Backend server | ✅ Logs your IP | ❌ None |
| Page weight | 500 KB – 2 MB | **~15 KB** |
| Dependencies | Framework + bundler | **0** |
| Build step | Required | **None** |
| Trackers | Several | **None** |
| Providers used | 1 | **4 (auto-fallback)** |
| WebRTC leak check | Rarely | **Yes** |
| Self-hostable | No | **Yes, drag & drop** |

---

## 🧠 How it works

1. Your browser requests a public IP data endpoint. The API sees the source IP of that request.
2. The API returns location, ISP, ASN, timezone, currency, and security flags.
3. The page normalizes the response and falls back to the next provider if one fails.
4. A local WebRTC STUN check gathers candidate addresses and reports whether a private IP was exposed.

**Provider fallback chain** (all keyless, HTTPS, CORS-enabled):
