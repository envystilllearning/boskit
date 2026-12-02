/* boskit-web — ekspor Excel .xlsx asli (OOXML + ZIP buatan sendiri, tanpa dependensi).
   Pola: multi-sheet, header berwarna, border, baris beku, lebar kolom otomatis. */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function buildZip(entries) {
  const enc = new TextEncoder();
  const locals = [], centrals = [];
  let offset = 0;
  for (const e of entries) {
    const name = enc.encode(e.name);
    const data = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
    const crc = crc32(data);
    const lfh = new Uint8Array(30 + name.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, 0, true); lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
    lfh.set(name, 30);
    locals.push(lfh, data);
    const cdh = new Uint8Array(46 + name.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
    cdh.set(name, 46);
    centrals.push(cdh);
    offset += lfh.length + data.length;
  }
  const cdSize = centrals.reduce((s, b) => s + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const parts = [...locals, ...centrals, eocd];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const xe = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
function colLetter(i) {
  let n = i + 1, out = '';
  while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); }
  return out;
}

/** sheet = { nama, kolom:[{judul, lebar, tipe}], baris:[[..]] } */
function xlsxBlob(sheets) {
  if (sheets.length > 1) sheets = sheets.map((s, i) => ({ ...s, nama: (s.nama || 'Sheet' + (i + 1)).slice(0, 31) }));
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
 <fonts count="3">
  <font><sz val="10"/><name val="Calibri"/></font>
  <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  <font><b/><sz val="10"/><name val="Calibri"/></font>
 </fonts>
 <fills count="3">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="gray125"/></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FF0C888A"/><bgColor indexed="64"/></patternFill></fill>
 </fills>
 <borders count="2">
  <border><left/><right/><top/><bottom/><diagonal/></border>
  <border><left style="thin"><color rgb="FF9CA3AF"/></left><right style="thin"><color rgb="FF9CA3AF"/></right>
   <top style="thin"><color rgb="FF9CA3AF"/></top><bottom style="thin"><color rgb="FF9CA3AF"/></bottom></border>
 </borders>
 <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
 <cellXfs count="4">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
  <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  <xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
  <xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
 </cellXfs>
</styleSheet>`;

  const sheetXml = sheets.map(sh => {
    const cols = (sh.kolom || []).map((k, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="${k.lebar || 16}" customWidth="1"/>`).join('');
    const head = `<row r="1">` + (sh.kolom || []).map((k, i) =>
      `<c r="${colLetter(i)}1" s="1" t="inlineStr"><is><t>${xe(k.judul)}</t></is></c>`).join('') + `</row>`;
    const body = (sh.baris || []).map((row, ri) => {
      const r = ri + 2;
      const cells = row.map((v, ci) => {
        const ref = `${colLetter(ci)}${r}`;
        const tipe = (sh.kolom[ci] || {}).tipe;
        if (tipe === 'angka' && v !== '' && v != null && !isNaN(Number(v)))
          return `<c r="${ref}" s="2"><v>${Number(v)}</v></c>`;
        return `<c r="${ref}" s="0" t="inlineStr"><is><t>${xe(v)}</t></is></c>`;
      }).join('');
      return `<row r="${r}">${cells}</row>`;
    }).join('');
    const freeze = `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${freeze}<cols>${cols}</cols><sheetData>${head}${body}</sheetData></worksheet>`;
  });

  const wb = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${xe(s.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const entries = [
    { name: '[Content_Types].xml', data: ct },
    { name: '_rels/.rels', data: rootRels },
    { name: 'xl/workbook.xml', data: wb },
    { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
    { name: 'xl/styles.xml', data: styles },
    ...sheetXml.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x })),
  ];
  const zip = buildZip(entries);
  return new Blob([zip], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function unduhBlob(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Ekspor data Boskit ke workbook 3 sheet: Transaksi, Rekap Belanja, Item Belanja */
function eksporXlsx() {
  const rows = daftar();
  const belanja = rows.filter(r => Number(r.pengeluaran || 0) > 0);
  const s = state.sekolah;
  const trx = {
    nama: 'Transaksi',
    kolom: [
      { judul: 'No', lebar: 5, tipe: 'angka' }, { judul: 'Tanggal', lebar: 12 },
      { judul: 'No Bukti', lebar: 12 }, { judul: 'Jenis Belanja', lebar: 20 },
      { judul: 'Kode Rekening', lebar: 22 }, { judul: 'Penyedia', lebar: 24 },
      { judul: 'Uraian', lebar: 48 }, { judul: 'Volume', lebar: 9, tipe: 'angka' },
      { judul: 'Satuan', lebar: 10 }, { judul: 'Harga Satuan', lebar: 15, tipe: 'angka' },
      { judul: 'Penerimaan', lebar: 15, tipe: 'angka' }, { judul: 'Pengeluaran', lebar: 15, tipe: 'angka' },
      { judul: 'Pajak', lebar: 12, tipe: 'angka' }, { judul: 'Jenis Pajak', lebar: 12 },
    ],
    baris: rows.map((r, i) => [i + 1, r.tanggal, r.no_bukti || '', r.jenis_belanja || '', r.kode_rekening || '',
      r.penyedia || '', r.uraian || '', r.volume || 0, r.satuan || '', r.harga_satuan || 0,
      r.penerimaan || 0, r.pengeluaran || 0, r.pajak || 0, r.pajak_jenis || '']),
  };
  const per = {};
  belanja.forEach(r => {
    const k = r.jenis_belanja || 'Lainnya';
    per[k] = per[k] || { n: 0, total: 0 };
    per[k].n++; per[k].total += Number(r.pengeluaran || 0);
  });
  const total = Object.values(per).reduce((a, b) => a + b.total, 0);
  const rekap = {
    nama: 'Rekap Belanja',
    kolom: [{ judul: 'No', lebar: 5, tipe: 'angka' }, { judul: 'Jenis Belanja', lebar: 26 },
      { judul: 'Jumlah Transaksi', lebar: 16, tipe: 'angka' }, { judul: 'Total (Rp)', lebar: 18, tipe: 'angka' },
      { judul: 'Porsi (%)', lebar: 12 }],
    baris: Object.keys(per).sort((a, b) => per[b].total - per[a].total)
      .map((k, i) => [i + 1, k, per[k].n, per[k].total, total ? (per[k].total / total * 100).toFixed(1) : '0'])
      .concat([['', 'JUMLAH', belanja.length, total, '100.0']]),
  };
  const auditSheet = {
    nama: 'Temuan Audit',
    kolom: [{ judul: 'No Bukti', lebar: 14 }, { judul: 'Tanggal', lebar: 12 },
      { judul: 'Tingkat', lebar: 10 }, { judul: 'Temuan', lebar: 70 }],
    baris: periksa(rows, s).map(t => [t.no_bukti || '-', t.tanggal, t.level, t.pesan]),
  };
  const blob = xlsxBlob([trx, rekap, auditSheet]);
  const slug = (s.nama || 'sekolah').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
  unduhBlob(blob, `boskit-${slug}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return blob.size;
}
