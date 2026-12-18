(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const setText = (id, v) => { const el = $(id); if (el) el.textContent = v == null || v === '' ? '—' : String(v); };
  const show = (el, on) => { if (el) el.classList.toggle('hidden', !on); };

  const saved = localStorage.getItem('ipcheck-theme');
  if (saved) document.documentElement.dataset.theme = saved;
  else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) document.documentElement.dataset.theme = 'light';
  $('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ipcheck-theme', next); } catch (_) {}
  });
  if ($('year')) $('year').textContent = new Date().getFullYear();

  if (!$('ip-value')) return;

  function flag(cc) {
    if (!cc || cc.length !== 2) return '🌐';
    return cc.toUpperCase().replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)));
  }
  function countryName(code) {
    if (!code) return '';
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; }
    catch (_) { return code; }
  }
  function isIP(s) {
    const v4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
    const v6 = /^[0-9a-fA-F:]+$/;
    return v4.test(s) || (v6.test(s) && s.includes(':'));
  }
  function setStatus(text, mode) {
    const pill = $('status-pill'); const st = $('status-text');
    if (pill) pill.dataset.mode = mode || 'live';
    if (st) st.textContent = text;
  }
  function showError(msg) {
    const box = $('error-box'); if (!box) return;
    if (msg) { box.textContent = msg; box.classList.remove('hidden'); }
    else box.classList.add('hidden');
  }

  function parseWhois(d) {
    if (d.success === false) throw new Error(d.message || 'Invalid IP');
    return {
      ip: d.ip, city: d.city, region: d.region, country: d.country, countryCode: d.country_code,
      isp: (d.connection && (d.connection.isp || d.connection.org)) || '',
      asn: (d.connection && d.connection.asn) || '',
      org: (d.connection && d.connection.org) || '',
      timezone: (d.timezone && d.timezone.id) || '',
      utcOffset: (d.timezone && d.timezone.utc_offset) || '',
      latitude: d.latitude, longitude: d.longitude,
      currency: d.currency && d.currency.code ? d.currency.code + (d.currency.name ? ' · ' + d.currency.name : '') : '',
      security: d.security || null, source: 'ipwho.is'
    };
  }
  function parseIpapi(d) {
    if (d.error) throw new Error(d.reason || 'ipapi.co error');
    return {
      ip: d.ip, city: d.city, region: d.region, country: d.country_name, countryCode: d.country_code,
      isp: d.org || '', asn: d.asn || '', org: d.org || '',
      timezone: d.timezone || '', utcOffset: d.utc_offset || '',
      latitude: d.latitude, longitude: d.longitude,
      currency: d.currency_code || '', security: null, source: 'ipapi.co'
    };
  }
  function parseIpinfo(d) {
    if (d.bogon) throw new Error('Private IP');
    const parts = (d.loc || '').split(',').map(Number);
    const org = d.org || '';
    return {
      ip: d.ip, city: d.city, region: d.region,
      country: countryName(d.country), countryCode: d.country,
      isp: org, asn: org.split(' ')[0] || '', org,
      timezone: d.timezone || '', utcOffset: '',
      latitude: parts[0], longitude: parts[1],
      currency: '', security: null, source: 'ipinfo.io'
    };
  }
  function parseFreeipapi(d) {
    return {
      ip: d.ipAddress, city: d.cityName, region: d.regionName,
      country: d.countryName, countryCode: d.countryCode,
      isp: d.asnOrganization || '', asn: d.asn ? 'AS' + d.asn : '', org: d.asnOrganization || '',
      timezone: d.timeZone || '', utcOffset: '',
      latitude: d.latitude, longitude: d.longitude,
      currency: '', security: null, source: 'freeipapi.com'
    };
  }
  const PROVIDERS = [
    { name: 'ipwho.is', url: ip => 'https://ipwho.is/' + (ip ? encodeURIComponent(ip) : ''), parse: parseWhois },
    { name: 'ipapi.co', url: ip => ip ? 'https://ipapi.co/' + encodeURIComponent(ip) + '/json/' : 'https://ipapi.co/json/', parse: parseIpapi },
    { name: 'ipinfo.io', url: ip => ip ? 'https://ipinfo.io/' + encodeURIComponent(ip) + '/json' : 'https://ipinfo.io/json', parse: parseIpinfo },
    { name: 'freeipapi.com', url: ip => ip ? 'https://freeipapi.com/api/json/' + encodeURIComponent(ip) : 'https://freeipapi.com/api/json', parse: parseFreeipapi }
  ];

  async function fetchJSON(url, timeout = 6500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  const state = { data: null, busy: false, seq: 0 };

  function setLoading() {
    setStatus('Checking…', 'loading');
    setText('last-updated', '—');
    showError('');
  }

  async function lookup(ip = '', opts = {}) {
    const my = ++state.seq;
    state.busy = true;
    if (!opts.silent) setLoading();
    let lastErr = null;
    for (const p of PROVIDERS) {
      try {
        const raw = await fetchJSON(p.url(ip));
        if (my !== state.seq) return null;
        const data = p.parse(raw);
        if (!data || !data.ip) throw new Error('Bad payload');
        state.data = data;
        render(data);
        addHistory(data);
        if (!opts.silent) showError('');
        state.busy = false;
        return data;
      } catch (e) { lastErr = e; }
    }
    if (my !== state.seq) return null;
    state.busy = false;
    if (opts.silent && state.data) { setStatus('Update failed', 'error'); return null; }
    setStatus('Lookup failed', 'error');
    showError('Could not fetch IP data. ' + (lastErr && lastErr.message ? lastErr.message : 'Try again.'));
    return null;
  }

  function computeRisk(sec) {
    if (!sec) return null;
    let s = 0;
    if (sec.proxy) s += 25;
    if (sec.vpn) s += 25;
    if (sec.tor) s += 35;
    if (sec.hosting) s += 15;
    if (sec.anonymous) s += 10;
    return Math.min(100, s);
  }
  function riskLabel(r) {
    if (r === null) return 'Unknown';
    if (r === 0) return 'Clean';
    if (r <= 30) return 'Low';
    if (r <= 60) return 'Medium';
    return 'High';
  }
  function renderBadges(sec) {
    const wrap = $('badges'); if (!wrap) return;
    wrap.textContent = '';
    if (!sec) {
      const b = document.createElement('span');
      b.className = 'badge off';
      b.textContent = 'Security signals unavailable';
      wrap.appendChild(b);
      return;
    }
    const defs = [['proxy', 'Proxy'], ['vpn', 'VPN'], ['tor', 'Tor'], ['hosting', 'Hosting / DC'], ['anonymous', 'Anonymous']];
    for (const [key, label] of defs) {
      const on = !!sec[key];
      const b = document.createElement('span');
      b.className = 'badge ' + (on ? 'on' : 'off');
      b.textContent = (on ? '● ' : '○ ') + label;
      wrap.appendChild(b);
    }
  }
  function renderRisk(sec) {
    const r = computeRisk(sec);
    const bar = $('risk-bar'), pill = $('risk-pill');
    if (r === null) {
      if (bar) bar.style.width = '0%';
      setText('risk-value', '—');
      setText('risk-pill', 'Risk unknown');
      if (pill) pill.dataset.level = 'unknown';
      renderBadges(null);
      return;
    }
    if (bar) bar.style.width = r + '%';
    setText('risk-value', r + '/100 · ' + riskLabel(r));
    setText('risk-pill', 'Risk ' + r + '/100');
    if (pill) pill.dataset.level = r <= 30 ? 'low' : r <= 60 ? 'medium' : 'high';
    renderBadges(sec);
  }

  function updateLocalTime() {
    const d = state.data;
    if (!d || !d.timezone) { setText('localtime-value', '—'); return; }
    try {
      const t = new Intl.DateTimeFormat(undefined, { timeZone: d.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
      setText('localtime-value', t);
    } catch (_) { setText('localtime-value', '—'); }
  }

  function render(d) {
    state.data = d;
    setText('ip-value', d.ip);
    setText('country-value', (flag(d.countryCode) + ' ' + (d.country || '')).trim());
    setText('country-stat', d.country || '—');
    setText('city-value', d.city || '—');
    setText('region-value', d.region || '—');
    setText('isp-value', d.isp || '—');
    setText('asn-value', d.asn || '—');
    setText('timezone-value', d.timezone ? d.timezone + (d.utcOffset ? ' · UTC' + d.utcOffset : '') : '—');
    const lat = Number(d.latitude), lon = Number(d.longitude);
    setText('coords-value', Number.isFinite(lat) && Number.isFinite(lon) ? lat.toFixed(2) + ', ' + lon.toFixed(2) : '—');
    setText('currency-value', d.currency || '—');
    setText('source-value', d.source ? 'via ' + d.source : '');
    renderRisk(d.security);
    updateLocalTime();
    setStatus('Live', 'live');
    setText('last-updated', 'Updated ' + new Date().toLocaleTimeString());
  }

  function renderBrowser() {
    setText('ua-value', navigator.userAgent);
    setText('platform-value', navigator.platform || '—');
    setText('language-value', navigator.language || '—');
    setText('screen-value', screen.width + '×' + screen.height + ' @ ' + (window.devicePixelRatio || 1) + 'x');
    setText('online-value', navigator.onLine ? 'Online' : 'Offline');
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    setText('conn-value', c && c.effectiveType ? c.effectiveType.toUpperCase() : '—');
  }

  async function detectLocalIP() {
    if (!('RTCPeerConnection' in window)) { setText('webrtc-value', 'Not supported'); return; }
    const ip = await new Promise(resolve => {
      let pc;
      try { pc = new RTCPeerConnection({ iceServers: [] }); } catch (_) { resolve(null); return; }
      const finish = v => { try { pc.close(); } catch (_) {} resolve(v); };
      const timer = setTimeout(() => finish(null), 2500);
      pc.createDataChannel('x');
      pc.onicecandidate = e => {
        if (!e.candidate) return;
        const m = e.candidate.candidate.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
        if (m && !m[1].startsWith('0.')) { clearTimeout(timer); finish(m[1]); }
      };
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => finish(null));
    });
    setText('webrtc-value', ip || 'No local IP exposed');
  }

  function readHistory() {
    try { const a = JSON.parse(localStorage.getItem('ipcheck-history') || '[]'); return Array.isArray(a) ? a : []; }
    catch (_) { return []; }
  }
  function addHistory(d) {
    if (!d || !d.ip) return;
    const arr = readHistory();
    const item = { ip: d.ip, city: d.city || '', cc: d.countryCode || '', ts: Date.now() };
    const next = [item, ...arr.filter(x => x.ip !== d.ip)].slice(0, 8);
    try { localStorage.setItem('ipcheck-history', JSON.stringify(next)); } catch (_) {}
    renderHistory(next);
  }
  function renderHistory(items) {
    const wrap = $('history'); if (!wrap) return;
    wrap.textContent = '';
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'muted small';
      p.textContent = 'No recent lookups yet.';
      wrap.appendChild(p);
      return;
    }
    for (const it of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = flag(it.cc) + ' ' + it.ip + (it.city ? ' · ' + it.city : '');
      btn.addEventListener('click', () => {
        const input = $('lookup-input'); if (input) input.value = it.ip;
        const url = new URL(location.href); url.searchParams.set('ip', it.ip); history.replaceState(null, '', url);
        lookup(it.ip);
      });
      wrap.appendChild(btn);
    }
  }

  function currentIP() { return new URLSearchParams(location.search).get('ip') || ''; }

  function initChecker() {
    const initial = currentIP();
    const input = $('lookup-input');
    if (input && initial) input.value = initial;

    renderBrowser();
    detectLocalIP();
    renderHistory(readHistory());
    lookup(initial);

    setInterval(updateLocalTime, 1000);

    $('lookup-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const raw = (input && input.value ? input.value.trim() : '');
      if (!raw) return;
      if (!isIP(raw)) { showError('Enter a valid IPv4 or IPv6 address.'); return; }
      const url = new URL(location.href); url.searchParams.set('ip', raw); history.replaceState(null, '', url);
      lookup(raw);
    });

    $('my-ip-btn')?.addEventListener('click', () => {
      const url = new URL(location.href); url.searchParams.delete('ip'); history.replaceState(null, '', url);
      if (input) input.value = '';
      lookup('');
    });

    $('refresh-btn')?.addEventListener('click', () => lookup(currentIP()));

    $('copy-btn')?.addEventListener('click', async () => {
      const ip = state.data && state.data.ip;
      if (!ip) return;
      const btn = $('copy-btn');
      try {
        await navigator.clipboard.writeText(ip);
        if (btn) { const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1200); }
      } catch (_) { if (btn) btn.textContent = 'Press Ctrl+C'; }
    });

    $('clear-history')?.addEventListener('click', () => {
      try { localStorage.removeItem('ipcheck-history'); } catch (_) {}
      renderHistory([]);
    });

    window.addEventListener('online', () => { renderBrowser(); lookup(currentIP(), { silent: true }); });
    window.addEventListener('offline', renderBrowser);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !state.busy) lookup(currentIP(), { silent: true });
    });
  }

  initChecker();
})();