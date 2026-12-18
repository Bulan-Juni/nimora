import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const tools = [
  { id:'compress-pdf', name:'Kompres PDF', desc:'Perkecil PDF, terutama hasil pindai atau yang berisi gambar.', category:'pdf', icon:'PDF', color:'coral', glyph:'⇣', tag:'PDF', keywords:'compress' },
  { id:'merge-pdf', name:'Gabungkan PDF', desc:'Satukan beberapa file PDF.', category:'pdf', icon:'PDF', color:'peach', glyph:'+', tag:'PDF', keywords:'merge' },
  { id:'split-pdf', name:'Pisahkan PDF', desc:'Ambil halaman yang kamu butuhkan.', category:'pdf', icon:'PDF', color:'rose', glyph:'✂', tag:'PDF', keywords:'split' },
  { id:'compress-image', name:'Kompres Gambar', desc:'Perkecil ukuran gambar sesuai kebutuhan.', category:'image', icon:'IMG', color:'purple', glyph:'↙', tag:'GAMBAR', keywords:'compress image' },
  { id:'image-pdf', name:'Gambar ke PDF', desc:'Jadikan beberapa gambar satu file PDF.', category:'image', icon:'IMG', color:'blue', glyph:'▧', tag:'GAMBAR', keywords:'image to pdf' },
  { id:'word-pdf', name:'Word ke PDF', desc:'Ubah dokumen Word menjadi PDF.', category:'document', icon:'W', color:'indigo', glyph:'→', tag:'DOKUMEN', pending:true, keywords:'docx word to pdf' },
  { id:'excel-pdf', name:'Excel ke PDF', desc:'Ubah spreadsheet Excel menjadi PDF.', category:'document', icon:'X', color:'green', glyph:'→', tag:'DOKUMEN', pending:true, keywords:'xlsx excel to pdf' },
  { id:'ppt-pdf', name:'PowerPoint ke PDF', desc:'Ubah presentasi menjadi PDF.', category:'document', icon:'P', color:'orange', glyph:'→', tag:'DOKUMEN', pending:true, keywords:'pptx powerpoint to pdf' }
];
const $ = selector => document.querySelector(selector);
const grid = $('#tool-grid'), search = $('#search'), dialog = $('#tool-dialog');
const fileInput = $('#file-input'), fileList = $('#file-list'), options = $('#tool-options'), message = $('#tool-message'), processButton = $('#process-button'), download = $('#download-link');
const MAX_FILE = 40 * 1024 * 1024, MAX_TOTAL = 80 * 1024 * 1024, MAX_FILES = 20, MAX_PIXELS = 20000000;
let currentFilter = 'all', selectedTool = null, selectedFiles = [], resultUrl = null, busy = false;
function render() {
  const query = search.value.trim().toLowerCase();
  const visible = tools.filter(tool => (currentFilter === 'all' || tool.category === currentFilter) && `${tool.name} ${tool.desc} ${tool.tag} ${tool.keywords || ''}`.toLowerCase().includes(query));
  grid.innerHTML = visible.map(tool => `<button class="tool-card" data-id="${tool.id}"><span class="tool-icon ${tool.color}"><span class="file-shape"><b>${tool.icon}</b></span><span class="tool-glyph">${tool.glyph}</span></span><span class="tool-name">${tool.name}</span><span class="tool-desc">${tool.desc}</span><span class="tool-tag">${tool.tag} <span>${tool.pending ? 'SEGERA HADIR' : 'SIAP DIGUNAKAN'}</span></span></button>`).join('');
  $('#empty').hidden = visible.length > 0;
}
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { currentFilter = button.dataset.filter; document.querySelectorAll('.filter').forEach(item => { item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', String(item === button)); }); render(); }));
search.addEventListener('input', render);
function clearResult() { if (resultUrl) URL.revokeObjectURL(resultUrl); resultUrl = null; download.hidden = true; download.removeAttribute('href'); message.textContent = ''; }
function openTool(tool) {
  selectedTool = tool; selectedFiles = []; fileInput.value = ''; fileList.replaceChildren(); options.replaceChildren(); clearResult();
  $('#dialog-title').textContent = tool.name;
  const isImage = tool.category === 'image';
  const multiple = ['merge-pdf','image-pdf'].includes(tool.id);
  fileInput.accept = isImage ? 'image/jpeg,image/png,image/webp' : '.pdf,application/pdf'; fileInput.multiple = multiple;
  $('#file-hint').textContent = `${isImage ? 'JPG, PNG, atau WebP' : 'PDF'} · Maks. 40 MiB per file${multiple ? ' · Maks. 20 file / 80 MiB total' : ''}`;
  $('#dialog-description').textContent = tool.desc;
  $('#privacy-note').textContent = 'File diproses di perangkatmu, tanpa diunggah ke server.';
  $('#tool-form').hidden = !!tool.pending;
  if (tool.pending) $('#dialog-description').textContent = 'Alat ini masih dalam pengembangan dan belum bisa digunakan.';
  if (tool.id === 'split-pdf') options.innerHTML = '<label class="option-label" for="pages">Halaman yang ingin diambil</label><input class="option-input" id="pages" placeholder="Contoh: 1-3, 5, 8" autocomplete="off"><small>Nomor halaman dimulai dari 1.</small>';
  if (tool.id === 'compress-image') options.innerHTML = '<label class="option-label" for="quality">Kualitas gambar</label><select class="option-input" id="quality"><option value="0.8">Seimbang (80%)</option><option value="0.6">Lebih kecil (60%)</option><option value="0.92">Kualitas tinggi (92%)</option></select><small>Hasil disimpan sebagai JPEG. Transparansi menjadi putih.</small>';
  if (tool.id === 'compress-pdf') options.innerHTML = '<label class="option-label" for="quality">Kualitas hasil</label><select class="option-input" id="quality"><option value="0.7">Seimbang</option><option value="0.5">Lebih kecil</option><option value="0.85">Kualitas lebih tinggi</option></select><small>Setiap halaman akan diubah menjadi gambar. Teks tidak bisa dipilih atau dicari; tautan, formulir, dan tanda tangan tidak dipertahankan. Cocok untuk PDF hasil pindai.</small>';
  if (tool.id === 'image-pdf') options.innerHTML = '<small>Setiap gambar menjadi satu halaman. Atur urutannya pada daftar file. Area transparan akan menjadi putih.</small>';
  if (tool.id === 'merge-pdf') options.innerHTML = '<small>Atur urutan pada daftar file. Formulir, tanda tangan, dan tautan mungkin tidak dipertahankan.</small>';
  if (tool.id === 'split-pdf') options.insertAdjacentHTML('beforeend', '<small>Formulir, tanda tangan, dan tautan mungkin tidak dipertahankan.</small>');
  processButton.disabled = false; processButton.textContent = 'Proses file'; dialog.showModal();
}
grid.addEventListener('click', event => { const card = event.target.closest('.tool-card'); if (card) openTool(tools.find(tool => tool.id === card.dataset.id)); });
$('.dialog-close').addEventListener('click', () => { if (!busy) dialog.close(); });
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
dialog.addEventListener('click', event => { if (event.target === dialog && !busy) dialog.close(); });
dialog.addEventListener('close', clearResult);
document.addEventListener('keydown', event => { if (event.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !dialog.open) { event.preventDefault(); search.focus(); } });
function prettySize(size) { return size < 1024 ? `${size} B` : size < 1048576 ? `${(size / 1024).toFixed(1)} KiB` : `${(size / 1048576).toFixed(2)} MiB`; }
function showFiles() {
  fileList.replaceChildren();
  selectedFiles.forEach((file, index) => {
    const row = document.createElement('div'); row.className = 'file-row';
    const label = document.createElement('span'); label.className = 'file-name'; label.textContent = `${index + 1}. ${file.name} · ${prettySize(file.size)}`; row.append(label);
    if (fileInput.multiple) for (const [labelText, offset] of [['↑', -1], ['↓', 1]]) { const button = document.createElement('button'); button.type = 'button'; button.textContent = labelText; button.className = 'file-order'; button.disabled = index + offset < 0 || index + offset >= selectedFiles.length; button.setAttribute('aria-label', `Pindahkan ${file.name} ke ${offset < 0 ? 'atas' : 'bawah'}`); button.addEventListener('click', () => { [selectedFiles[index], selectedFiles[index + offset]] = [selectedFiles[index + offset], selectedFiles[index]]; clearResult(); showFiles(); const movedRow = fileList.querySelectorAll('.file-row')[index + offset]; (movedRow.querySelector(`button:nth-of-type(${offset < 0 ? 1 : 2}):not(:disabled)`) || movedRow.querySelector('button:not(:disabled)'))?.focus(); }); row.append(button); }
    fileList.append(row);
  });
}
fileInput.addEventListener('change', () => { clearResult(); selectedFiles = [...fileInput.files]; showFiles(); });
options.addEventListener('input', clearResult); options.addEventListener('change', clearResult);
function validateFiles(files) {
  if (!files.length) throw Error('Pilih file terlebih dahulu.');
  if (selectedTool.id === 'merge-pdf' && files.length < 2) throw Error('Pilih minimal dua file PDF untuk digabungkan.');
  if (files.length > MAX_FILES) throw Error('Maksimal 20 file dalam satu proses.');
  if (files.some(file => !file.size || file.size > MAX_FILE)) throw Error('Pastikan setiap file tidak kosong dan berukuran paling besar 40 MiB.');
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL) throw Error('Ukuran seluruh file tidak boleh lebih dari 80 MiB.');
  const image = selectedTool.category === 'image';
  if (files.some(file => image ? !/\.(jpe?g|png|webp)$/i.test(file.name) : !/\.pdf$/i.test(file.name))) throw Error(image ? 'Pilih file JPG, PNG, atau WebP.' : 'Pilih file PDF yang valid.');
}
async function loadPdf(file) {
  const bytes = await file.arrayBuffer();
  if (new TextDecoder('ascii').decode(bytes.slice(0, 5)) !== '%PDF-') throw Error(`“${file.name}” bukan file PDF yang valid.`);
  try { return await PDFDocument.load(bytes); } catch (error) { if (/encrypt/i.test(String(error))) throw Error('PDF terkunci atau terenkripsi belum didukung.'); throw Error('PDF tidak dapat dibaca. Pastikan file tidak rusak atau terkunci.'); }
}
function pageRange(value, total) {
  if (!value.trim()) throw Error('Isi halaman yang ingin diambil.');
  const pages = [], seen = new Set();
  for (const part of value.split(',')) { const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!match) throw Error('Format halaman tidak valid. Contoh: 1-3, 5.'); const start = Number(match[1]), end = Number(match[2] || match[1]); if (start < 1 || end < start || end > total) throw Error(`Pilih halaman antara 1 dan ${total}.`); for (let n=start; n<=end; n++) if (!seen.has(n)) { seen.add(n); pages.push(n-1); } }
  return pages;
}
async function imageCanvas(file) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const png = [137,80,78,71,13,10,26,10].every((byte, i) => header[i] === byte);
  const webp = new TextDecoder('ascii').decode(header.slice(0,4)) === 'RIFF' && new TextDecoder('ascii').decode(header.slice(8,12)) === 'WEBP';
  if (!(jpg || png || webp)) throw Error(`“${file.name}” bukan gambar JPG, PNG, atau WebP yang valid.`);
  let bitmap; try { bitmap = await createImageBitmap(file, { imageOrientation:'from-image' }); } catch { throw Error(`Gambar “${file.name}” tidak dapat dibaca di browser ini.`); }
  if (bitmap.width * bitmap.height > MAX_PIXELS) { bitmap.close(); throw Error('Resolusi gambar maksimal 20 megapiksel agar perangkat tetap stabil.'); }
  const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(bitmap,0,0); bitmap.close(); return canvas;
}
function canvasBlob(canvas, quality) { return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Gagal membuat gambar.')), 'image/jpeg', quality)); }
function outputName(file, suffix, extension) {
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g, '_').replace(/[. ]+$/g, '').slice(0, 120) || 'file';
  return `${base}_${suffix}.${extension}`;
}
async function makeResult(files) {
  const id = selectedTool.id;
  if (id === 'merge-pdf' || id === 'split-pdf') {
    const output = await PDFDocument.create();
    for (const file of files) { const source = await loadPdf(file); if (source.getPageCount() > 500) throw Error('Satu file PDF tidak boleh lebih dari 500 halaman.'); const indices = id === 'split-pdf' ? pageRange($('#pages').value, source.getPageCount()) : source.getPageIndices(); if (output.getPageCount() + indices.length > 500) throw Error('Jumlah halaman hasil tidak boleh lebih dari 500.'); const copied = await output.copyPages(source, indices); copied.forEach(page => output.addPage(page)); }
    return {blob:new Blob([await output.save()], {type:'application/pdf'}), name:outputName(files[0], id === 'merge-pdf' ? 'gabung-pdf' : 'pisah-pdf', 'pdf')};
  }
  if (id === 'compress-image') { const canvas = await imageCanvas(files[0]); const blob = await canvasBlob(canvas, Number($('#quality').value)); canvas.width = canvas.height = 0; return {blob, name:outputName(files[0], 'kompres-gambar', 'jpg')}; }
  if (id === 'image-pdf') { const output = await PDFDocument.create(); let pixels = 0; for (const file of files) { const canvas = await imageCanvas(file); pixels += canvas.width * canvas.height; if (pixels > 80000000) { canvas.width = canvas.height = 0; throw Error('Total resolusi gambar tidak boleh lebih dari 80 megapiksel.'); } const img = await output.embedJpg(await (await canvasBlob(canvas, 0.9)).arrayBuffer()); const max = 14400, scale = Math.min(1, max / Math.max(canvas.width,canvas.height)); const page = output.addPage([canvas.width * scale,canvas.height * scale]); page.drawImage(img,{x:0,y:0,width:page.getWidth(),height:page.getHeight()}); canvas.width = canvas.height = 0; } return {blob:new Blob([await output.save()],{type:'application/pdf'}),name:outputName(files[0], 'gambar-ke-pdf', 'pdf')}; }
  if (id === 'compress-pdf') {
    await loadPdf(files[0]); const source = await pdfjs.getDocument({data:await files[0].arrayBuffer(), isEvalSupported:false}).promise;
    try { if (source.numPages > 30) throw Error('Kompresi PDF dibatasi maksimal 30 halaman untuk menjaga stabilitas perangkat.'); const output = await PDFDocument.create();
      for (let n=1; n<=source.numPages; n++) { message.textContent = `Memproses halaman ${n} dari ${source.numPages}…`; const page = await source.getPage(n), view = page.getViewport({scale:1}); if (![view.width,view.height].every(value => Number.isFinite(value) && value > 0 && value <= 14400)) throw Error(`Ukuran halaman ${n} tidak didukung.`); const scale = Math.min(1.5, Math.sqrt(8000000/(view.width*view.height))); const viewport = page.getViewport({scale}); const canvas = document.createElement('canvas'); try { canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height); const ctx = canvas.getContext('2d'); if (!ctx) throw Error('Memori perangkat tidak cukup untuk memproses halaman ini.'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); await page.render({canvasContext:ctx, viewport}).promise; const image = await output.embedJpg(await (await canvasBlob(canvas, Number($('#quality').value))).arrayBuffer()); const outPage = output.addPage([view.width,view.height]); outPage.drawImage(image,{x:0,y:0,width:view.width,height:view.height}); } finally { canvas.width = canvas.height = 0; page.cleanup(); } }
      return {blob:new Blob([await output.save()],{type:'application/pdf'}),name:outputName(files[0], 'kompres-pdf', 'pdf')};
    } finally { await source.destroy(); }
  }
}
$('#tool-form').addEventListener('submit', async event => { event.preventDefault(); if (busy) return; clearResult(); try { const files = [...selectedFiles]; validateFiles(files); busy = true; processButton.disabled = true; fileInput.disabled = true; options.querySelectorAll('input, select').forEach(control => control.disabled = true); fileList.querySelectorAll('button').forEach(button => button.disabled = true); processButton.textContent = 'Sedang memproses…'; message.textContent = 'Sedang menyiapkan file. Tunggu hingga selesai.'; const result = await makeResult(files); resultUrl = URL.createObjectURL(result.blob); download.href = resultUrl; download.download = result.name; download.textContent = `Unduh ${result.name}`; download.hidden = false; const original = files.reduce((sum,file)=>sum+file.size,0); message.textContent = `Selesai · ${prettySize(original)} menjadi ${prettySize(result.blob.size)}.${result.blob.size >= original && selectedTool.id.startsWith('compress') ? ' Hasil tidak lebih kecil. Kamu bisa tetap menggunakan file asli.' : ''}`; } catch(error) { message.textContent = error.message || 'File tidak dapat diproses. Coba file lain.'; } finally { busy = false; fileInput.disabled = false; options.querySelectorAll('input, select').forEach(control => control.disabled = false); showFiles(); processButton.disabled = false; processButton.textContent = 'Proses file'; } });
function updateClock() { $('#clock').textContent = new Intl.DateTimeFormat('id-ID', { hour:'2-digit', minute:'2-digit' }).format(new Date()); }
render(); updateClock(); setInterval(updateClock, 60000);
