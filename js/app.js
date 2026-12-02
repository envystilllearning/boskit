/* boskit-web — state, penyimpanan lokal, dan UI. Semua data tinggal di browser. */
const DB_KEY = 'boskit.v1';
const DEFAULT_SEKOLAH = {
  nama:'SD NEGERI CONTOH 1', npsn:'12345678', jenjang:'SD', jenis:'negeri',
  alamat:'Jalan Pendidikan No. 1', desa:'Sukamaju', kecamatan:'Cendana',
  kabupaten:'Contoh', provinsi:'Contoh', kode_pos:'12345',
  kepsek:'Drs. Contoh Kepala, M.Pd.', kepsek_nip:'197001011990031001',
  bendahara:'Contoh Bendahara, S.Pd.', bendahara_nip:'199001012015032002',
  npwp:'', rekening:'', bank:''
};

let state = { sekolah: {...DEFAULT_SEKOLAH}, transaksi: [], pesanan: [], seq: 1 };

function simpan() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(state)); } catch(e) { alert('Gagal menyimpan: ' + e.message); }
}
function muat() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) { const s = JSON.parse(raw); state = {...state, ...s}; }
  } catch(e) {}
  if (!Array.isArray(state.transaksi)) state.transaksi = [];
  if (!Array.isArray(state.pesanan)) state.pesanan = [];
  state.sekolah = {...DEFAULT_SEKOLAH, ...(state.sekolah || {})};
}

