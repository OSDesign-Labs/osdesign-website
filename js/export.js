// "Receber a minha proposta": mini-formulário em vidro → PDF (jsPDF + captura da pré-visualização) → WhatsApp.
// E-mail: precisa de um serviço de envio (função serverless com Resend ou EmailJS). Liga-se em OS_CONFIG.emailEndpoint
// (fica para o branch feat/contact-email).
import { $ } from './util.js';

export const OS_CONFIG = { whatsapp: '258840772648', emailEndpoint: null /* ex.: 'https://os.design/api/proposta' */ };
let current = null, lastFocus = null;

export function openProposal(data) {
  current = data; lastFocus = document.activeElement;
  $('#mForm').hidden = false; $('#mResult').hidden = true; $('#modal').hidden = false;
  window.__lenis?.stop();
  setTimeout(() => $('#mNome').focus(), 30);
}
function close() { $('#modal').hidden = true; window.__lenis?.start(); lastFocus?.focus?.(); }

function check() {
  const v = id => $(id).value.trim();
  const rules = [['#mfN', v('#mNome').length > 1, 'Escreve o teu nome.'], ['#mfE', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('#mEmail')), 'Escreve um e-mail válido.'],
    ['#mfW', v('#mWa').replace(/\D/g, '').length >= 9, 'Escreve um número de WhatsApp com 9 dígitos.']];
  let ok = true;
  rules.forEach(([id, good, msg]) => { $(id + ' .err').textContent = good ? '' : msg; ok = ok && good; });
  if (!$('#mOk').checked) { ok = false; $('#mOk').focus(); $('#mOk').closest('label').style.color = '#FF8A8A'; } else $('#mOk').closest('label').style.color = '';
  return ok && { nome: v('#mNome'), email: v('#mEmail'), wa: v('#mWa') };
}

// jsPDF com as fontes base só escreve Latin-1 (+ alguns sinais do Windows-1252): emojis e outros símbolos saem como lixo.
const pdfSafe = v => String(v ?? '').normalize('NFC').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  .replace(/[^\x20-\x7E\xA0-\xFF–—•…€\n]/g, '').replace(/[ \t]{2,}/g, ' ').trim();

// fotografa uma cópia da página do cliente fora do ecrã, sem escala nem animações
async function shoot(d, dev) {
  if (!window.html2canvas || !d.snapshot) return null;
  const el = d.snapshot(dev), w = dev === 'mob' ? 390 : 1200;
  const holder = document.createElement('div'); Object.assign(holder.style, { position: 'fixed', left: '-99999px', top: '0', width: w + 'px' });
  Object.assign(el.style, { position: 'relative', transform: 'none' });
  holder.append(el); document.body.append(holder);
  try {
    await Promise.all([...el.querySelectorAll('img')].map(i => i.decode?.().catch(() => {})));
    const h = Math.min(el.scrollHeight, dev === 'mob' ? 3600 : 2600);
    const c = await html2canvas(el, { width: w, height: h, windowWidth: w, scale: dev === 'mob' ? 2 : 1, useCORS: true, backgroundColor: null, logging: false });
    return { url: c.toDataURL('image/jpeg', .85), w: c.width, h: c.height, canvas: c };
  } catch { return null; } finally { holder.remove(); }
}
// primeiro ecrã (1200 × 760) recortado da página inteira
function crop(shot, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = Math.min(h, shot.h); c.getContext('2d').drawImage(shot.canvas, 0, 0); return c.toDataURL('image/jpeg', .86); }

