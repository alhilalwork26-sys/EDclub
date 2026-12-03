// Google Analytics 4 untuk seluruh situs ED Club.
// Tempel Measurement ID (format G-XXXXXXXXXX) di GA_ID; selama kosong, tidak ada data yang dikirim.
(() => {
  const GA_ID = 'G-DML8LEG5YN';
  // Jangan hitung kunjungan saat situs dibuka di komputer sendiri (server lokal)
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!/^G-[A-Z0-9]+$/.test(GA_ID) || local) return;

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);

  // Klik tombol Daftar (Google Form) jadi event sendiri supaya mudah dihitung di GA
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-daftar]');
    if (!a) return;
    window.gtag('event', 'daftar_click', {
      posisi: a.dataset.pos || 'lainnya',
      halaman: location.pathname,
    });
  }, true);
})();
