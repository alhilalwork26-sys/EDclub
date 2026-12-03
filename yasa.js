// EDrun × Yasa Coffee: peta 3D rute dari dan ke Yasa Coffee, plus tombol bagikan
(() => {
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Bagikan ---------- */
  const URL_SHORT = 'https://edsocialclub.vercel.app/yasa';
  const TEXT = 'Ikut EDrun × Yasa Coffee! Sabtu 19:00, lari santai ±5 km dari dan ke Yasa Coffee, Ngagel. Dapat refreshment buah & infused water plus diskon 20% minuman ☕ Lihat rute 3D-nya:';
  const toast = $('yaToast');
  let toastTimer = 0;
  const say = (msg) => {
    toast.textContent = msg; toast.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  };
  $('yaWa').href = `https://wa.me/?text=${encodeURIComponent(`${TEXT}\n${URL_SHORT}`)}`;
  $('yaCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(URL_SHORT); say('Link disalin'); }
    catch (e) { say(`Salin manual: ${URL_SHORT.replace('https://', '')}`); }
  });
  if (navigator.share) {
    const btn = $('yaShare');
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      try { await navigator.share({ title: 'EDrun × Yasa Coffee', text: TEXT, url: URL_SHORT }); }
      catch (e) { /* dibatalkan */ }
    });
  }

  /* ---------- Daftar (Google Form) ---------- */
  // Tempel link Google Form pendaftaran di sini; semua tombol Daftar ikut memakainya
  const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdA07iiL5dhXQfue5SQfeCOU-id2FwG5gAt1si4z08PBJDPrw/viewform';
  document.querySelectorAll('[data-daftar]').forEach((a) => {
    if (FORM_URL) { a.href = FORM_URL; a.target = '_blank'; a.rel = 'noopener'; return; }
    a.addEventListener('click', (e) => { e.preventDefault(); say('Form pendaftaran segera dibuka 🙌'); });
  });

  // Bar Daftar melayang: muncul setelah hero lewat, sembunyi saat tombol Daftar lain atau footer terlihat
  const dock = $('yaDock');
  if (dock) {
    const seen = new Set();
    const update = () => {
      const on = window.scrollY > window.innerHeight * 0.6 && seen.size === 0;
      dock.classList.toggle('is-on', on);
      dock.inert = !on;
      document.body.classList.toggle('has-dock', on);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
      update();
    });
    document.querySelectorAll('[data-daftar-inline], .footer').forEach((t) => io.observe(t));
    addEventListener('scroll', update, { passive: true });
  }

  /* ---------- Peta 3D ---------- */
  const frame = $('yaFrame');
  if (!frame || !window.maplibregl || !window.YASAROUTE) return;
  const coords = window.YASAROUTE.coordinates;
  const RAD = Math.PI / 180, RUN_MS = 26000, WATER_M = 2700;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const haversine = (a, b) => {
    const dLat = (b[1] - a[1]) * RAD, dLng = (b[0] - a[0]) * RAD;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(s));
  };
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + haversine(coords[i - 1], coords[i]));
  const total = cum[cum.length - 1];
  const pointAt = (d) => {
    d = clamp(d, 0, total);
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; cum[mid] <= d ? (lo = mid) : (hi = mid); }
    const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1), a = coords[lo], b = coords[hi];
    return { idx: lo, pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
  };
  const bearingOf = (a, b) => {
    const dLng = (b[0] - a[0]) * RAD, la = a[1] * RAD, lb = b[1] * RAD;
    return (Math.atan2(Math.sin(dLng) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(dLng)) / RAD + 360) % 360;
  };
  const angleDiff = (a, b) => ((b - a + 540) % 360) - 180;
  const ease = (p) => 0.5 - Math.cos(Math.PI * p) / 2;
  const fmtKm = (m) => (m / 1000).toFixed(1).replace('.', ',');

  const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
  const OVERVIEW = { padding: { top: 100, bottom: 110, left: 60, right: 60 }, pitch: 55, bearing: 24 };
  // cameraForBounds mengabaikan pitch: mulai sedikit lebih dekat, lalu mundur sampai semua titik rute muat di bingkai
  const overviewCamera = () => {
    const box = map.getContainer().getBoundingClientRect();
    // di layar sempit rute melebar ke tepi supaya penandanya tidak berdesakan
    const pad = box.width < 560 ? { top: 90, bottom: 130, left: 18, right: 18 } : OVERVIEW.padding;
    const cam = map.cameraForBounds(bounds, { padding: pad, bearing: OVERVIEW.bearing, pitch: 0 });
    const prev = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
    const target = (zoom) => ({ center: cam.center, zoom, pitch: OVERVIEW.pitch, bearing: OVERVIEW.bearing });
    const fits = () => coords.every((c) => {
      const p = map.project(c);
      return p.x >= pad.left && p.x <= box.width - pad.right && p.y >= pad.top && p.y <= box.height - pad.bottom;
    });
    let zoom = cam.zoom + 0.5;
    for (let i = 0; i < 15; i++) { map.jumpTo(target(zoom)); if (fits()) break; zoom -= 0.1; }
    map.jumpTo(prev);
    return target(zoom);
  };

  const map = new maplibregl.Map({
    container: 'yaMap', style: 'https://tiles.openfreemap.org/styles/dark', bounds, fitBoundsOptions: OVERVIEW,
    pitch: OVERVIEW.pitch, bearing: OVERVIEW.bearing, maxPitch: 75, antialias: true, cooperativeGestures: true,
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const runner = new maplibregl.Marker({ element: el('ya-runner', '<i></i>') }).setLngLat(coords[0]);
  const line = (c) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c } });

  // Warna peta: espresso dengan jalan kayu manis
  const TINT = {
    background: ['background-color', '#17100b'], water: ['fill-color', '#16242c'], waterway: ['line-color', '#1d3440'],
    landuse_residential: ['fill-color', '#1d140e'], landcover_wood: ['fill-color', '#1f2116'], landuse_park: ['fill-color', '#1f2116'],
    highway_path: ['line-color', '#4a3424'], highway_minor: ['line-color', '#3e2c20'], highway_major_casing: ['line-color', 'rgba(227,168,102,0.18)'],
    highway_major_inner: ['line-color', '#5a4130'], highway_major_subtle: ['line-color', '#5a4130'],
  };

  map.on('load', () => {
    Object.entries(TINT).forEach(([id, [prop, color]]) => { if (map.getLayer(id)) map.setPaintProperty(id, prop, color); });
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    map.addLayer({
      id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13,
      paint: {
        // gedung makin tinggi makin berwarna karamel
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#2a1d14', 20, '#3d2a1d', 50, '#6b4128', 100, '#c2652a', 200, '#ffd29a'],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.94,
      },
    }, firstSymbol);
    const L = { 'line-cap': 'round', 'line-join': 'round' };
    map.addSource('route', { type: 'geojson', data: line(coords) });
    map.addSource('run', { type: 'geojson', data: line([coords[0], coords[0]]) });
    map.addLayer({ id: 'route-base', type: 'line', source: 'route', layout: L, paint: { 'line-color': '#f4e7d4', 'line-opacity': 0.3, 'line-width': 4, 'line-dasharray': [1, 2] } });
    map.addLayer({ id: 'run-glow', type: 'line', source: 'run', layout: L, paint: { 'line-color': '#e3a866', 'line-opacity': 0.35, 'line-width': 26, 'line-blur': 16 } });
    map.addLayer({ id: 'run-line', type: 'line', source: 'run', layout: L, paint: { 'line-color': '#e3a866', 'line-width': 6 } });
    map.addLayer({ id: 'run-core', type: 'line', source: 'run', layout: L, paint: { 'line-color': '#fff8ee', 'line-opacity': 0.9, 'line-width': 1.8 } });

    new maplibregl.Marker({ element: el('ya-pin', '<i>☕</i><span><em>Start &amp; finish · </em>Yasa Coffee</span>') }).setLngLat(coords[0]).addTo(map);
    for (let k = 1; k * 1000 < total - 300; k++) {
      new maplibregl.Marker({ element: el('ya-km', `<span>${k}<em> km</em></span>`) }).setLngLat(pointAt(k * 1000).pos).addTo(map);
    }
    // Pos air: Indomaret setelah Makam Ngagel, km 2,7
    new maplibregl.Marker({ element: el('ya-pin ya-pin--water', '<i>💧</i><span>Pos air · km 2,7<small>Indomaret</small></span>') }).setLngLat(pointAt(WATER_M).pos).addTo(map);

    map.jumpTo(overviewCamera());
    frame.classList.add('is-ready');
    new IntersectionObserver((entries, io) => {
      if (entries[0].isIntersecting) { io.disconnect(); play(); }
    }, { threshold: 0.45 }).observe(frame);
  });

  const hudKm = $('yaKm'), hudPct = $('yaPct'), fill = $('yaFill');
  const btnPlay = $('yaPlay'), btnFollow = $('yaFollow'), btnOverview = $('yaOverview');
  let follow = true, running = false, raf = 0, smooth = 0;

  const drawTo = (d) => {
    const { idx, pos } = pointAt(d);
    map.getSource('run').setData(line([...coords.slice(0, idx + 1), pos]));
    runner.setLngLat(pos);
    const p = d / total;
    hudKm.textContent = fmtKm(d);
    hudPct.textContent = Math.round(p * 100);
    fill.style.transform = `scaleY(${p})`;
    return pos;
  };
  const finish = () => {
    running = false;
    frame.classList.remove('is-running'); frame.classList.add('is-done');
    btnPlay.textContent = 'Putar ulang';
    map.easeTo({ ...overviewCamera(), duration: 3000, essential: true });
  };
  const step = (t0) => (now) => {
    const p = Math.min((now - t0) / RUN_MS, 1);
    const d = ease(p) * total;
    const pos = drawTo(d);
    if (follow) {
      smooth += angleDiff(smooth, bearingOf(pos, pointAt(Math.min(d + 120, total)).pos)) * 0.05;
      map.jumpTo({ center: pos, bearing: smooth, pitch: 62, zoom: 16.3 });
    }
    if (p < 1) raf = requestAnimationFrame(step(t0)); else finish();
  };
  const play = () => {
    cancelAnimationFrame(raf);
    running = true;
    frame.classList.remove('is-done'); frame.classList.add('is-running');
    runner.addTo(map);
    drawTo(0);
    if (reduce) { drawTo(total); finish(); return; }
    smooth = bearingOf(coords[0], pointAt(120).pos);
    const go = () => { if (running) raf = requestAnimationFrame(step(performance.now())); };
    if (follow) { map.flyTo({ center: coords[0], zoom: 16.3, pitch: 62, bearing: smooth, duration: 2600, essential: true }); setTimeout(go, 2700); }
    else { map.easeTo({ ...overviewCamera(), duration: 1000 }); setTimeout(go, 1100); }
  };
  const setFollow = (on) => {
    follow = on;
    btnFollow.setAttribute('aria-pressed', String(on));
    btnFollow.textContent = on ? 'Kamera ikuti pelari' : 'Kamera bebas';
  };

  btnPlay.addEventListener('click', () => { if (map.loaded()) play(); });
  btnFollow.addEventListener('click', () => {
    setFollow(!follow);
    if (!follow && running) map.easeTo({ ...overviewCamera(), duration: 1200 });
  });
  btnOverview.addEventListener('click', () => { setFollow(false); map.easeTo({ ...overviewCamera(), duration: 1400 }); });
  map.on('dragstart', () => { if (running && follow) setFollow(false); });
})();