async function buildPdf(d, who) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16, BOTTOM = 282; let y = 0;
  const head = sub => { doc.setFillColor(3, 17, 48); doc.rect(0, 0, W, 34, 'F');
    doc.setTextColor(243, 247, 254); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('OS Design', M, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(sub, M, 24);
    doc.setTextColor(70, 198, 229); doc.text('+258 84 077 2648 · @os.design.mz', W - M, 24, { align: 'right' }); y = 46; };
  const room = h => { if (y + h > BOTTOM) { doc.addPage(); head('Proposta inicial (continuação)'); } };
  const row = (k, v) => { const lines = doc.splitTextToSize(pdfSafe(v) || '-', W - M * 2 - 46); room(lines.length * 5.2 + 2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(94, 99, 111); doc.text(k.toUpperCase(), M, y);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(2, 8, 23); doc.text(lines, M + 46, y); y += Math.max(6.5, lines.length * 5 + 1.8); };
  const rule = () => { y += 2; doc.setDrawColor(207, 224, 255); doc.line(M, y, W - M, y); y += 8; };

  head('Proposta inicial · ' + new Date().toLocaleDateString('pt-PT'));
  row('Cliente', who.nome); row('E-mail', who.email); row('WhatsApp', who.wa); rule();
  const t = d.texts || {};
  row('Negócio', t.brand); row('Domínio sugerido', d.domain); row('Serviço', d.template.label);
  row('Título', t.headline); row('Frase de apoio', t.sub); row('Botão principal', t.cta); rule();
  row('Cores', `${d.palette.name} · destaque ${d.accent}`); row('Tipografia', d.fontLabel || d.template.fonts.display);
  row('Navbar', d.navLabel); row('Hero', d.heroLabel);
  row('Funcionalidades', d.feats?.length ? d.feats.join(' · ') : 'Só a página principal');
  row('Elementos', [d.state.cards ? 'cartões' : 'sem cartões', d.state.decor ? 'elementos decorativos' : 'sem decoração', d.state.anim ? 'com animações' : 'sem animações'].join(' · '));
  row('Imagens', [d.state.logo ? 'logótipo próprio' : 'sem logótipo (texto)', d.state.img ? 'imagem própria' : 'imagem do modelo'].join(' · '));
  row('Comentários', d.notes || 'Sem comentários.');

  if (d.link) { room(8); y += 1; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(24, 93, 241); doc.textWithLink('Abrir este design no editor da OS Design  >', M + 46, y, { url: d.link }); y += 7; }
  const [desk, mob] = [await shoot(d, 'desk'), await shoot(d, 'mob')];
  if (desk) { // cabe no que sobra da página 1 (até 2/3 do tamanho); senão vai inteira para a seguinte
    const ratio = Math.min(760, desk.h) / 1200, avail = BOTTOM - y - 10; let iw = W - M * 2, ih = iw * ratio;
    if (ih > avail && avail >= ih * .6) { ih = avail; iw = ih / ratio; }
    room(ih + 6); y += 2; doc.addImage(crop(desk, 1200, 760), 'JPEG', (W - iw) / 2, y, iw, ih); y += ih + 6; }

  // página 2: a página inteira, no computador e no telemóvel, lado a lado
  if (desk || mob) {
    doc.addPage(); head('A página completa · computador e telemóvel');
    const top = y, maxH = BOTTOM - top - 4, gap = 8, colD = 112, colM = W - M * 2 - colD - gap;
    const place = (s, x, colW) => { if (!s) return; const k = Math.min(colW / s.w, maxH / s.h); doc.addImage(s.url, 'JPEG', x + (colW - s.w * k) / 2, top, s.w * k, s.h * k);
      doc.setDrawColor(207, 224, 255); doc.rect(x + (colW - s.w * k) / 2, top, s.w * k, s.h * k); };
    place(desk, M, colD); place(mob, M + colD + gap, colM);
  }
  doc.setPage(doc.getNumberOfPages()); doc.setFontSize(9); doc.setTextColor(94, 99, 111);
  doc.text(doc.splitTextToSize('Este documento resume as escolhas feitas no editor do site da OS Design. É uma pré-visualização, não o site final. Os valores e o calendário seguem depois da primeira conversa.', W - M * 2), M, 288);
  return doc.output('blob');
}

function waText(d, who) {
  const t = d.texts || {};
  return `Olá OS Design! Sou ${who.nome} (${who.email}, ${who.wa}).\nFiz a minha proposta no editor para *${t.brand || d.template.brand}* (${d.domain}):\n• Serviço: ${d.template.label}\n• Cores: ${d.palette.name} (${d.accent}) · Letra: ${d.fontLabel}\n• Navbar: ${d.navLabel} · Hero: ${d.heroLabel}\n• Funcionalidades: ${d.feats?.length ? d.feats.join(', ') : 'só a página principal'}`
    + (d.notes ? `\n• Comentários: ${d.notes}` : '') + (d.link ? `\nVer o design: ${d.link}` : '') + '\nO PDF segue em anexo.';
}

// Download normal do navegador. O link #mPdfLink fica visível no resultado, para o caso de o
// navegador bloquear o download automático (acontece no Safari do iOS depois de passos assíncronos).
let pdfUrl = null;
function savePdf(blob, filename) {
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = URL.createObjectURL(blob);
  const link = $('#mPdfLink'); link.href = pdfUrl; link.download = filename; link.hidden = false;
  const a = document.createElement('a'); a.href = pdfUrl; a.download = filename; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
}

async function go() {
  const who = check(); if (!who || !current) return;
  $('#mPdfLink').hidden = true;
  const btn = $('#mGo'); btn.disabled = true; btn.firstChild.textContent = 'A gerar… ';
  const status = [];
  try {
    const blob = await buildPdf(current, who);
    savePdf(blob, `proposta-os-design-${(current.domain || current.template.id).replace(/\.co\.mz$/, '').replace(/[^a-z0-9-]/gi, '') || 'site'}.pdf`);
    status.push(['ok', 'PDF descarregado. Se não aparecer, usa o botão "Descarregar PDF".']);
    if (OS_CONFIG.emailEndpoint) {
      try { const fd = new FormData(); fd.append('pdf', blob, 'proposta.pdf'); fd.append('to', who.email); fd.append('resumo', waText(current, who));
        const r = await fetch(OS_CONFIG.emailEndpoint, { method: 'POST', body: fd }); status.push([r.ok ? 'ok' : 'warn', r.ok ? `Enviámos a proposta para ${who.email} e para a OS Design.` : 'O envio por e-mail falhou. Usa o WhatsApp.']); }
      catch { status.push(['warn', 'O envio por e-mail falhou. Usa o WhatsApp.']); }
    }
  } catch { status.push(['warn', 'Não foi possível gerar o PDF. Envia o resumo pelo WhatsApp.']); }
  $('#mStatus').innerHTML = status.map(([c, t]) => `<div class="ok ${c === 'warn' ? 'warn' : ''}"></div>`).join('');
  [...$('#mStatus').children].forEach((el, i) => { el.textContent = status[i][1]; });
  $('#mWaLink').href = `https://wa.me/${OS_CONFIG.whatsapp}?text=${encodeURIComponent(waText(current, who))}`;
  $('#mForm').hidden = true; $('#mResult').hidden = false; $('#mWaLink').focus();
  btn.disabled = false; btn.firstChild.textContent = 'Gerar PDF ';
}

export function initExport() {
  $('#mGo').addEventListener('click', go);
  $('#mCancel').addEventListener('click', close); $('#mClose').addEventListener('click', close);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) close(); });
}
