/* boskit-web — halaman Monitoring (dari ide Panel Admin: rekap kepatuhan & rasio pajak).
   Semua data dari perangkat sendiri; tidak ada server. */

const KEC_BATAS_KEPATUHAN = 80; // skor minimal dianggap patuh

// Catatan keamanan: semua nilai dari input pengguna pada template di bawah dibungkus esc().
// innerHTML dipakai karena strukturnya statis dan isinya sudah di-escape -> aman.
function renderMonitoring() {
  const rows = daftar();
  const belanja = rows.filter(r => Number(r.pengeluaran || 0) > 0);
  const temuan = periksa(rows, state.sekolah);
  const sk = skor(rows, temuan);

  const totalKeluar = belanja.reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const totalPajak = belanja.reduce((a, r) => a + Number(r.pajak || 0), 0);
  const rasioPajak = totalKeluar ? (totalPajak / totalKeluar * 100) : 0;
  const denganPajak = belanja.filter(r => Number(r.pajak || 0) > 0).length;

  // rekap per bulan
  const perBulan = {};
  belanja.forEach(r => {
    const b = String(r.tanggal || '').slice(0, 7);
    perBulan[b] = perBulan[b] || { n: 0, total: 0, pajak: 0 };
    perBulan[b].n++; perBulan[b].total += Number(r.pengeluaran || 0); perBulan[b].pajak += Number(r.pajak || 0);
  });
  const bulanKeys = Object.keys(perBulan).sort();
  const maxBulan = Math.max(1, ...bulanKeys.map(b => perBulan[b].total));

  // temuan per tingkat + per transaksi
  const perTingkat = { berat: 0, sedang: 0, ringan: 0 };
  temuan.forEach(t => { perTingkat[t.level] = (perTingkat[t.level] || 0) + 1; });
  const idBermasalah = new Set(temuan.filter(t => t.id != null).map(t => t.id));
  const patuh = belanja.filter(r => !idBermasalah.has(r.id)).length;
  const persenPatuh = belanja.length ? (patuh / belanja.length * 100) : 100;

  // 5 transaksi terbesar tanpa pajak (indikasi potensi temuan)
  const tanpaPajak = belanja.filter(r => !Number(r.pajak || 0))
    .sort((a, b) => Number(b.pengeluaran || 0) - Number(a.pengeluaran || 0)).slice(0, 5);

  const barisBulan = bulanKeys.map(b => {
    const d = perBulan[b];
    const w = Math.round(d.total / maxBulan * 100);
    return `<tr>
      <td>${esc(b)}</td><td class="num">${d.n}</td>
      <td class="num">${rupiah(d.total)}</td>
      <td><div style="background:#eef4f4;border-radius:4px;height:14px;position:relative">
        <div style="position:absolute;inset:0;width:${w}%;background:#0c888a;border-radius:4px"></div></div></td>
      <td class="num">${rupiah(d.pajak)}</td></tr>`;
  }).join('') || `<tr><td colspan="5" class="muted">Belum ada data.</td></tr>`;

  $('#page-monitoring').innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <h1 style="margin:0">Monitoring &amp; Kepatuhan</h1>
      <button class="btn ghost small" style="margin-left:auto" onclick="eksporXlsx()">Ekspor Excel</button>
    </div>

    <div class="cards" style="margin-top:14px">
      <div class="card"><div class="lbl">Kesiapan SPJ</div><div class="val">${sk.total}%</div>
        <div class="sub">${patuh}/${belanja.length} transaksi bersih</div></div>
      <div class="card"><div class="lbl">Kepatuhan Transaksi</div><div class="val">${persenPatuh.toFixed(0)}%</div>
        <div class="sub">${idBermasalah.size} transaksi perlu dibenahi</div></div>
      <div class="card"><div class="lbl">Rasio Pajak</div><div class="val">${rasioPajak.toFixed(1)}%</div>
        <div class="sub">${denganPajak}/${belanja.length} transaksi dipungut</div></div>
      <div class="card"><div class="lbl">Total Temuan</div><div class="val">${temuan.length}</div>
        <div class="sub">berat ${perTingkat.berat} · sedang ${perTingkat.sedang} · ringan ${perTingkat.ringan}</div></div>
    </div>

    <h2>Komposisi temuan per tingkat</h2>
    <div class="cards">
      ${[['berat','Berat',100,'#a02622'],['sedang','Sedang',40,'#9a6212'],['ringan','Ringan',10,'#0c888a']].map(([k,label,bobot,warna])=>{
        const n = perTingkat[k] || 0; const tot = Math.max(1, temuan.length);
        const pct = Math.round(n / tot * 100);
        return `<div class="card"><div class="lbl">${label} (bobot ${bobot})</div>
          <div class="val" style="color:${warna}">${n}</div>
          <div style="background:#eef4f4;border-radius:4px;height:10px;margin-top:8px">
            <div style="width:${pct}%;height:10px;background:${warna};border-radius:4px"></div></div></div>`;
      }).join('')}
    </div>

    <h2>Realisasi per bulan</h2>
    <table><tr><th>Bulan</th><th class="num">Transaksi</th><th class="num">Belanja</th><th style="width:30%">Proporsi</th><th class="num">Pajak</th></tr>
    ${barisBulan}</table>

    <h2>5 belanja terbesar belum dipungut pajak</h2>
    <table><tr><th>No Bukti</th><th>Tanggal</th><th>Uraian</th><th class="num">Nominal</th></tr>
    ${tanpaPajak.map(r=>`<tr><td>${esc(r.no_bukti||'-')}</td><td>${esc(r.tanggal)}</td>
      <td>${esc(String(r.uraian||'').slice(0,50))}</td><td class="num">${rupiah(r.pengeluaran)}</td></tr>`).join('')
      || `<tr><td colspan="4" class="muted">Semua transaksi sudah ada pajak, atau belum ada data.</td></tr>`}
    </table>

    <h2>Daftar temuan</h2>
    <table><tr><th>No Bukti</th><th>Tanggal</th><th>Tingkat</th><th>Temuan</th></tr>
    ${temuan.map(t=>`<tr><td>${esc(t.no_bukti||'-')}</td><td>${esc(t.tanggal)}</td>
      <td><span class="pill ${t.level==='berat'?'warn':''}">${t.level}</span></td>
      <td>${esc(t.pesan)}</td></tr>`).join('')
      || `<tr><td colspan="4" class="muted">Tidak ada temuan. Bagus.</td></tr>`}
    </table>

    <p class="muted" style="font-size:12px;margin-top:16px">Angka dihitung dari data di perangkat ini.
    Status "patuh" berarti transaksi itu tidak memicu aturan audit mana pun.</p>`;
}
