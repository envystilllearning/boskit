# Boskit — Aplikasi Administrasi Dana BOS

Aplikasi web offline untuk menyiapkan administrasi dana BOS/BOSP: dari satu impor BKU
langsung jadi kuitansi, BAST, Model A2, nota pesanan, tanda terima honor, SPMU,
lembar kendali transaksi, dan bundel SPJ siap cetak A4.

**Tanpa server. Tanpa login. Data tinggal di browser perangkat Anda.**

## Buka aplikasinya

Deploy statis — cukup buka `index.html`, atau pakai GitHub Pages.

## Yang bisa dilakukan

| Fitur | Keterangan |
|---|---|
| Daftar transaksi | Tambah, filter per bulan/tahun, hapus |
| Import BKU | CSV dari ekspor ARKAS/e-RKAM; kolom + pemisah dikenali otomatis |
| Profil sekolah | Kop surat, kepala sekolah, bendahara, NIP |
| Kuitansi | 9 unsur wajib: nomor, tanggal, uang dalam huruf, rincian volume × harga, TTD penerima, meterai otomatis bila > Rp5 juta, TTD kepala + bendahara |
| BAST / Nota Pesanan | Barang, volume, satuan, harga satuan, jumlah |
| Model A2 | Rekap realisasi per kode rekening |
| Buku Pembantu | Rekap per jenis belanja + porsi persen |
| SPMU | Surat perintah membayar seluruh pengeluaran satu periode |
| Daftar Penerima Honor | Dengan kolom tanda tangan |
| Lembar Kendali | Satu transaksi satu lembar: nominal, lampiran wajib per jenis belanja, status meterai, cek hitung |
| Bundel SPJ | Satu PDF, urutan mengikuti urutan pemeriksa |
| Audit SPJ | 15 aturan, skor 0–100 |
| Toko | Landing + form pesanan (tersimpan lokal) |

## Audit 15 aturan

1. Nomor bukti kosong
2. Nomor bukti dobel
3. Uraian kosong
4. Kuitansi tanpa rincian (volume & harga satuan)
5. Kode rekening kosong
6. Selisih volume × harga satuan
7. Nilai transaksi nol
8. Belanja barang/jasa tanpa penyedia
9. Format tanggal tidak valid
10. Honor tanpa dasar penugasan
11. Nominal > Rp5 juta perlu meterai
12. Campur tahun anggaran
13. Penerimaan belum tercatat
14. Transaksi bertanggal sebelum dana diterima
15. Tanggal tidak berurutan

Porsi honor di atas 20% (negeri) / 40% (swasta) muncul sebagai **peringatan**, bukan vonis —
angka batasnya belum diverifikasi ke teks Permendikdasmen 8/2026.

## Urutan bundel SPJ

```
Cover → Daftar Lampiran → Model A2 → Buku Pembantu → SPMU
→ Lembar Kendali (per transaksi) → Kuitansi (urut BKU) → Daftar Penerima Honor
```

## Struktur

```
index.html      kerangka + navigasi
js/engine.js    generator dokumen, audit, parser CSV, format angka/terbilang
js/app.js       state, penyimpanan lokal, render UI
css/app.css     tampilan
```

## Batas yang jujur

- Data disimpan di `localStorage` browser ini. Pindah perangkat lewat menu
  **Profil Sekolah → Ekspor / Impor data**.
- Belum ada login, multi-sekolah dalam satu tampilan, dan sinkronisasi antar perangkat.
- Angka batas porsi honor belum dikonfirmasi ke JUKNIS tahun berjalan.
- Form pesanan toko hanya mencatat lokal; tidak ada pembayaran.

## Lisensi

MIT — lihat `LICENSE`.