function tambahTransaksi(f) {
  const t = {
    id: state.seq++,
    tanggal: f.tanggal, no_bukti: f.no_bukti || '', jenis_belanja: f.jenis_belanja || '',
    kode_rekening: f.kode_rekening || '', penyedia: f.penyedia || '', uraian: f.uraian || '',
    penerimaan: Number(f.penerimaan || 0), pengeluaran: Number(f.pengeluaran || 0),
    volume: Number(f.volume || 0), satuan: f.satuan || '',
    harga_satuan: Number(f.harga_satuan || 0), sumber_dana: f.sumber_dana || 'BOSP',
    keterangan: f.keterangan || '',
    pajak: Number(f.pajak || 0), pajak_jenis: f.pajak_jenis || '',
    kode_billing: f.kode_billing || '', ntpn: f.ntpn || '',
    kondisi: f.kondisi || '', alamat_penyedia: f.alamat_penyedia || '',
    npwp_penyedia: f.npwp_penyedia || '', pengurus_barang: f.pengurus_barang || ''
  };
  state.transaksi.push(t); simpan(); return t;
}
function hapusTransaksi(id) {
  state.transaksi = state.transaksi.filter(t => t.id !== id); simpan();
}
function daftar(bulan, tahun) {
  return state.transaksi
    .filter(t => (!tahun || t.tanggal.slice(0,4) === String(tahun)) && (!bulan || t.tanggal.slice(5,7) === String(bulan).padStart(2,'0')))
    .sort((a,b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);
}
function ringkasan() {
  const rows = daftar();
  const total = rows.reduce((s,r)=>s+Number(r.pengeluaran||0),0);
  const masuk = rows.reduce((s,r)=>s+Number(r.penerimaan||0),0);
  return { jumlah: rows.length, total, penerimaan: masuk, sisa: masuk-total,
           terakhir: rows.length ? rows[rows.length-1].tanggal : '',
           rata: rows.length ? Math.round(total/rows.length) : 0 };
}

/* ---------- UI ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function nav(hal) {
  $$('.page').forEach(p => p.classList.add('hide'));
  const el = $('#page-' + hal);
  if (el) el.classList.remove('hide');
  $$('.side a').forEach(a => a.classList.toggle('on', a.dataset.hal === hal));
  ({dashboard:renderDashboard, transaksi:renderTransaksi, impor:renderImpor,
    dokumen:renderDokumen, sekolah:renderSekolah, toko:renderToko, admin:renderAdmin}[hal] || (()=>{}))();
  location.hash = hal;
}

function renderDashboard() {
  const r = ringkasan();
  const rows = daftar();
  const temuan = periksa(rows, state.sekolah);
  const sk = skor(rows, temuan);
  $('#page-dashboard').innerHTML = `
    <h1>Dashboard — ${esc(state.sekolah.nama)}</h1>
    <div class="cards">
      <div class="card"><div class="lbl">Total Transaksi</div><div class="val">${r.jumlah}</div><div class="sub">terakhir ${esc(r.terakhir||'-')}</div></div>
      <div class="card"><div class="lbl">Total Pengeluaran</div><div class="val">${rupiah(r.total)}</div><div class="sub">rata-rata ${rupiah(r.rata)}</div></div>
      <div class="card"><div class="lbl">Penerimaan</div><div class="val">${rupiah(r.penerimaan)}</div><div class="sub">sisa ${rupiah(r.sisa)}</div></div>
      <div class="card"><div class="lbl">Kesiapan SPJ</div><div class="val">${sk.total}%</div><div class="sub">${sk.masalah} temuan · ${sk.ok} bersih</div></div>
    </div>
    ${temuan.length ? `<h2>Perlu dibereskan sebelum SPJ</h2>
      <table><tr><th>No Bukti</th><th>Tanggal</th><th>Masalah</th><th>Tingkat</th></tr>
      ${temuan.slice(0,12).map(t=>`<tr><td>${esc(t.no_bukti||'-')}</td><td>${esc(t.tanggal)}</td><td>${esc(t.pesan)}</td>
        <td><span class="pill ${t.level==='berat'?'warn':''}">${t.level}</span></td></tr>`).join('')}</table>` : ''}
    <h2>Transaksi terakhir</h2>
    <table><tr><th>No</th><th>Tanggal</th><th>No Bukti</th><th>Jenis</th><th>Uraian</th><th class="num">Jumlah</th></tr>
    ${rows.slice(-8).reverse().map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.tanggal)}</td><td>${esc(x.no_bukti)}</td>
      <td>${esc(x.jenis_belanja)}</td><td>${esc(String(x.uraian).slice(0,70))}</td><td class="num">${rupiah(x.pengeluaran)}</td></tr>`).join('')
      || `<tr><td colspan="6" class="muted">Belum ada transaksi. <a href="#transaksi" onclick="nav('transaksi');return false">Tambah</a> atau <a href="#impor" onclick="nav('impor');return false">impor BKU</a>.</td></tr>`}
    </table>`;
}

function renderTransaksi() {
  $('#page-transaksi').innerHTML = `
    <h1>Daftar Transaksi</h1>
    <div id="galat"></div>
    <div class="form-card"><h2 style="margin-top:0">Tambah transaksi</h2>
      <form id="frmTambah">
        <div class="grid3">
          <div><label>Tanggal *</label><input type="date" name="tanggal" required></div>
          <div><label>No Bukti</label><input name="no_bukti" placeholder="BPU001"></div>
          <div><label>Jenis Belanja</label><select name="jenis_belanja">
            <option>Belanja Barang</option><option>Belanja Modal</option><option>Belanja Jasa</option>
            <option>Belanja Pegawai</option><option>Belanja SPPD</option><option>Penerimaan</option><option>Lainnya</option></select></div>
        </div>
        <div class="grid3">
          <div><label>Kode Rekening</label><input name="kode_rekening" placeholder="5.1.02.01.01.0001"></div>
          <div><label>Penyedia / Penerima</label><input name="penyedia"></div>
          <div><label>Sumber Dana</label><input name="sumber_dana" value="BOSP"></div>
        </div>
        <label>Uraian *</label><input name="uraian" required placeholder="Bayar atas belanja ...">
        <div class="grid3">
          <div><label>Volume</label><input name="volume" type="number" step="0.01" value="0"></div>
          <div><label>Satuan</label><input name="satuan" placeholder="unit / orang / paket"></div>
          <div><label>Harga Satuan</label><input name="harga_satuan" type="number" step="1" value="0"></div>
        </div>
        <div class="grid3">
          <div><label>Penerimaan</label><input name="penerimaan" type="number" step="1" value="0"></div>
          <div><label>Pengeluaran</label><input name="pengeluaran" type="number" step="1" value="0"></div>
          <div><label>Keterangan</label><input name="keterangan"></div>
        </div>
        <div class="grid3">
          <div><label>Pajak dipungut (Rp)</label><input name="pajak" type="number" step="1" value="0"></div>
          <div><label>Jenis Pajak</label><select name="pajak_jenis">
            <option value="">— tidak ada —</option><option>PPh 21</option><option>PPh 22</option>
            <option>PPh 23</option><option>PPN</option></select></div>
          <div><label>Kode Billing / NTPN</label><input name="kode_billing" placeholder="opsional"></div>
        </div>
        <div style="margin-top:14px"><button class="btn">Simpan</button></div>
      </form></div>
    <h2>Data</h2>
    <div id="tblTransaksi"></div>`;
  $('#frmTambah').addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    const galat = [];
    if (!f.tanggal) galat.push('Tanggal wajib diisi');
    if (!String(f.uraian||'').trim()) galat.push('Uraian wajib diisi');
    ['pengeluaran','penerimaan','volume','harga_satuan'].forEach(k => {
      if (Number(f[k]||0) < 0) galat.push(k.replace('_',' ') + ' tidak boleh negatif');
    });
    if (galat.length) {
      $('#galat').innerHTML = `<div class="card" style="border-color:#d9534f;background:#fdf3f3;margin-bottom:14px">
        <b style="color:#a02622">Data belum disimpan:</b><ul style="margin:6px 0 0 18px">${galat.map(g=>`<li>${esc(g)}</li>`).join('')}</ul></div>`;
      return;
    }
    tambahTransaksi(f); renderTransaksi();
  });
  gambarTabelTransaksi();
}

function gambarTabelTransaksi() {
  const rows = daftar();
  $('#tblTransaksi').innerHTML = `<table><tr><th>No</th><th>Tanggal</th><th>No Bukti</th><th>Jenis</th><th>Penyedia</th><th>Uraian</th><th class="num">Jumlah</th><th>Aksi</th></tr>
   ${rows.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.tanggal)}</td><td>${esc(x.no_bukti)}</td><td>${esc(x.jenis_belanja)}</td>
     <td>${esc(x.penyedia)}</td><td>${esc(String(x.uraian).slice(0,55))}</td><td class="num">${rupiah(x.pengeluaran)}</td>
     <td><button class="btn small ghost" onclick="lihatDok('kwitansi',${x.id})">Kuitansi</button>
         <button class="btn small ghost" onclick="hapusT(${x.id})">Hapus</button></td></tr>`).join('')
     || `<tr><td colspan="8" class="muted">Kosong.</td></tr>`}</table>`;
}
function hapusT(id) { if (confirm('Hapus transaksi ini?')) { hapusTransaksi(id); renderTransaksi(); } }

function renderImpor() {
  $('#page-impor').innerHTML = `
    <h1>Import BKU</h1>
    <div class="form-card">
      <p class="muted">Tempel atau pilih file CSV ekspor BKU (ARKAS / e-RKAM). Kolom dikenali otomatis:
        <b>tanggal, no bukti, jenis belanja, kode rekening, penyedia, uraian, penerimaan, pengeluaran, volume, satuan</b>.
        Pemisah <code>,</code> dan <code>;</code> dua-duanya jalan.</p>
      <label>Berkas CSV</label><input type="file" id="fileBku" accept=".csv,.txt">
      <label>atau tempel isinya</label><textarea id="txtBku" rows="6" placeholder="Tanggal;No Bukti;Uraian;Pengeluaran"></textarea>
      <div style="margin-top:14px"><button class="btn" id="btnPratinjau">Pratinjau</button></div>
    </div>
    <div id="hasilImpor"></div>`;
  $('#btnPratinjau').addEventListener('click', () => {
    const f = $('#fileBku').files[0];
    const go = teks => {
      const { rows, info } = parseCsv(teks);
      $('#hasilImpor').innerHTML = `
        <h2>Hasil baca</h2>
        <div class="cards">
          <div class="card"><div class="lbl">Baris terbaca</div><div class="val">${info.dipakai}</div><div class="sub">dari ${info.total_baris} baris data</div></div>
          <div class="card"><div class="lbl">Total pengeluaran</div><div class="val">${rupiah(info.total)}</div></div>
          <div class="card"><div class="lbl">Kolom terdeteksi</div><div class="val">${Object.keys(info.kolom).length}</div><div class="sub">${Object.keys(info.kolom).join(', ')}</div></div>
          <div class="card"><div class="lbl">Dilewati</div><div class="val">${info.total_baris - info.dipakai}</div><div class="sub">tanpa tanggal valid</div></div>
        </div>
        <div style="margin:14px 0"><button class="btn" id="btnSimpanImpor">Simpan ${rows.length} baris</button></div>
        <table><tr><th>Tanggal</th><th>No Bukti</th><th>Uraian</th><th class="num">Jumlah</th></tr>
        ${rows.slice(0,20).map(r=>`<tr><td>${esc(r.tanggal)}</td><td>${esc(r.no_bukti||'-')}</td><td>${esc(String(r.uraian).slice(0,50))}</td><td class="num">${rupiah(r.pengeluaran)}</td></tr>`).join('')}</table>`;
      $('#btnSimpanImpor').addEventListener('click', () => {
        rows.forEach(r => tambahTransaksi(r));
        alert(`${rows.length} transaksi disimpan.`);
        nav('transaksi');
      });
    };
    if (f) { const rd = new FileReader(); rd.onload = () => go(rd.result); rd.readAsText(f, 'utf-8'); }
    else go($('#txtBku').value || '');
  });
}

function renderDokumen() {
  const rows = daftar().filter(r => Number(r.pengeluaran||0) > 0);
  $('#page-dokumen').innerHTML = `
    <h1>Dokumen &amp; SPJ</h1>
    <div class="cards">
      <div class="card"><div class="lbl">Bundel SPJ</div>
        <div class="sub" style="margin:8px 0 12px">Cover, daftar lampiran, A2, buku pembantu, SPMU, lembar kendali, kuitansi urut BKU.</div>
        <button class="btn" onclick="lihatDok('bundel',0)">Buka bundel</button></div>
      <div class="card"><div class="lbl">Model A2</div><div class="sub" style="margin:8px 0 12px">Rekap realisasi per kode rekening.</div>
        <button class="btn ghost" onclick="lihatDok('a2',0)">Lihat</button></div>
      <div class="card"><div class="lbl">Buku Pembantu</div><div class="sub" style="margin:8px 0 12px">Rekap per jenis belanja + porsi.</div>
        <button class="btn ghost" onclick="lihatDok('buku',0)">Lihat</button></div>
      <div class="card"><div class="lbl">SPTJM</div><div class="sub" style="margin:8px 0 12px">Surat pernyataan tanggung jawab mutlak + 6 baris realisasi.</div>
        <button class="btn ghost" onclick="lihatDok('sptjm',0)">Lihat</button></div>
      <div class="card"><div class="lbl">Rekap Pajak</div><div class="sub" style="margin:8px 0 12px">Potongan &amp; setoran pajak + kode billing/NTPN.</div>
        <button class="btn ghost" onclick="lihatDok('pajak',0)">Lihat</button></div>
      <div class="card"><div class="lbl">Stok Opname BHP</div><div class="sub" style="margin:8px 0 12px">Berita acara persediaan barang habis pakai.</div>
        <button class="btn ghost" onclick="lihatDok('stok',0)">Lihat</button></div>
      <div class="card"><div class="lbl">Rekap Aset / BMD</div><div class="sub" style="margin:8px 0 12px">Pengadaan aset tetap dari belanja modal.</div>
        <button class="btn ghost" onclick="lihatDok('aset',0)">Lihat</button></div>
    </div>
    <h2>Dokumen per transaksi (${rows.length})</h2>
    <table><tr><th>No Bukti</th><th>Tanggal</th><th>Uraian</th><th class="num">Jumlah</th><th>Dokumen</th></tr>
    ${rows.map(x=>`<tr><td>${esc(x.no_bukti||'-')}</td><td>${esc(x.tanggal)}</td><td>${esc(String(x.uraian).slice(0,55))}</td>
      <td class="num">${rupiah(x.pengeluaran)}</td>
      <td><button class="btn small ghost" onclick="lihatDok('kwitansi',${x.id})">Kuitansi</button>
          <button class="btn small ghost" onclick="lihatDok('bast',${x.id})">BAST</button>
          <button class="btn small ghost" onclick="lihatDok('nota',${x.id})">Nota</button>
          <button class="btn small ghost" onclick="lihatDok('kendali',${x.id})">Kendali</button></td></tr>`).join('')
      || `<tr><td colspan="5" class="muted">Belum ada data.</td></tr>`}</table>`;
}

function renderSekolah() {
  const s = state.sekolah;
  $('#page-sekolah').innerHTML = `<h1>Profil Sekolah</h1>
   <div class="form-card"><form id="frmSekolah">
     <div class="grid2"><div><label>Nama Sekolah</label><input name="nama" value="${esc(s.nama)}"></div>
       <div><label>NPSN</label><input name="npsn" value="${esc(s.npsn)}"></div></div>
     <div class="grid3">
       <div><label>Jenjang</label><select name="jenjang">${['SD','SMP','SMA','SMK','MI','MTs','MA','SLB'].map(j=>`<option ${s.jenjang===j?'selected':''}>${j}</option>`).join('')}</select></div>
       <div><label>Status</label><select name="jenis">${['negeri','swasta'].map(j=>`<option ${s.jenis===j?'selected':''}>${j}</option>`).join('')}</select></div>
       <div><label>Kabupaten/Kota</label><input name="kabupaten" value="${esc(s.kabupaten)}"></div></div>
     <div class="grid3"><div><label>Alamat</label><input name="alamat" value="${esc(s.alamat)}"></div>
       <div><label>Desa</label><input name="desa" value="${esc(s.desa)}"></div>
       <div><label>Kecamatan</label><input name="kecamatan" value="${esc(s.kecamatan)}"></div></div>
     <div class="grid3"><div><label>Provinsi</label><input name="provinsi" value="${esc(s.provinsi)}"></div>
       <div><label>Kode Pos</label><input name="kode_pos" value="${esc(s.kode_pos)}"></div>
       <div><label>NPWP</label><input name="npwp" value="${esc(s.npwp)}"></div></div>
     <div class="grid2"><div><label>Kepala Sekolah</label><input name="kepsek" value="${esc(s.kepsek)}"></div>
       <div><label>NIP Kepala</label><input name="kepsek_nip" value="${esc(s.kepsek_nip)}"></div></div>
     <div class="grid2"><div><label>Bendahara</label><input name="bendahara" value="${esc(s.bendahara)}"></div>
       <div><label>NIP Bendahara</label><input name="bendahara_nip" value="${esc(s.bendahara_nip)}"></div></div>
     <div style="margin-top:14px"><button class="btn">Simpan profil</button></div>
   </form>
   <hr style="margin:18px 0;border:0;border-top:1px solid #e3e8ea">
   <p class="muted" style="font-size:12px">Data tersimpan di browser ini saja. Untuk pindah perangkat, gunakan Ekspor/Impor data di bawah.</p>
   <button class="btn ghost small" onclick="eksporData()">Ekspor data (JSON)</button>
   <label style="display:inline-block;margin-left:10px">Impor <input type="file" id="fileData" accept=".json" style="width:auto;display:inline-block"></label>
   <button class="btn ghost small" onclick="resetData()" style="margin-left:10px">Kosongkan data</button>
   </div>`;
  $('#frmSekolah').addEventListener('submit', e => {
    e.preventDefault();
    state.sekolah = {...state.sekolah, ...Object.fromEntries(new FormData(e.target).entries())};
    simpan(); alert('Profil disimpan.'); renderSekolah();
  });
  $('#fileData').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { const d = JSON.parse(rd.result); state = {...state, ...d}; simpan(); alert('Data diimpor.'); nav('dashboard'); }
      catch(err) { alert('File tidak valid: ' + err.message); }
    };
    rd.readAsText(f);
  });
}
function eksporData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'boskit-data-' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
}
function resetData() {
  if (!confirm('Kosongkan semua data transaksi di browser ini?')) return;
  state.transaksi = []; state.seq = 1; simpan(); nav('dashboard');
}

/* ---------- DOKUMEN: buka baru + tombol cetak PDF ---------- */
function lihatDok(jenis, id) {
  const s = state.sekolah, rows = daftar();
  let html = '';
  if (jenis === 'bundel') html = docBundel(s, rows);
  else if (jenis === 'a2') html = docA2(s, rows);
  else if (jenis === 'buku') html = docBukuPembantu(s, rows);
  else if (jenis === 'sptjm') html = docSptjm(s, rows);
  else if (jenis === 'pajak') html = docRekapPajak(s, rows);
  else if (jenis === 'stok') html = docStokOpname(s, rows);
  else if (jenis === 'aset') html = docAset(s, rows);
  else {
    const t = rows.find(r => r.id === id);
    if (!t) return alert('Transaksi tidak ditemukan');
    const idx = rows.filter(r=>Number(r.pengeluaran||0)>0).findIndex(r => r.id === id);
    html = jenis==='kwitansi' ? docKuitansi(s, t, idx+1)
         : jenis==='bast' ? docBastLengkap(s, t)
         : jenis==='nota' ? docNota(s, t)
         : docLembarKendali(s, t);
  }
  const w = window.open('', '_blank');
  if (!w) return alert('Popup diblokir. Izinkan popup untuk situs ini.');
  // html di sini seluruhnya dihasilkan engine kita sendiri (doc*) dan semua nilai
  // user sudah lewat esc(); bukan konten pihak ketiga.
  w.document.write(html);
  w.document.close();
  const bar = w.document.createElement('div');
  bar.setAttribute('style', 'position:fixed;right:16px;bottom:16px;background:#0c888a;color:#fff;padding:12px 18px;border-radius:8px;font:600 14px system-ui;cursor:pointer');
  bar.textContent = 'Cetak / Simpan PDF';
  bar.addEventListener('click', () => w.print());
  w.document.body.appendChild(bar);
  const st = w.document.createElement('style');
  st.textContent = '@media print{.noprint{display:none}}';
  w.document.head.appendChild(st);
}

/* ---------- TOKO ---------- */
const PAKET = {
  sekolah: { nama:'Boskit Sekolah', harga:490000, isi:[
    'Aplikasi offline di browser — data di perangkat sendiri',
    'Kuitansi, BAST, Model A2, Nota Pesanan, Tanda Terima Honor, SPMU',
    'Bundel SPJ 1 klik (PDF A4)',
    'Impor BKU CSV dengan deteksi kolom otomatis',
    'Audit 15 aturan SPJ + deteksi duplikat & selisih hitung']},
  yayasan: { nama:'Boskit Yayasan', harga:1490000, isi:[
    'Semua isi paket Sekolah',
    'Multi-sekolah (ekspor/impor profil terpisah)',
    'Template surat tugas, daftar hadir, notulen',
    'Pendampingan setup + migrasi data lama']},
  dinas: { nama:'Boskit Dinas', harga:4900000, isi:[
    'Semua isi paket Yayasan',
    'Konsolidasi lintas sekolah',
    'Pemeriksaan SPJ massal sebelum pencairan',
    'Pelatihan 1 angkatan + update format 12 bulan']},
};

function renderToko() {
  $('#page-toko').innerHTML = `
  <div class="hero"><span class="pill">Offline · Data milik sendiri · Tanpa langganan</span>
    <h1>Dokumen BOS beres.<br>Pekerjaan lebih ringan.</h1>
    <p>Satu impor BKU, langsung jadi kuitansi, BAST, Model A2, nota pesanan, tanda terima honor,
       sampai bundel SPJ siap tanda tangan. Jalan tanpa internet, data tidak keluar dari perangkat.</p></div>
  <h2 style="font-size:20px">Kenapa Boskit</h2>
  <div class="cards">
    <div class="card"><div class="lbl">Audit otomatis</div><div class="sub" style="margin-top:8px">15 aturan: duplikat no bukti, selisih volume×harga, kode rekening kosong, tanggal sebelum dana masuk, honor tanpa dasar penugasan.</div></div>
    <div class="card"><div class="lbl">Benar-benar offline</div><div class="sub" style="margin-top:8px">Data tersimpan di perangkat. Tidak butuh server, tidak hilang saat sinyal mati.</div></div>
    <div class="card"><div class="lbl">Lembar kendali</div><div class="sub" style="margin-top:8px">Satu transaksi satu lembar — dokumen yang dicocokkan pemeriksa.</div></div>
    <div class="card"><div class="lbl">Sekali bayar</div><div class="sub" style="margin-top:8px">Tanpa langganan tahunan, tanpa batas dokumen.</div></div>
  </div>
  <h2 style="font-size:20px;margin-top:32px">Paket</h2>
  <div class="paket">${Object.entries(PAKET).map(([k,p])=>`
    <div class="card"><span class="pill">${k==='sekolah'?'Paling laris':(k==='yayasan'?'Lengkap':'Institusi')}</span>
      <h3 style="margin:8px 0 0">${p.nama}</h3>
      <div class="harga">${rupiah(p.harga)}</div>
      <div class="muted" style="font-size:12px">sekali bayar · tanpa langganan</div>
      <ul>${p.isi.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>
      <button class="btn" onclick="formPesan('${k}')">Pesan paket ini</button></div>`).join('')}
  </div>
  <h2 style="font-size:20px;margin-top:32px">Pertanyaan</h2>
  <div class="card">
    <p><b>Perlu internet?</b><br>Tidak. Setelah halaman terbuka, semua kerja jalan offline.</p>
    <p><b>Data saya ke mana?</b><br>Tinggal di browser perangkat Anda. Tidak dikirim ke mana pun.</p>
    <p><b>Bisa impor dari ARKAS?</b><br>Ya, lewat ekspor CSV BKU. Kolom dikenali otomatis.</p>
    <p><b>Dokumen apa saja?</b><br>Kuitansi, BAST, Model A2, nota pesanan, tanda terima honor, SPMU, lembar kendali, bundel SPJ.</p>
  </div>
  <div id="formPesanBox"></div>`;
}

function formPesan(kode) {
  const p = PAKET[kode];
  $('#formPesanBox').innerHTML = `<div class="form-card" style="margin-top:22px">
    <h2 style="margin-top:0">Pesan ${esc(p.nama)} — ${rupiah(p.harga)}</h2>
    <form id="frmPesan"><div class="grid2">
      <div><label>Nama lengkap *</label><input name="nama" required></div>
      <div><label>No. WhatsApp *</label><input name="whatsapp" required placeholder="08xx"></div></div>
      <label>Email *</label><input name="email" type="email" required>
      <label>Nama sekolah / NPSN</label><input name="catatan">
      <div style="margin-top:14px"><button class="btn">Kirim pesanan</button></div></form>
    <p class="muted" style="font-size:12px">Pesanan dicatat di perangkat ini dan muncul di menu Pesanan. Tidak ada data yang dikirim ke server.</p></div>`;
  $('#frmPesan').addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    const kodeP = 'BK-' + Date.now().toString(36).toUpperCase();
    state.pesanan.push({...f, kode: kodeP, paket: kode, total: p.harga, status:'pending', dibuat: new Date().toISOString().slice(0,19).replace('T',' ')});
    simpan();
    $('#formPesanBox').innerHTML = `<div class="form-card" style="margin-top:22px">
      <span class="pill ok">Pesanan tercatat</span><h2>Terima kasih, ${esc(f.nama)}</h2>
      <p>Kode pesanan: <b>${kodeP}</b><br>Paket: ${esc(p.nama)}<br>Total: ${rupiah(p.harga)}</p>
      <p class="muted">Simpan kode ini. Admin akan menghubungi lewat WhatsApp.</p></div>`;
  });
}

