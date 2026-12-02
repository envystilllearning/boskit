/* boskit — logo SVG inline (tanpa file eksternal, aman untuk cetak) */
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%">
  <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#0c888a"/><stop offset="1" stop-color="#075e61"/>
  </linearGradient></defs>
  <path d="M60 6 L104 26 V64 C104 89 84 106 60 114 C36 106 16 89 16 64 V26 Z" fill="url(#lg)"/>
  <path d="M60 14 L96 31 V63 C96 84 80 99 60 106 C40 99 24 84 24 63 V31 Z" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".55"/>
  <text x="60" y="60" text-anchor="middle" font-family="Georgia,serif" font-size="34" font-weight="bold" fill="#fff">B</text>
  <text x="60" y="84" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" font-weight="bold" fill="#c9eded" letter-spacing="2">BOS</text>
</svg>`;

/* Logo sekolah: pakai upload profil bila ada, kalau tidak pakai LOGO_SVG */
function logoSekolah(s) {
  const up = s && s.logo;
  if (up && /^data:image\//.test(up)) {
    return `<img src="${esc(up)}" alt="Logo" style="width:100%;height:100%;object-fit:contain">`;
  }
  return LOGO_SVG;
}
