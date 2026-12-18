import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const tools = [
  { id:'compress-pdf', name:'Compress PDF', desc:'Kecilkan PDF hasil scan dan gambar.', category:'pdf', icon:'PDF', color:'coral', glyph:'⇣', tag:'PDF' },
  { id:'merge-pdf', name:'Merge PDF', desc:'Satukan beberapa PDF jadi satu.', category:'pdf', icon:'PDF', color:'peach', glyph:'+', tag:'PDF' },
  { id:'split-pdf', name:'Split PDF', desc:'Ambil halaman yang kamu butuhkan.', category:'pdf', icon:'PDF', color:'rose', glyph:'✂', tag:'PDF' },
  { id:'compress-image', name:'Compress Image', desc:'Kecilkan gambar dengan mudah.', category:'image', icon:'IMG', color:'purple', glyph:'↙', tag:'GAMBAR' },
  { id:'image-pdf', name:'Image to PDF', desc:'Ubah koleksi gambar menjadi PDF.', category:'image', icon:'IMG', color:'blue', glyph:'▧', tag:'GAMBAR' },
  { id:'word-pdf', name:'Word to PDF', desc:'Dokumen Word siap dibagikan.', category:'document', icon:'W', color:'indigo', glyph:'→', tag:'DOKUMEN', pending:true },
  { id:'excel-pdf', name:'Excel to PDF', desc:'Rapikan spreadsheet ke format PDF.', category:'document', icon:'X', color:'green', glyph:'→', tag:'DOKUMEN', pending:true },
  { id:'ppt-pdf', name:'PowerPoint to PDF', desc:'Presentasi lebih mudah dibagikan.', category:'document', icon:'P', color:'orange', glyph:'→', tag:'DOKUMEN', pending:true }
];
const $ = selector => document.querySelector(selector);
const grid = $('#tool-grid'), search = $('#search'), dialog = $('#tool-dialog');
const fileInput = $('#file-input'), fileList = $('#file-list'), options = $('#tool-options'), message = $('#tool-message'), processButton = $('#process-button'), download = $('#download-link');
const MAX_FILE = 40 * 1024 * 1024, MAX_TOTAL = 80 * 1024 * 1024, MAX_FILES = 20, MAX_PIXELS = 20000000;
let currentFilter = 'all', selectedTool = null, resultUrl = null, busy = false;
function render() {
  const query = search.value.trim().toLowerCase();
  const visible = tools.filter(tool => (currentFilter === 'all' || tool.category === currentFilter) && `${tool.name} ${tool.desc} ${tool.tag}`.toLowerCase().includes(query));
  grid.innerHTML = visible.map(tool => `<button class="tool-card" data-id="${tool.id}"><span class="tool-icon ${tool.color}"><span class="file-shape"><b>${tool.icon}</b></span><span class="tool-glyph">${tool.glyph}</span></span><span class="tool-name">${tool.name}</span><span class="tool-desc">${tool.desc}</span><span class="tool-tag">${tool.tag} <span>${tool.pending ? 'SEGERA HADIR' : 'SIAP DIGUNAKAN'}</span></span></button>`).join('');
  $('#empty').hidden = visible.length > 0;
}
document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => { currentFilter = button.dataset.filter; document.querySelectorAll('.filter').forEach(item => { item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', String(item === button)); }); render(); }));
search.addEventListener('input', render);
function clearResult() { if (resultUrl) URL.revokeObjectURL(resultUrl); resultUrl = null; download.hidden = true; download.removeAttribute('href'); message.textContent = ''; }
function openTool(tool) {
  selectedTool = tool; fileInput.value = ''; fileList.replaceChildren(); options.replaceChildren(); clearResult();
  $('#dialog-title').textContent = tool.name;
  const isImage = tool.category === 'image';
  const multiple = ['merge-pdf','image-pdf'].includes(tool.id);
  fileInput.accept = isImage ? 'image/jpeg,image/png,image/webp' : '.pdf,application/pdf'; fileInput.multiple = multiple;
  $('#file-hint').textContent = `${isImage ? 'JPG, PNG, atau WebP' : 'PDF'} · Maks. 40 MB per file${multiple ? ' · Maks. 20 file / 80 MB total' : ''}`;
  $('#dialog-description').textContent = tool.desc;
  $('#privacy-note').textContent = 'File diproses di perangkatmu dan tidak diunggah ke server.';
  $('#tool-form').hidden = !!tool.pending;
  if (tool.pending) $('#dialog-description').textContent = 'Konversi dokumen Office masih disiapkan. Fitur ini memerlukan mesin konversi terpisah agar hasilnya tetap rapi.';
  if (tool.id === 'split-pdf') options.innerHTML = '<label class="option-label" for="pages">Halaman yang ingin diambil</label><input class="option-input" id="pages" placeholder="Contoh: 1-3, 5, 8" autocomplete="off"><small>Nomor halaman dimulai dari 1.</small>';
  if (tool.id === 'compress-image') options.innerHTML = '<label class="option-label" for="quality">Kualitas gambar</label><select class="option-input" id="quality"><option value="0.8">Seimbang (80%)</option><option value="0.6">Lebih kecil (60%)</option><option value="0.92">Kualitas tinggi (92%)</option></select><small>Hasil disimpan sebagai JPEG. Transparansi menjadi putih.</small>';
  if (tool.id === 'compress-pdf') options.innerHTML = '<label class="option-label" for="quality">Kualitas hasil</label><select class="option-input" id="quality"><option value="0.7">Seimbang</option><option value="0.5">Lebih kecil</option><option value="0.85">Kualitas lebih tinggi</option></select><small>Halaman diubah menjadi gambar: teks tidak lagi dapat dipilih atau dicari, dan tautan serta formulir tidak dipertahankan. Cocok untuk PDF hasil scan.</small>';
  if (tool.id === 'image-pdf') options.innerHTML = '<small>Gambar akan disusun sesuai urutan file yang dipilih, satu gambar per halaman.</small>';
  if (tool.id === 'merge-pdf') options.innerHTML = '<small>PDF digabung sesuai urutan file yang dipilih. Formulir, tanda tangan, dan tautan mungkin tidak dipertahankan.</small>';
  processButton.disabled = false; processButton.textContent = 'Proses file'; dialog.showModal();
}
grid.addEventListener('click', event => { const card = event.target.closest('.tool-card'); if (card) openTool(tools.find(tool => tool.id === card.dataset.id)); });
$('.dialog-close').addEventListener('click', () => { if (!busy) dialog.close(); });
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
dialog.addEventListener('click', event => { if (event.target === dialog && !busy) dialog.close(); });
dialog.addEventListener('close', clearResult);
document.addEventListener('keydown', event => { if (event.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !dialog.open) { event.preventDefault(); search.focus(); } });
function prettySize(size) { return `${(size / 1048576).toFixed(2)} MB`; }
fileInput.addEventListener('change', () => { clearResult(); fileList.replaceChildren(); for (const file of fileInput.files) { const row = document.createElement('div'); row.textContent = `${file.name} · ${prettySize(file.size)}`; fileList.append(row); } });
function validateFiles(files) {
  if (!files.length) throw Error('Pilih file terlebih dahulu.');
  if (selectedTool.id === 'merge-pdf' && files.length < 2) throw Error('Pilih minimal dua file PDF untuk digabungkan.');
  if (files.length > MAX_FILES) throw Error('Maksimal 20 file dalam satu proses.');
  if (files.some(file => !file.size || file.size > MAX_FILE)) throw Error('Setiap file harus berisi data dan berukuran maksimal 40 MB.');
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL) throw Error('Ukuran total file maksimal 80 MB.');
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
  let bitmap; try { bitmap = await createImageBitmap(file, { imageOrientation:'from-image' }); } catch { throw Error(`Gambar “${file.name}” tidak dapat dibaca di browser ini.`); }
  if (bitmap.width * bitmap.height > MAX_PIXELS) { bitmap.close(); throw Error('Resolusi gambar maksimal 20 megapiksel agar perangkat tetap stabil.'); }
  const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(bitmap,0,0); bitmap.close(); return canvas;
}
function canvasBlob(canvas, quality) { return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Gagal membuat gambar.')), 'image/jpeg', quality)); }
async function makeResult(files) {
  const id = selectedTool.id;
  if (id === 'merge-pdf' || id === 'split-pdf') {
    const output = await PDFDocument.create();
    for (const file of files) { const source = await loadPdf(file); if (source.getPageCount() > 500) throw Error('Maksimal 500 halaman per PDF.'); const indices = id === 'split-pdf' ? pageRange($('#pages').value, source.getPageCount()) : source.getPageIndices(); const copied = await output.copyPages(source, indices); copied.forEach(page => output.addPage(page)); }
    return {blob:new Blob([await output.save()], {type:'application/pdf'}), name:id === 'merge-pdf' ? 'nimora-merged.pdf' : 'nimora-pages.pdf'};
  }
  if (id === 'compress-image') { const canvas = await imageCanvas(files[0]); const blob = await canvasBlob(canvas, Number($('#quality').value)); canvas.width = canvas.height = 0; return {blob, name:'nimora-compressed.jpg'}; }
  if (id === 'image-pdf') { const output = await PDFDocument.create(); for (const file of files) { const canvas = await imageCanvas(file), img = await output.embedJpg(await (await canvasBlob(canvas, 0.9)).arrayBuffer()); const max = 14400, scale = Math.min(1, max / Math.max(canvas.width,canvas.height)); const page = output.addPage([canvas.width * scale,canvas.height * scale]); page.drawImage(img,{x:0,y:0,width:page.getWidth(),height:page.getHeight()}); canvas.width = canvas.height = 0; } return {blob:new Blob([await output.save()],{type:'application/pdf'}),name:'nimora-images.pdf'}; }
  if (id === 'compress-pdf') {
    await loadPdf(files[0]); const source = await pdfjs.getDocument({data:await files[0].arrayBuffer()}).promise;
    try { if (source.numPages > 30) throw Error('Kompresi PDF dibatasi maksimal 30 halaman untuk menjaga stabilitas perangkat.'); const output = await PDFDocument.create();
      for (let n=1; n<=source.numPages; n++) { message.textContent = `Memproses halaman ${n} dari ${source.numPages}…`; const page = await source.getPage(n), view = page.getViewport({scale:1}); const scale = Math.min(1.5, Math.sqrt(8000000/(view.width*view.height))); const viewport = page.getViewport({scale}); const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height); const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); await page.render({canvasContext:ctx, viewport}).promise; const image = await output.embedJpg(await (await canvasBlob(canvas, Number($('#quality').value))).arrayBuffer()); const outPage = output.addPage([view.width,view.height]); outPage.drawImage(image,{x:0,y:0,width:view.width,height:view.height}); canvas.width = canvas.height = 0; page.cleanup(); }
      return {blob:new Blob([await output.save()],{type:'application/pdf'}),name:'nimora-compressed.pdf'};
    } finally { await source.destroy(); }
  }
}
$('#tool-form').addEventListener('submit', async event => { event.preventDefault(); if (busy) return; clearResult(); try { const files = [...fileInput.files]; validateFiles(files); busy = true; processButton.disabled = true; fileInput.disabled = true; processButton.textContent = 'Sedang memproses…'; message.textContent = 'Sedang menyiapkan file…'; const result = await makeResult(files); resultUrl = URL.createObjectURL(result.blob); download.href = resultUrl; download.download = result.name; download.hidden = false; const original = files.reduce((sum,file)=>sum+file.size,0); message.textContent = `Selesai · ${prettySize(original)} menjadi ${prettySize(result.blob.size)}.${result.blob.size >= original && selectedTool.id.startsWith('compress') ? ' Hasil tidak lebih kecil; gunakan file asli jika diperlukan.' : ''}`; } catch(error) { message.textContent = error.message || 'File tidak dapat diproses. Coba file lain.'; } finally { busy = false; fileInput.disabled = false; processButton.disabled = false; processButton.textContent = 'Proses file'; } });
function updateClock() { $('#clock').textContent = new Intl.DateTimeFormat('id-ID', { hour:'2-digit', minute:'2-digit' }).format(new Date()); }
render(); updateClock(); setInterval(updateClock, 60000);