function renderAdmin() {
  const rows = [...state.pesanan].reverse();
  const total = rows.filter(r=>r.status==='paid').reduce((a,r)=>a+r.total,0);
  $('#page-admin').innerHTML = `<h1>Pesanan masuk</h1>
    <div class="cards">
      <div class="card"><div class="lbl">Total pesanan</div><div class="val">${rows.length}</div></div>
      <div class="card"><div class="lbl">Sudah lunas</div><div class="val">${rows.filter(r=>r.status==='paid').length}</div></div>
      <div class="card"><div class="lbl">Pendapatan</div><div class="val">${rupiah(total)}</div></div>
    </div>
    <h2>Daftar</h2>
    <table><tr><th>Kode</th><th>Nama</th><th>WA</th><th>Paket</th><th class="num">Total</th><th>Status</th><th>Dibuat</th><th></th></tr>
    ${rows.map(r=>`<tr><td><b>${esc(r.kode)}</b></td><td>${esc(r.nama)}</td><td>${esc(r.whatsapp)}</td><td>${esc(r.paket)}</td>
      <td class="num">${rupiah(r.total)}</td><td><span class="pill ${r.status==='paid'?'ok':'warn'}">${esc(r.status)}</span></td>
      <td class="muted">${esc(r.dibuat)}</td>
      <td>${r.status!=='paid'?`<button class="btn small" onclick="lunas('${r.kode}')">Tandai lunas</button>`:''}</td></tr>`).join('')
      || `<tr><td colspan="8" class="muted">Belum ada pesanan.</td></tr>`}</table>
    <p class="muted" style="font-size:12px;margin-top:14px">Catatan: data pesanan tersimpan per-perangkat. Untuk toko sungguhan, sambungkan ke backend/payment gateway.</p>`;
}
function lunas(kode) {
  const p = state.pesanan.find(x=>x.kode===kode);
  if (p) { p.status='lunas'===p.status?'pending':'paid'; simpan(); renderAdmin(); }
}

/* ---------- boot ---------- */
muat();
document.addEventListener('DOMContentLoaded', () => {
  $$('.side a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); nav(a.dataset.hal); }));
  const awal = (location.hash || '#dashboard').slice(1);
  nav(['dashboard','transaksi','impor','dokumen','sekolah','toko','admin'].includes(awal) ? awal : 'dashboard');
});
