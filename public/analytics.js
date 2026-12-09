// Optional privacy-light player heartbeat for Arrow Escape. Configure public/supabase-config.json.
(async function () {
  try {
    const cfg = await fetch('/supabase-config.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
    if (!cfg?.url || !cfg?.anonKey) return;
    const base = cfg.url.replace(/\/$/, '');
    const key = cfg.anonKey;
    const storageKey = 'arrow_escape_analytics_session';
    let sid = sessionStorage.getItem(storageKey);
    if (!sid) { sid = crypto.randomUUID(); sessionStorage.setItem(storageKey, sid); }
    const device = /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
    const beat = () => fetch(base + '/rest/v1/rpc/track_arrow_player', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key },
      body: JSON.stringify({ p_session_id: sid, p_device: device })
    }).catch(() => {});
    beat(); setInterval(beat, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) beat(); });
  } catch (_) { /* Analytics is optional; never block gameplay. */ }
})();
