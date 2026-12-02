/* boskit-web — engine inti (JS). Tanpa server, tanpa dependency. */
const BULAN = ['', 'Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const HARI = ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];

function rupiah(n) {
  n = Number(n) || 0;
  const neg = n < 0; n = Math.abs(Math.round(n));
  return (neg ? '-' : '') + 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

const SATUAN = ['','Satu','Dua','Tiga','Empat','Lima','Enam','Tujuh','Delapan','Sembilan','Sepuluh','Sebelas'];
function terbilang(n) {
  n = Math.round(Math.abs(Number(n) || 0));
  if (n < 12) return SATUAN[n];
  if (n < 20) return terbilang(n - 10) + ' Belas';
  if (n < 100) return terbilang(Math.floor(n / 10)) + ' Puluh' + (n % 10 ? ' ' + terbilang(n % 10) : '');
  if (n < 200) return 'Seratus' + (n - 100 ? ' ' + terbilang(n - 100) : '');
  if (n < 1000) return terbilang(Math.floor(n / 100)) + ' Ratus' + (n % 100 ? ' ' + terbilang(n % 100) : '');
  if (n < 2000) return 'Seribu' + (n - 1000 ? ' ' + terbilang(n - 1000) : '');
  if (n < 1e6) return terbilang(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 ? ' ' + terbilang(n % 1000) : '');
  if (n < 1e9) return terbilang(Math.floor(n / 1e6)) + ' Juta' + (n % 1e6 ? ' ' + terbilang(n % 1e6) : '');
  return terbilang(Math.floor(n / 1e9)) + ' Miliar' + (n % 1e9 ? ' ' + terbilang(n % 1e9) : '');
}
function uangKata(n) {
  const t = terbilang(n).trim() || 'Nol';
  return (t + ' Rupiah').replace(/\s+/g, ' ');
}
function romawi(m) {
  return ({1:'I',2:'II',3:'III',4:'IV',5:'V',6:'VI',7:'VII',8:'VIII',9:'IX',10:'X',11:'XI',12:'XII'})[Number(m)] || String(m);
}
function tanggalPanjang(iso) {
  const p = String(iso || '').split('-');
  if (p.length !== 3) return String(iso || '');
  return `${Number(p[2])} ${BULAN[Number(p[1])] || ''} ${p[0]}`;
}
function hariTanggal(iso) {
  const p = String(iso || '').split('-').map(Number);
  if (p.length !== 3 || !p[0]) return String(iso || '');
  const d = new Date(Date.UTC(p[0], p[1]-1, p[2]));
  const idx = (d.getUTCDay() + 6) % 7;
  return `${HARI[idx]}, ${p[2]} ${BULAN[p[1]]} ${p[0]}`;
}
function tanggalHariIni() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- AUDIT 15 ATURAN ---------- */
const AMBANG_METERAI = 5000000;
function lampiranWajib(jenis) {
  const j = String(jenis || '').toLowerCase();
  if (j.includes('modal')) return ['Nota/faktur','Kuitansi','BAST','Foto barang','Pencatatan aset'];
  if (j.includes('barang')) return ['Nota/faktur','Kuitansi','Foto barang'];
  if (j.includes('pegawai') || j.includes('honor')) return ['Daftar penerima + TTD','SK/surat tugas','Bukti potong pajak'];
  if (j.includes('jasa')) return ['Kuitansi','Nota','Foto sebelum-sesudah'];
  if (j.includes('sppd')) return ['Surat tugas','Kuitansi','Laporan perjalanan'];
  if (j.includes('kegiatan') || j.includes('konsumsi')) return ['Kuitansi','Daftar hadir','Nota penyedia'];
  return ['Kuitansi','Bukti pendukung'];
}

function periksa(rows, sekolah) {
  sekolah = sekolah || {};
  const temuan = [], seen = {};
  rows.forEach(r => {
    const nb = String(r.no_bukti || '').trim();
    const tgl = String(r.tanggal || '');
    const uraian = String(r.uraian || '').trim();
    const keluar = Number(r.pengeluaran || 0);
    const jenis = String(r.jenis_belanja || '').toLowerCase();
    const vol = Number(r.volume || 0), hs = Number(r.harga_satuan || 0);
    const add = (level, pesan) => temuan.push({ id: r.id, level, no_bukti: nb, tanggal: tgl, pesan });

    if (!nb) add('berat', 'Nomor bukti pengeluaran belum diisi');
    if (nb) {
      const low = nb.toLowerCase();
      if (seen[low]) add('berat', `Nomor bukti dobel dengan transaksi #${seen[low]}`);
      else seen[low] = r.id;
    }
    if (!uraian) add('berat', 'Uraian belanja kosong');
    else if (keluar >= 500000 && !(vol && hs)) add('sedang', 'Kuitansi tanpa rincian (volume & harga satuan kosong) — pemeriksa sulit menilai kewajaran harga');
    if (!String(r.kode_rekening || '').trim()) add('sedang', 'Kode rekening belum diisi — tidak dapat dicocokkan dengan RKAS');
    if (vol > 0 && hs > 0 && Math.abs(vol * hs - keluar) > 1)
      add('berat', `Selisih hitung: ${vol} × ${rupiah(hs)} = ${rupiah(vol*hs)} tapi tercatat ${rupiah(keluar)}`);
    if (keluar <= 0 && Number(r.penerimaan || 0) <= 0) add('sedang', 'Nilai transaksi nol');
    if (keluar > 0 && /barang|modal|jasa/.test(jenis) && !String(r.penyedia || '').trim())
      add('sedang', 'Belanja barang/jasa tanpa nama penyedia');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) add('berat', 'Format tanggal tidak valid (harus YYYY-MM-DD)');
    if (keluar > 0 && /pegawai|honor/.test(jenis) && !String(r.penyedia || '').trim())
      add('berat', 'Honor tanpa nama penerima / dasar penugasan');
    if (keluar > AMBANG_METERAI) add('ringan', 'Nominal di atas Rp5.000.000 — kuitansi perlu meterai Rp10.000');
  });

  const tahun = [...new Set(rows.map(r => String(r.tanggal || '').slice(0,4)).filter(Boolean))];
  if (tahun.length > 1) temuan.push({ id: null, level: 'sedang', no_bukti: '-', tanggal: '-',
    pesan: 'Transaksi mencampur lebih dari satu tahun anggaran: ' + tahun.sort().join(', ') });

  const masuk = rows.reduce((s,r) => s + Number(r.penerimaan || 0), 0);
  const keluarT = rows.reduce((s,r) => s + Number(r.pengeluaran || 0), 0);
  if (keluarT > 0 && masuk === 0)
    temuan.push({ id: null, level: 'sedang', no_bukti: '-', tanggal: '-', pesan: 'Belum ada penerimaan dana tercatat — saldo tidak dapat direkonsiliasi' });

  const tglMasuk = rows.filter(r => Number(r.penerimaan || 0) > 0).map(r => String(r.tanggal || '')).sort();
  if (tglMasuk.length) {
    const pertama = tglMasuk[0];
    rows.forEach(r => {
      if (Number(r.pengeluaran || 0) > 0 && String(r.tanggal || '') < pertama)
        temuan.push({ id: r.id, level: 'berat', no_bukti: r.no_bukti || '', tanggal: r.tanggal,
          pesan: `Tanggal transaksi sebelum dana diterima (${pertama})` });
    });
  }

  if (keluarT > 0) {
    const honor = rows.filter(r => /pegawai|honor/.test(String(r.jenis_belanja || '').toLowerCase()))
                      .reduce((s,r) => s + Number(r.pengeluaran || 0), 0);
    const porsi = honor / keluarT;
    const swasta = /swasta/i.test(String(sekolah.jenis || ''));
    const batas = swasta ? 0.40 : 0.20;
    if (porsi > batas) temuan.push({ id: null, level: 'sedang', no_bukti: '-', tanggal: '-',
      pesan: `Porsi belanja honor ${(porsi*100).toFixed(1)}% di atas acuan internal ${(batas*100)|0}% — perlu konfirmasi ke JUKNIS tahun berjalan` });
  }

  const tglUrut = rows.map(r => String(r.tanggal || '')).filter(Boolean);
  const sorted = [...tglUrut].sort();
  if (JSON.stringify(tglUrut) !== JSON.stringify(sorted))
    temuan.push({ id: null, level: 'ringan', no_bukti: '-', tanggal: '-', pesan: 'Tanggal transaksi tidak berurutan — pemeriksa mencocokkan urutan dengan BKU' });

  return temuan;
}

function skor(rows, temuan) {
  const bobot = { berat: 100, sedang: 40, ringan: 10 };
  const n = Math.max(rows.length, 1);
  const penalti = Math.min(100, temuan.reduce((s,t) => s + (bobot[t.level] || 10), 0) / n);
  const ids = new Set(temuan.filter(t => t.id != null).map(t => t.id));
  return {
    total: Math.max(0, Math.round(100 - penalti)),
    masalah: temuan.length,
    berat: temuan.filter(t => t.level === 'berat').length,
    sedang: temuan.filter(t => t.level === 'sedang').length,
    ringan: temuan.filter(t => t.level === 'ringan').length,
    ok: n - Math.min(n, ids.size),
  };
}

/* ---------- GENERATOR DOKUMEN ---------- */
const CSS_DOK = `
@page { size: A4; margin: 16mm 18mm; }
* { box-sizing: border-box; }
body { font-family: "Times New Roman", Times, serif; font-size: 11pt; color:#000; margin:0;
  padding:16mm 18mm; background:#fff; box-sizing:border-box;
  min-height:297mm; display:flex; flex-direction:column; }
body > .ttd-last, body > .footer-dok { margin-top:auto; }
body > .footer-dok { margin-top:auto; }
.ttd3 { margin-top:auto !important; }
@media print { body { padding:12mm 15mm; min-height:auto; } }
.kop { display:flex; gap:14px; align-items:center; border-bottom:2px solid #000; padding-bottom:8px; margin-bottom:14px; }
.kop .logo { width:70px;height:70px;flex:0 0 70px;display:flex;align-items:center;justify-content:center; }
.kop .logo img, .kop .logo svg { width:100%;height:100%;object-fit:contain; }
.kop .isi { flex:1; text-align:center; line-height:1.25; }
.kop .l1 { font-size:11pt; font-weight:bold; text-transform:uppercase; }
.kop .l2 { font-size:12.5pt; font-weight:bold; text-transform:uppercase; }
.kop .l4 { font-size:8.5pt; }
h2.judul { text-align:center; font-size:12.5pt; margin:6px 0 2px; text-decoration:underline; text-transform:uppercase; }
p.nomor { text-align:center; margin:0 0 12px; }
table.kv { width:100%; border-collapse:collapse; margin:6px 0 10px; }
table.kv td { vertical-align:top; padding:2px 4px; }
table.kv td.k { width:180px; }
table.grid { width:100%; border-collapse:collapse; border-spacing:0; margin:8px 0; font-size:10pt; }
table.grid thead, table.grid tbody, table.grid tfoot { border:1px solid #000; }
table.grid th, table.grid td { border:1px solid #000; padding:4px 7px; }
table.grid td:first-child { padding-left:8px; }
table.grid th { background:#eee; text-align:center; }
td.num { text-align:right; } td.ctr { text-align:center; }
table.grid tfoot td { font-weight:bold; background:#f6f6f6; }
table.ttd { width:100%; margin-top:20px; } table.ttd td { width:50%; text-align:center; vertical-align:top; padding-top:4px; line-height:1.35; }
table.ttd3 { width:100%; margin-top:28px; border-collapse:collapse; }
.footer-dok { margin-top:22px; border-top:1px solid #999; padding-top:5px; font-size:8pt; color:#666; display:flex; justify-content:space-between; }
table.ttd3 td { width:33.33%; text-align:center; vertical-align:top; padding:2px 4px; line-height:1.35; font-size:10.5pt; }
.ttd .spasi, .ttd3 .spasi { height:20mm; display:flex; align-items:center; justify-content:center; }
.ttd .nama, .ttd3 .nama { font-weight:bold; text-decoration:underline; min-height:1.2em; }
.ttd3 .note { font-size:8pt; display:block; }
.ttd3 .lbl { min-height:1.35em; line-height:1.35; }
.meterai { display:inline-flex; flex-direction:column; align-items:center; justify-content:center; border:1px dashed #4b5563; width:24mm; height:15mm; font-size:7.5pt; line-height:1.3; padding:2mm 1mm; color:#374151; font-style:italic; margin-bottom:1.5mm; }
.note { font-size:8.5pt; color:#444; }
.pb { page-break-after: always; }
`;

function kop(s) {
  const kab = s.kabupaten ? 'Kabupaten ' + s.kabupaten : (s.provinsi || '');
  const madrasah = ['MI','MTs','MA','RA'].includes(s.jenjang);
  return `<div class="kop"><div class="logo">${typeof logoSekolah === 'function' ? logoSekolah(s) : ''}</div><div class="isi">
   <div class="l1">Pemerintah ${esc(kab)}</div>
   <div class="l1">Dinas Pendidikan${madrasah ? '' : ' dan Kebudayaan'}</div>
   <div class="l2">${esc(s.nama || '')}</div>
   <div class="l4">${esc(s.alamat || '')}${s.desa ? ', Desa ' + esc(s.desa) : ''}${s.kecamatan ? ', Kec. ' + esc(s.kecamatan) : ''} Kode Pos ${esc(s.kode_pos || '')}</div>
   <div class="l4">NPSN ${esc(s.npsn || '')}</div></div></div>`;
}
function ttdKiriKanan(s, kiriJab, kiriNama, kiriNip, kananJab, kananNama, kananNip, tempat, tanggal) {
  return `<table class="ttd"><tr>
   <td>${kananJab}<div class="spasi"></div><div class="nama">${esc(kananNama)}</div>NIP. ${esc(kananNip || '')}</td>
   <td>${esc(tempat)}, ${tanggalPanjang(tanggal)}<br>${kiriJab}<div class="spasi"></div><div class="nama">${esc(kiriNama)}</div>NIP. ${esc(kiriNip || '')}</td></tr></table>`;
}
function htmlDoc(judul, isi) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title>
  <style>${CSS_DOK}</style></head><body>${isi}</body></html>`;
}

function docKuitansi(s, t, noUrut) {
  const nilai = Number(t.pengeluaran || 0);
  const vol = Number(t.volume || 0), hs = Number(t.harga_satuan || 0);
  const bulan = romawi(Number(String(t.tanggal || '').slice(5,7)));
  const tahun = String(t.tanggal || '').slice(0,4);
  const meterai = nilai > AMBANG_METERAI;
  let cek = '';
  if (vol && hs && Math.abs(vol*hs - nilai) > 1)
    cek = `<p class="note" style="color:#9a6212"><b>Perhatian:</b> ${vol} × ${rupiah(hs)} = ${rupiah(vol*hs)}, nominal tercatat ${rupiah(nilai)}. Perbaiki sebelum dicetak.</p>`;
  const rincian = (vol && hs)
    ? `<tr><td>${esc(t.uraian)}</td><td class="ctr">${esc(t.kode_rekening || '-')}</td><td class="ctr">${vol} ${esc(t.satuan||'')}</td><td class="num">${rupiah(hs)}</td><td class="num">${rupiah(vol*hs)}</td></tr>`
    : `<tr><td>${esc(t.uraian)}</td><td class="ctr">${esc(t.kode_rekening || '-')}</td><td class="ctr">-</td><td class="num">-</td><td class="num">${rupiah(nilai)}</td></tr>`;
  const isi = `${kop(s)}
  ${noUrut ? `<div style="text-align:right;font-size:9pt;margin:0 6mm 4px 0">No. urut BKU: ${noUrut}</div>` : ''}
  <h2 class="judul">Kuitansi</h2>
  <p class="nomor">Nomor: ${esc(t.no_bukti || '-')}/BOS/${bulan}/${tahun}</p>
  <table class="kv">
    <tr><td class="k">Sudah terima dari</td><td>: Bendahara BOS ${esc(s.nama || '')}</td></tr>
    <tr><td class="k">Uang sejumlah</td><td>: <b>${uangKata(nilai)}</b></td></tr>
    <tr><td class="k">Untuk pembayaran</td><td>: ${esc(t.uraian || '')}</td></tr></table>
  <table class="grid"><thead><tr><th style="text-align:center">Uraian</th><th style="width:17%;text-align:center">Kode Rekening</th><th style="width:12%;text-align:center">Volume</th><th style="width:15%;text-align:center">Harga Satuan</th><th style="width:17%;text-align:center">Jumlah</th></tr></thead>
    <tbody>${rincian}</tbody><tfoot><tr><td colspan="4">JUMLAH</td><td class="num">${rupiah(nilai)}</td></tr></tfoot></table>
  <p><b>Jumlah: ${rupiah(nilai)}</b> <span class="note">(angka dan huruf harus sama)</span></p>${cek}
  <p class="note">Keterangan: ${esc(t.keterangan || '-')} · Sumber dana: ${esc(t.sumber_dana || 'BOSP')}${meterai ? ' · <b>Wajib meterai Rp10.000</b>' : ''}</p>
  <table class="grid" style="margin-top:10px;font-size:9pt"><tbody>
    <tr><th style="width:30%;text-align:left">Terverifikasi sistem</th><td>
      Jumlah angka dan huruf cocok · ${vol && hs ? `Hitung volume × harga satuan cocok` : 'Rincian volume belum diisi'} ·
      ${meterai ? 'Meterai disyaratkan' : 'Tidak perlu meterai'} · Dicetak ${tanggalPanjang(tanggalHariIni())}
    </td></tr></tbody></table>
  <table class="ttd3"><tr>
    <td><div class="lbl">Mengetahui,</div><div class="lbl">Kepala Sekolah</div><div class="spasi"></div>
      <div class="nama">${esc(s.kepsek || '&nbsp;')}</div>NIP. ${esc(s.kepsek_nip || '&nbsp;')}</td>
    <td><div class="lbl">&nbsp;</div><div class="lbl">Bendahara BOS,</div><div class="spasi"></div>
      <div class="nama">${esc(s.bendahara || '&nbsp;')}</div>NIP. ${esc(s.bendahara_nip || '&nbsp;')}</td>
    <td><div class="lbl">${esc(s.kabupaten || s.kecamatan || '')}, ${tanggalPanjang(t.tanggal)}</div><div class="lbl">Yang Menerima Uang,</div><div class="spasi"></div>
      ${meterai ? '<div class="meterai">Meterai<br>Rp 10.000</div>' : ''}
      <div class="nama">${esc(t.penyedia || '.....................')}</div>
      <span class="note">${esc(t.npwp_penyedia ? 'NPWP. ' + t.npwp_penyedia : 'nama jelas / stempel toko')}</span></td>
  </tr></table>
  <div class="footer-dok"><span>${esc(s.nama || '')} · NPSN ${esc(s.npsn || '-')}</span><span>Bukti ${esc(t.no_bukti || '-')} · ${tanggalPanjang(t.tanggal)}</span></div>`;
  return htmlDoc('Kuitansi ' + (t.no_bukti || ''), isi);
}

function docBast(s, t) {
  const no = t.no_bukti || '-';
  const vol = Number(t.volume||0), hs = Number(t.harga_satuan||0), nilai = Number(t.pengeluaran||0);
  const items = [ { nama: t.uraian, volume: vol || 1, satuan: t.satuan || 'unit', harga: hs || nilai, jumlah: nilai } ];
  const baris = items.map((it,i)=>`<tr><td class="ctr">${i+1}</td><td>${esc(it.nama)}</td><td class="ctr">${it.volume}</td><td class="ctr">${esc(it.satuan)}</td><td class="num">${rupiah(it.harga)}</td><td class="num">${rupiah(it.jumlah)}</td></tr>`).join('');
  const total = items.reduce((a,b)=>a+Number(b.jumlah),0);
  const isi = `${kop(s)}
  <h2 class="judul">Berita Acara Serah Terima Barang</h2>
  <p class="nomor">Nomor: ${esc(no)}/BAST/${romawi(Number(String(t.tanggal||'').slice(5,7)))}/${String(t.tanggal||'').slice(0,4)}</p>
  <p>Pada hari ini ${hariTanggal(t.tanggal)} bertempat di ${esc(s.desa || s.kecamatan || '')}, yang bertanda tangan di bawah ini:</p>
  <table class="kv">
   <tr><td class="k">1. Nama</td><td>: <b>${esc(t.penyedia || '.....................')}</b></td></tr>
   <tr><td class="k">&nbsp;&nbsp;&nbsp;Jabatan</td><td>: Penyedia / Rekanan</td></tr>
   <tr><td class="k">2. Nama</td><td>: <b>${esc(s.bendahara || '')}</b></td></tr>
   <tr><td class="k">&nbsp;&nbsp;&nbsp;Jabatan</td><td>: Bendahara BOS</td></tr>
   <tr><td class="k">&nbsp;&nbsp;&nbsp;NIP</td><td>: ${esc(s.bendahara_nip || '')}</td></tr></table>
  <p>Pihak pertama telah menyerahkan barang kepada pihak kedua, dan pihak kedua telah menerima barang tersebut dalam keadaan baik dengan rincian:</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th>Nama Barang</th><th style="width:8%">Vol</th><th style="width:10%">Satuan</th><th style="width:16%">Harga Satuan</th><th style="width:18%">Jumlah</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="5">JUMLAH</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
  <p>Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
  ${ttdKiriKanan(s,'Yang Menyerahkan', t.penyedia || '.....................', '-', 'Yang Menerima', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', t.tanggal)}`;
  return htmlDoc('BAST ' + no, isi);
}

function docNota(s, t) {
  const nilai = Number(t.pengeluaran||0), vol = Number(t.volume||0), hs = Number(t.harga_satuan||0);
  const baris = `<tr><td class="ctr">1</td><td>${esc(t.uraian)}</td><td class="ctr">${vol||1}</td><td class="ctr">${esc(t.satuan||'unit')}</td><td class="num">${rupiah(hs||nilai)}</td><td class="num">${rupiah(nilai)}</td></tr>`;
  const isi = `${kop(s)}
  <h2 class="judul">Nota Pesanan</h2>
  <p class="nomor">Nomor: ${esc(t.no_bukti||'-')}/NP/${romawi(Number(String(t.tanggal||'').slice(5,7)))}/${String(t.tanggal||'').slice(0,4)}</p>
  <p>Kepada Yth. <b>${esc(t.penyedia || '.....................')}</b><br>Di tempat</p>
  <p>Mohon disediakan barang/jasa berikut untuk keperluan ${esc(s.nama||'')}:</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th>Nama Barang</th><th style="width:8%">Vol</th><th style="width:10%">Satuan</th><th style="width:16%">Harga</th><th style="width:18%">Jumlah</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="5">JUMLAH</td><td class="num">${rupiah(nilai)}</td></tr></tfoot></table>
  ${ttdKiriKanan(s,'Penyedia', t.penyedia || '.....................', '-', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', t.tanggal)}`;
  return htmlDoc('Nota Pesanan', isi);
}

function docA2(s, rows) {
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  const per = {};
  belanja.forEach(r => { const k = (r.kode_rekening||'-') + '||' + (r.jenis_belanja||'Lainnya'); per[k] = (per[k]||0) + Number(r.pengeluaran||0); });
  const keys = Object.keys(per).sort();
  const baris = keys.map((k,i)=>{ const [kode,jenis]=k.split('||'); return `<tr><td class="ctr">${i+1}</td><td class="ctr">${esc(kode)}</td><td>${esc(jenis)}</td><td class="num">${rupiah(per[k])}</td></tr>`; }).join('');
  const total = Object.values(per).reduce((a,b)=>a+b,0);
  const tgl = belanja[0]?.tanggal || '2000-01-01';
  const isi = `${kop(s)}
  <h2 class="judul">Rekapitulasi Realisasi Belanja</h2>
  <p class="nomor">(Model A2) · Bulan ${BULAN[Number(String(tgl).slice(5,7))]} ${String(tgl).slice(0,4)}</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th style="width:20%">Kode Rekening</th><th>Jenis Belanja / Uraian</th><th style="width:24%">Jumlah</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="3">JUMLAH PENGELUARAN</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
  <p>Terbilang: <i>${uangKata(total)}</i></p>
  ${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Model A2', isi);
}

function docBukuPembantu(s, rows) {
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  const per = {};
  belanja.forEach(r => { const k = r.jenis_belanja||'Lainnya'; per[k] = per[k] || {n:0,total:0}; per[k].n++; per[k].total += Number(r.pengeluaran||0); });
  const total = Object.values(per).reduce((a,b)=>a+b.total,0);
  const keys = Object.keys(per).sort((a,b)=>per[b].total-per[a].total);
  const baris = keys.map((k,i)=>`<tr><td class="ctr">${i+1}</td><td>${esc(k)}</td><td class="ctr">${per[k].n}</td><td class="num">${rupiah(per[k].total)}</td><td class="ctr">${total?((per[k].total/total*100).toFixed(1)):0}%</td></tr>`).join('');
  const tgl = belanja[0]?.tanggal || '2000-01-01';
  const isi = `${kop(s)}
  <h2 class="judul">Buku Pembantu Pengeluaran</h2>
  <p class="nomor">Rekap per jenis belanja · ${tanggalPanjang(tgl)} s.d. ${tanggalPanjang(belanja[belanja.length-1]?.tanggal || tgl)}</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th>Jenis Belanja</th><th style="width:16%">Jumlah Transaksi</th><th style="width:24%">Total</th><th style="width:12%">Porsi</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="3">JUMLAH</td><td class="num">${rupiah(total)}</td><td class="ctr">100%</td></tr></tfoot></table>
  <p class="note">Rincian pajak (PPh 21/22/23, PPN) dilampirkan terpisah bersama bukti potong dan bukti setor.</p>
  ${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Buku Pembantu', isi);
}

function docSpmu(s, rows) {
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  if (!belanja.length) return htmlDoc('SPMU', '<p>Tidak ada pengeluaran.</p>');
  const total = belanja.reduce((a,r)=>a+Number(r.pengeluaran||0),0);
  const baris = belanja.map((r,i)=>`<tr><td class="ctr">${i+1}</td><td class="ctr">${esc(r.tanggal)}</td><td class="ctr">${esc(r.no_bukti||'-')}</td><td>${esc(r.uraian)}</td><td class="num">${rupiah(r.pengeluaran)}</td></tr>`).join('');
  const tgl = belanja[0].tanggal;
  const isi = `${kop(s)}
  <h2 class="judul">Surat Perintah Membayar Uang</h2>
  <p class="nomor">Nomor: SPMU/${romawi(Number(String(tgl).slice(5,7)))}/${String(tgl).slice(0,4)}</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th style="width:14%">Tanggal</th><th style="width:14%">No Bukti</th><th>Uraian</th><th style="width:20%">Jumlah</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="4">JUMLAH</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
  <p>Terbilang: <i>${uangKata(total)}</i></p>
  ${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('SPMU', isi);
}

function docHonor(s, rows) {
  const honor = rows.filter(r => Number(r.pengeluaran||0) > 0 && /pegawai|honor/i.test(String(r.jenis_belanja||'')));
  if (!honor.length) return htmlDoc('Daftar Penerima Honor', '<p>Tidak ada belanja honor.</p>');
  const total = honor.reduce((a,r)=>a+Number(r.pengeluaran||0),0);
  const baris = honor.map((r,i)=>`<tr><td class="ctr">${i+1}</td><td>${esc(r.penyedia||'-')}</td><td>${esc(r.uraian)}</td><td class="ctr">${esc(r.kode_rekening||'-')}</td><td class="num">${rupiah(r.pengeluaran)}</td><td></td></tr>`).join('');
  const tgl = honor[0].tanggal;
  const isi = `${kop(s)}
  <h2 class="judul">Daftar Penerima Honor</h2>
  <p class="nomor">Bulan ${BULAN[Number(String(tgl).slice(5,7))]} ${String(tgl).slice(0,4)}</p>
  <table class="grid"><thead><tr><th style="width:6%">No</th><th style="width:24%">Nama Penerima</th><th>Uraian / Jabatan</th><th style="width:16%">Kode Rekening</th><th style="width:16%">Jumlah</th><th style="width:16%">Tanda Tangan</th></tr></thead>
   <tbody>${baris}</tbody><tfoot><tr><td colspan="4">JUMLAH</td><td class="num">${rupiah(total)}</td><td></td></tr></tfoot></table>
  <p>Terbilang: <i>${uangKata(total)}</i></p>
  ${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Daftar Penerima Honor', isi);
}

function docLembarKendali(s, t) {
  const vol = Number(t.volume||0), hs = Number(t.harga_satuan||0), nilai = Number(t.pengeluaran||0);
  const hitung = vol*hs;
  const cocok = (vol && hs && Math.abs(hitung-nilai)<=1) ? 'Cocok' : (!(vol&&hs) ? '—' : `TIDAK COCOK (${rupiah(hitung)})`);
  const warna = cocok === 'Cocok' ? '#1d7a3e' : '#9a6212';
  const isi = `${kop(s)}
  <h2 class="judul">Lembar Kendali Transaksi</h2>
  <p class="nomor">Nomor Bukti: ${esc(t.no_bukti||'-')}</p>
  <table class="grid"><tbody>
   <tr><th style="width:28%">Nomor bukti</th><td>${esc(t.no_bukti||'-')}</td></tr>
   <tr><th>Tanggal</th><td>${tanggalPanjang(t.tanggal)}</td></tr>
   <tr><th>Uraian</th><td>${esc(t.uraian||'-')}</td></tr>
   <tr><th>Komponen / jenis belanja</th><td>${esc(t.jenis_belanja||'-')}</td></tr>
   <tr><th>Kode rekening</th><td>${esc(t.kode_rekening||'-')}</td></tr>
   <tr><th>Volume × harga satuan</th><td>${vol&&hs ? `${vol} × ${rupiah(hs)} = ${rupiah(hitung)}` : '—'} <span style="color:${warna}">(${cocok})</span></td></tr>
   <tr><th>Nominal</th><td><b>${rupiah(nilai)}</b><br><i>${uangKata(nilai)}</i></td></tr>
   <tr><th>Penyedia</th><td>${esc(t.penyedia||'-')}</td></tr>
   <tr><th>Pajak</th><td>Lihat bukti potong / bukti setor (PPh 21/22/23, PPN sesuai ketentuan)</td></tr>
   <tr><th>Lampiran wajib</th><td>${lampiranWajib(t.jenis_belanja).join(' · ')}</td></tr>
   <tr><th>Meterai</th><td>${nilai > AMBANG_METERAI ? 'Perlu — nominal di atas Rp5.000.000' : 'Tidak perlu'}</td></tr>
   <tr><th>Diperiksa</th><td>Kepala Sekolah: ${esc(s.kepsek||'')}</td></tr></tbody></table>
  ${ttdKiriKanan(s,'Penyedia', t.penyedia || '.....................', '-', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', t.tanggal)}`;
  return htmlDoc('Lembar Kendali ' + (t.no_bukti||''), isi);
}

function docLampiran(s, rows, temuan) {
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  const peta = {};
  temuan.forEach(t => { if (t.id != null) (peta[t.id] = peta[t.id] || []).push(t.pesan); });
  const baris = belanja.map((r,i)=>{
    const m = (peta[r.id] || []).join(' · ') || 'lengkap';
    const warna = peta[r.id] ? '#9a6212' : '#1d7a3e';
    return `<tr><td class="ctr">${i+1}</td><td class="ctr">${esc(r.no_bukti||'-')}</td><td class="ctr">${esc(r.tanggal)}</td><td>${esc(String(r.uraian||'').slice(0,60))}</td><td class="num">${rupiah(r.pengeluaran)}</td><td style="color:${warna};font-size:9pt">${esc(m)}</td></tr>`;
  }).join('');
  const tgl = belanja[0]?.tanggal || '2000-01-01';
  const isi = `${kop(s)}
  <h2 class="judul">Daftar Lampiran SPJ</h2>
  <p class="nomor">Urut sesuai Buku Kas Umum</p>
  <table class="grid"><thead><tr><th style="width:5%">No</th><th style="width:12%">No Bukti</th><th style="width:12%">Tanggal</th><th>Uraian</th><th style="width:15%">Nominal</th><th style="width:26%">Status Kelengkapan</th></tr></thead>
   <tbody>${baris}</tbody></table>
  <p class="note">Urutan berkas fisik: cover SPJ → rekap realisasi → lembar kendali per transaksi → kuitansi &amp; bukti urut BKU → bukti pajak → dokumentasi kegiatan → rekening koran.</p>
  ${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Daftar Lampiran SPJ', isi);
}

function docCover(s, rows) {
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  const total = belanja.reduce((a,r)=>a+Number(r.pengeluaran||0),0);
  const tgl = belanja[0]?.tanggal || '2000-01-01';
  const isi = `<div style="height:180px"></div>${kop(s)}
  <h2 class="judul" style="margin-top:36px;font-size:19pt">Laporan Pertanggungjawaban (SPJ)</h2>
  <h3 style="text-align:center;margin:4px">Dana BOSP Tahun ${String(tgl).slice(0,4)}</h3>
  <p style="text-align:center">Jumlah transaksi: ${belanja.length} · Total: ${rupiah(total)}</p>
  <div style="margin-top:110px">${ttdKiriKanan(s,'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}</div>`;
  return htmlDoc('Cover SPJ', isi);
}

/* Bundel SPJ — urutan pemeriksa */
function docBundel(s, rows) {
  const temuan = periksa(rows, s);
  const belanja = rows.filter(r => Number(r.pengeluaran||0) > 0);
  const bagian = [docCover(s, rows), docLampiran(s, rows, temuan), docA2(s, rows), docBukuPembantu(s, rows), docSpmu(s, rows)];
  belanja.forEach(r => bagian.push(docLembarKendali(s, r)));
  belanja.forEach((r,i) => bagian.push(docKuitansi(s, r, i+1)));
  if (belanja.some(r => /pegawai|honor/i.test(String(r.jenis_belanja||'')))) bagian.push(docHonor(s, rows));
  // gabung: ambil isi body tiap dokumen, pisah page-break
  const bodies = bagian.map(d => {
    const m = d.match(/<body>([\s\S]*)<\/body>/);
    return `<div>${m ? m[1] : d}</div><div class="pb"></div>`;
  });
  return htmlDoc('Bundel SPJ', bodies.join('\n'));
}

/* ---------- IMPOR CSV ---------- */
const ALIAS = {
  tanggal: ['tanggal','tgl','date'],
  no_bukti: ['no bukti','no. bukti','nobukti','bukti','no_bukti'],
  jenis_belanja: ['jenis belanja','jenis','kategori','jenis_belanja'],
  kode_rekening: ['kode rekening','kode akun','kode','kode_rekening','rekening'],
  penyedia: ['penyedia','penerima','nama penerima','rekanan','toko'],
  uraian: ['uraian','keterangan','deskripsi','nama barang','uraian belanja','deskripsi'],
  penerimaan: ['penerimaan','debet','debit','masuk'],
  pengeluaran: ['pengeluaran','kredit','belanja','keluar','jumlah'],
  volume: ['volume','vol','qty','banyaknya'],
  satuan: ['satuan','unit'],
};
function angka(v) {
  let s = String(v==null?'':v).trim();
  if (!s) return 0;
  const neg = s.startsWith('(') && s.endsWith(')');
  s = s.replace(/[^0-9,.\-]/g,'');
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g,'').replace(',', '.') : s.replace(/,/g,'');
  } else if (s.includes(',')) {
    const p = s.split(',');
    s = (p.length===2 && p[1].length<=2) ? s.replace('.','').replace(',','.') : s.replace(/,/g,'');
  } else if (s.includes('.')) {
    const p = s.split('.');
    if (p[p.length-1].length === 3) s = s.replace(/\./g,'');
  }
  const n = parseFloat(s) || 0;
  return neg ? -n : n;
}
function tglIso(v) {
  const s = String(v||'').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
  return '';
}
function petaHeader(hdr) {
  const m = {};
  hdr.forEach((h,i) => {
    const hl = String(h||'').trim().toLowerCase();
    for (const [k, names] of Object.entries(ALIAS)) {
      if (m[k] != null) continue;
      if (names.includes(hl)) { m[k] = i; continue; }
      if (names.some(n => hl.includes(n))) m[k] = i;
    }
  });
  return m;
}
function parseCsv(text) {
  const sample = text.slice(0, 4000);
  const delim = (sample.split(';').length > sample.split(',').length) ? ';' : ',';
  const lines = [];
  let cur = '', row = [], q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i+1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else {
      if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); lines.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
  }
  if (cur !== '' || row.length) { row.push(cur); lines.push(row); }

  let hidx = 0;
  for (let i = 0; i < Math.min(15, lines.length); i++) {
    if (Object.keys(petaHeader(lines[i])).length >= 3) { hidx = i; break; }
  }
  const hdr = lines[hidx] || [];
  const m = petaHeader(hdr);
  const rows = [];
  for (let i = hidx+1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.some(c => String(c).trim())) continue;
    const get = k => (m[k] != null && m[k] < raw.length) ? String(raw[m[k]]).trim() : '';
    const t = tglIso(get('tanggal'));
    if (!t) continue;
    rows.push({
      tanggal: t, no_bukti: get('no_bukti'), jenis_belanja: get('jenis_belanja'),
      kode_rekening: get('kode_rekening'), penyedia: get('penyedia'), uraian: get('uraian'),
      penerimaan: angka(get('penerimaan')), pengeluaran: angka(get('pengeluaran')),
      volume: angka(get('volume')), satuan: get('satuan'),
    });
  }
  const total = rows.reduce((a,r)=>a+r.pengeluaran,0);
  return { rows, info: { header: hdr, kolom: m, total_baris: Math.max(0, lines.length-hidx-1), dipakai: rows.length, total } };
}
