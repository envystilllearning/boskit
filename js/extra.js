/* boskit-web — 4 dokumen tambahan + perbaikan BAST.
   Struktur mengikuti praktik yang terbukti dipakai (dipanen dari output template produk sejenis),
   ditulis ulang dari nol. Bukan salinan kode. */

/* ---------- SPTJM ---------- */
function docSptjm(s, rows, opsi) {
  opsi = opsi || {};
  const belanja = rows.filter(r => Number(r.pengeluaran || 0) > 0);
  const masuk = rows.reduce((a, r) => a + Number(r.penerimaan || 0), 0);
  const keluar = belanja.reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const tgl = belanja[0]?.tanggal || new Date().toISOString().slice(0, 10);
  const tahun = String(tgl).slice(0, 4);
  const tahap = opsi.tahap || 'Tahap I (Januari – Juni)';
  const operasional = belanja.filter(r => !/modal/i.test(String(r.jenis_belanja || '')))
                             .reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const modal = keluar - operasional;
  const pegawai = belanja.filter(r => /pegawai|honor/i.test(String(r.jenis_belanja || '')))
                         .reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const saldoAwal = Number(opsi.saldoAwal || 0);
  const sisa = saldoAwal + masuk - keluar;
  const baris = [
    ['Saldo Awal Periode', rupiah(saldoAwal)],
    ['Penerimaan Dana BOSP', rupiah(masuk)],
    [`Realisasi Belanja Operasional <span class="note">(Pegawai: ${rupiah(pegawai)} · Barang &amp; Jasa: ${rupiah(operasional - pegawai)})</span>`, rupiah(operasional)],
    ['Realisasi Belanja Modal', rupiah(modal)],
    ['Total Realisasi Pengeluaran <span class="note">(Berdasarkan BKU &amp; SPMU)</span>', rupiah(keluar)],
    ['Sisa Saldo Kas Akhir Periode', rupiah(sisa)],
  ].map((r, i) => `<tr><td class="ctr">${i + 1}</td><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join('');

  const isi = `${kop(s)}
  <h2 class="judul">Surat Pernyataan Tanggung Jawab Mutlak (SPTJM)</h2>
  <p class="nomor">Nomor: ${esc(opsi.nomor || ('421.2/001/' + tahun))}</p>
  <p>Yang bertanda tangan di bawah ini:</p>
  <table class="kv">
    <tr><td class="k">Nama</td><td>: <b>${esc(s.kepsek || '.....................')}</b></td></tr>
    <tr><td class="k">Jabatan</td><td>: Kepala ${esc(s.nama || 'Satuan Pendidikan')}</td></tr>
    <tr><td class="k">Satuan Pendidikan</td><td>: ${esc(s.nama || '-')}</td></tr>
    <tr><td class="k">NPSN / Alamat</td><td>: ${esc(s.npsn || '-')} / ${esc(s.alamat || '-')}</td></tr>
    <tr><td class="k">Nomor / Tgl. DPA</td><td>: ${esc(opsi.dpa || '-')}</td></tr>
  </table>
  <p>Menyatakan dengan sesungguhnya bahwa saya bertanggung jawab penuh secara formal dan material
  atas penerimaan, penggunaan dana, serta kewajiban perpajakan <b>BOSP</b> pada <b>${esc(tahap)}</b>
  Tahun Anggaran <b>${tahun}</b> dengan rincian realisasi sebagai berikut:</p>
  <table class="grid">
    <thead><tr><th style="width:6%">No</th><th>Uraian Komponen Dana &amp; Realisasi</th><th style="width:26%">Jumlah (Rp)</th></tr></thead>
    <tbody>${baris}</tbody>
  </table>
  <p>Dengan ini saya menyatakan dengan penuh tanggung jawab bahwa:</p>
  <ol class="note" style="font-size:10pt">
    <li>Dana BOSP tersebut telah digunakan sesuai Rencana Kegiatan dan Anggaran Sekolah (RKAS)
        serta Petunjuk Teknis Pengelolaan Dana BOSP yang berlaku.</li>
    <li>Perhitungan, pemungutan/pemotongan, dan penyetoran pajak (PPN/PPh) atas transaksi
        pengeluaran telah dilaksanakan sesuai ketentuan peraturan perundang-undangan.</li>
    <li>Apabila di kemudian hari terdapat kekeliruan, saya bersedia bertanggung jawab dan
        menyelesaikan sesuai ketentuan.</li>
  </ol>
  ${ttdKiriKanan(s, 'Yang Menyatakan,', s.kepsek || '', s.kepsek_nip || '', 'Mengetahui,<br>Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('SPTJM', isi);
}

/* ---------- Rekap Potongan & Setoran Pajak ---------- */
function docRekapPajak(s, rows, opsi) {
  opsi = opsi || {};
  const belanja = rows.filter(r => Number(r.pengeluaran || 0) > 0);
  // Pajak diisi manual per transaksi (field pajak_*), kalau kosong dianggap tidak dipungut.
  const denganPajak = belanja.filter(r => Number(r.pajak || 0) > 0);
  const totalPajak = denganPajak.reduce((a, r) => a + Number(r.pajak || 0), 0);
  const baris = denganPajak.map((r, i) => `<tr>
      <td class="ctr">${i + 1}</td><td class="ctr">${esc(r.tanggal)}</td><td class="ctr">${esc(r.no_bukti || '-')}</td>
      <td>${esc(r.pajak_jenis || '-')}</td><td>${esc(String(r.uraian || '').slice(0, 45))}</td>
      <td class="num">${rupiah(r.pajak)}</td><td class="ctr">${esc(r.kode_billing || '-')}</td>
      <td class="ctr">${esc(r.ntpn || '-')}</td></tr>`).join('')
    || `<tr><td colspan="8" class="note" style="text-align:center">Tidak ada transaksi dengan potongan pajak tercatat.</td></tr>`;
  const tgl = belanja[0]?.tanggal || '2000-01-01';
  const isi = `${kop(s)}
  <h2 class="judul">Rekapitulasi Pemotongan &amp; Penyetoran Pajak</h2>
  <p class="nomor">Periode: ${tanggalPanjang(tgl)} · Sumber Dana BOSP</p>
  <table class="grid">
    <thead><tr><th style="width:5%">No</th><th style="width:11%">Tanggal</th><th style="width:11%">Bukti</th>
    <th style="width:13%">Jenis Pajak</th><th>Uraian</th><th style="width:13%">Nilai (Rp)</th>
    <th style="width:12%">Kode Billing</th><th style="width:12%">NTPN / Tgl</th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot><tr><td colspan="5">JUMLAH PAJAK</td><td class="num">${rupiah(totalPajak)}</td><td colspan="2"></td></tr></tfoot>
  </table>
  <p class="note">Pemisahan SIPLah / non-SIPLah dapat ditambahkan bila diperlukan untuk pelaporan.
  Transaksi tanpa nilai pajak dianggap tidak dipungut — periksa kembali kewajiban PPh 21/22/23 dan PPN.</p>
  ${ttdKiriKanan(s, 'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', 'Bendahara BOS', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Rekap Pajak', isi);
}

/* ---------- Berita Acara Stok Opname BHP ---------- */
function docStokOpname(s, rows) {
  const bhp = rows.filter(r => Number(r.pengeluaran || 0) > 0 &&
    /barang/i.test(String(r.jenis_belanja || '')) && !/modal/i.test(String(r.jenis_belanja || '')));
  const total = bhp.reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const baris = bhp.map((r, i) => `<tr>
      <td class="ctr">${i + 1}</td><td>${esc(String(r.uraian || '').slice(0, 55))}</td>
      <td class="ctr">${r.volume ? r.volume + ' ' + esc(r.satuan || '') : '-'}</td>
      <td class="num">${rupiah(r.harga_satuan)}</td>
      <td class="num">${rupiah(r.pengeluaran)}</td>
      <td class="ctr">${esc(r.no_bukti || '-')}</td></tr>`).join('')
    || `<tr><td colspan="6" class="note" style="text-align:center">Tidak ada transaksi barang habis pakai.</td></tr>`;
  const tgl = bhp[0]?.tanggal || new Date().toISOString().slice(0, 10);
  const isi = `${kop(s)}
  <h2 class="judul">Berita Acara Stok Opname Barang Habis Pakai</h2>
  <p class="nomor">Periode s.d. ${tanggalPanjang(tgl)} · Sumber Dana BOSP</p>
  <p>Pada hari ini ${hariTanggal(tgl)}, telah dilakukan pemeriksaan dan pencatatan persediaan
  barang habis pakai (BHP) hasil pengadaan dana BOSP pada ${esc(s.nama || 'Satuan Pendidikan')},
  dengan rincian sebagai berikut:</p>
  <table class="grid">
    <thead><tr><th style="width:6%">No</th><th>Nama Barang Habis Pakai</th><th style="width:12%">Volume</th>
    <th style="width:16%">Harga Satuan</th><th style="width:18%">Jumlah Harga</th><th style="width:12%">No. Bukti</th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot><tr><td colspan="4">JUMLAH</td><td class="num">${rupiah(total)}</td><td></td></tr></tfoot>
  </table>
  <p>Demikian berita acara ini dibuat dengan sebenarnya.</p>
  ${ttdKiriKanan(s, 'Yang Memeriksa,<br>Pengurus Barang', s.pengurus_barang || s.bendahara || '', '', 'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Stok Opname BHP', isi);
}

/* ---------- Rekap Aset / Barang Milik Daerah ---------- */
function docAset(s, rows) {
  const modal = rows.filter(r => Number(r.pengeluaran || 0) > 0 && /modal/i.test(String(r.jenis_belanja || '')));
  const total = modal.reduce((a, r) => a + Number(r.pengeluaran || 0), 0);
  const baris = modal.map((r, i) => `<tr>
      <td class="ctr">${i + 1}</td><td class="ctr">${esc(r.tanggal)}</td><td class="ctr">${esc(r.no_bukti || '-')}</td>
      <td>${esc(String(r.jenis_belanja || '').replace('Belanja ', ''))}</td>
      <td>${esc(String(r.uraian || '').slice(0, 50))}</td>
      <td class="ctr">${r.volume ? r.volume + ' ' + esc(r.satuan || '') : '-'}</td>
      <td class="num">${rupiah(r.harga_satuan)}</td>
      <td class="num">${rupiah(r.pengeluaran)}</td></tr>`).join('')
    || `<tr><td colspan="8" class="note" style="text-align:center">Tidak ada belanja modal.</td></tr>`;
  const tgl = modal[0]?.tanggal || new Date().toISOString().slice(0, 10);
  const isi = `${kop(s)}
  <h2 class="judul">Rekapitulasi Pengadaan Barang Milik Daerah / Aset Tetap</h2>
  <p class="nomor">Belanja Modal · s.d. ${tanggalPanjang(tgl)}</p>
  <table class="grid">
    <thead><tr><th style="width:5%">No</th><th style="width:11%">Tanggal</th><th style="width:11%">No. Bukti</th>
    <th style="width:14%">Jenis Aset</th><th>Nama Barang / Spesifikasi</th><th style="width:10%">Vol</th>
    <th style="width:14%">Harga Satuan</th><th style="width:15%">Jumlah Harga</th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot><tr><td colspan="7">TOTAL PEROLEHAN ASET BELANJA MODAL</td><td class="num">${rupiah(total)}</td></tr></tfoot>
  </table>
  <p>Terbilang: <i>${uangKata(total)}</i></p>
  ${ttdKiriKanan(s, 'Pengurus Barang', s.pengurus_barang || s.bendahara || '', '', 'Mengetahui,<br>Kepala Sekolah', s.kepsek || '', s.kepsek_nip || '', s.kabupaten || s.kecamatan || '', tgl)}`;
  return htmlDoc('Rekap Aset', isi);
}

/* ---------- BAST versi lengkap (dengan kolom Kondisi) ---------- */
function docBastLengkap(s, t) {
  const no = t.no_bukti || '-';
  const vol = Number(t.volume || 0), hs = Number(t.harga_satuan || 0), nilai = Number(t.pengeluaran || 0);
  const kondisi = t.kondisi || 'Baik & Lengkap';
  const baris = `<tr><td class="ctr">1</td><td>${esc(t.uraian)}</td>
    <td class="ctr">${vol || 1} ${esc(t.satuan || 'unit')}</td>
    <td class="num">${rupiah(hs || nilai)}</td><td class="num">${rupiah(nilai)}</td>
    <td class="ctr">${esc(kondisi)}</td></tr>`;
  const isi = `${kop(s)}
  <h2 class="judul">Berita Acara Pemeriksaan dan Serah Terima Barang / Jasa</h2>
  <p class="nomor">Nomor: ${esc(no)}/BAST/${romawi(Number(String(t.tanggal || '').slice(5, 7)))}/${String(t.tanggal || '').slice(0, 4)}</p>
  <p>Pada hari ini, <b>${hariTanggal(t.tanggal)}</b>, bertempat di ${esc(s.kecamatan || s.desa || '')},
  kami yang bertanda tangan di bawah ini:</p>
  <table class="kv" style="border:1px solid #000;padding:6px">
    <tr><td colspan="2" style="border-bottom:1px solid #ddd"><b>I. Pihak Pertama (Penyedia / Yang Menyerahkan)</b></td></tr>
    <tr><td class="k">Nama / Toko</td><td>: ${esc(t.penyedia || '.....................')}</td></tr>
    <tr><td class="k">Alamat</td><td>: ${esc(t.alamat_penyedia || 'di Tempat')}</td></tr>
    <tr><td class="k">NPWP</td><td>: ${esc(t.npwp_penyedia || '-')}</td></tr>
  </table>
  <table class="kv" style="border:1px solid #000;padding:6px;margin-top:6px">
    <tr><td colspan="2" style="border-bottom:1px solid #ddd"><b>II. Pihak Kedua (Penerima / Pemeriksa Barang)</b></td></tr>
    <tr><td class="k">Nama</td><td>: ${esc(s.bendahara || '.....................')}</td></tr>
    <tr><td class="k">NIP</td><td>: ${esc(s.bendahara_nip || '-')}</td></tr>
    <tr><td class="k">Jabatan</td><td>: Bendahara BOS</td></tr>
  </table>
  <p>Pihak Pertama telah menyerahkan kepada Pihak Kedua, dan Pihak Kedua telah memeriksa serta menerima
  dengan hasil <b>${esc(kondisi)}</b> atas pengadaan barang/jasa untuk keperluan
  <b>${esc(t.uraian)}</b> dengan rincian sebagai berikut:</p>
  <table class="grid">
    <thead><tr><th style="width:5%">No</th><th>Nama Barang / Jasa / Spesifikasi</th>
    <th style="width:12%">Banyaknya</th><th style="width:15%">Harga Satuan</th>
    <th style="width:16%">Jumlah Harga</th><th style="width:14%">Kondisi</th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot><tr><td colspan="4">TOTAL NILAI SERAH TERIMA</td><td class="num">${rupiah(nilai)}</td><td></td></tr></tfoot>
  </table>
  <p class="note">Catatan: ${esc(t.keterangan || '-')}</p>
  ${ttdKiriKanan(s, 'Yang Menyerahkan', t.penyedia || '.....................', '-', 'Yang Menerima', s.bendahara || '', s.bendahara_nip || '', s.kabupaten || s.kecamatan || '', t.tanggal)}`;
  return htmlDoc('BAST ' + no, isi);
}
