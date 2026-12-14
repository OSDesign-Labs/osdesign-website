// Editor v2: modelos por serviço, editáveis ao vivo.
// Textos e logótipo do cliente, tipografia, cores com verificação de contraste, navbar, hero, secções e funcionalidades,
// pré-visualização em computador e telemóvel (com scroll), desfazer/refazer, gravação no navegador e link partilhável.
import { $, $$, reduce } from './util.js';
import { openProposal } from './export.js';

export const NAVS = [['classic', 'Clássica'], ['centered', 'Centrada'], ['glass', 'Vidro flutuante'], ['minimal', 'Minimal']];
export const HEROS = [['full', 'Imagem total'], ['split', 'Dividido'], ['angle', 'Produto em ângulo'], ['type', 'Só tipografia']];
// só famílias que o site já carrega (sem pedidos novos ao Google Fonts)
export const FONTS = [['tpl', 'Original'], ['syne', 'Moderna', 'Syne', 800], ['fraunces', 'Clássica', 'Fraunces', 700],
  ['dmserif', 'Elegante', 'DM Serif Display', 400], ['montserrat', 'Forte', 'Montserrat', 900], ['coiny', 'Divertida', 'Coiny', 400]];
export const FEATS = [['wa', 'Botão de WhatsApp'], ['book', 'Reservas e marcações'], ['shop', 'Loja com M-Pesa'], ['gallery', 'Galeria'],
  ['blog', 'Blog / notícias'], ['form', 'Formulário de contacto'], ['en', 'Português + Inglês']];
const TXT = { brand: 32, headline: 70, sub: 160, cta: 24 };
const DEV = { desk: [1200, 760], mob: [390, 844] };
const KEY = 'osd-editor-v2';
const WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.5 3.9c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z"/></svg>';

// ---------- cor ----------
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = hex => { const c = rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const onColor = hex => contrast(hex, '#ffffff') >= contrast(hex, '#14141a') ? '#ffffff' : '#14141a';
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
const mix = (hex, w) => `rgb(${rgb(hex).map(v => Math.round(v * w + 255 * (1 - w))).join(',')})`;
const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

// ---------- texto ----------
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, max) => String(s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').slice(0, max);
export const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 28);
const isImg = v => typeof v === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(v) && v.length < 2.5e6;

// ---------- link partilhável (sem imagens) ----------
const b64e = str => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = str => new TextDecoder().decode(Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

export async function initEditor({ onNext, onShared } = {}) {
  // O painel é só controlos: impede o envio (antes era onsubmit inline, bloqueado pela CSP).
  $('#edPanel').addEventListener('submit', e => e.preventDefault());
  const ids = await fetch('templates/index.json').then(r => r.json());
  const T = {}; await Promise.all(ids.map(id => fetch(`templates/${id}.json`).then(r => r.json()).then(j => { T[id] = j; })));

  const pv = $('#pv'), frame = $('#pvFrame'), scroller = $('#pvScroll'), sizer = $('#pvSizer'), waBub = $('#pvWa'), hint = $('#pvHint');
  const status = $('#edStatus');
  const UI = { dev: matchMedia('(max-width: 700px)').matches ? 'mob' : 'desk' };
  const base = id => { const t = T[id]; return { tpl: id, pal: 0, accent: null, nav: t.nav, hero: t.hero, font: 'tpl', cards: true, decor: true,
    anim: !reduce, feats: ['wa'], txt: { brand: '', headline: '', sub: '', cta: '' }, img: null, logo: null }; };
  const S = base(ids[0]);

  // ---------- estado ⇄ objeto curto (link e gravação local) ----------
  function pack(s, withImages) {
    const o = { v: 2, t: s.tpl, p: s.pal, n: s.nav, h: s.hero, f: s.font, c: +s.cards, d: +s.decor, m: +s.anim, x: s.feats };
    if (s.accent) o.a = s.accent;
    for (const k in TXT) if (s.txt[k]) o[k] = s.txt[k];
    if (withImages) { if (s.img) o.i = s.img; if (s.logo) o.l = s.logo; }
    return o;
  }
  // tudo o que vem de fora (link, localStorage) é validado campo a campo
  function unpack(o) {
    if (!o || typeof o !== 'object' || !T[o.t]) return null;
    const t = T[o.t], s = base(o.t), oneOf = (list, v) => list.some(([k]) => k === v);
    if (Number.isInteger(o.p) && o.p >= 0 && o.p < t.palettes.length) s.pal = o.p;
    if (isHex(o.a)) s.accent = o.a.toLowerCase();
    if (oneOf(NAVS, o.n)) s.nav = o.n;
    if (oneOf(HEROS, o.h)) s.hero = o.h;
    if (oneOf(FONTS, o.f)) s.font = o.f;
    ['c', 'd', 'm'].forEach((k, i) => { if (o[k] === 0 || o[k] === 1) s[['cards', 'decor', 'anim'][i]] = !!o[k]; });
    if (reduce) s.anim = false;
    if (Array.isArray(o.x)) s.feats = FEATS.map(f => f[0]).filter(k => o.x.includes(k));
    for (const k in TXT) if (typeof o[k] === 'string') s.txt[k] = clean(o[k], TXT[k]);
    if (isImg(o.i)) s.img = o.i;
    if (isImg(o.l)) s.logo = o.l;
    return s;
  }
  const shareUrl = () => `${location.origin}${location.pathname}?e=${b64e(JSON.stringify(pack(S, false)))}#editor`;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pack(S, true))); } catch { try { localStorage.setItem(KEY, JSON.stringify(pack(S, false))); } catch {} } };

  // ---------- leitura derivada ----------
  function look(s) {
    const t = T[s.tpl], p = t.palettes[s.pal], accent = s.accent || p.accent;
    const f = FONTS.find(x => x[0] === s.font);
    const [family, weight] = s.font === 'tpl' || !f ? [t.fonts.display, t.fonts.weight] : [f[2], f[3]];
    const tx = k => s.txt[k] || t[k];
    const domain = s.txt.brand && slug(s.txt.brand) ? `${slug(s.txt.brand)}.co.mz` : t.domain;
    return { t, p, accent, family, weight, tx, domain };
  }

  // ---------- pintura (ao vivo e para o PDF) ----------
  function paint(el, s, dev, { live = false, still = false, waInside = false } = {}) {
    const { t, p, accent, family, weight, tx, domain } = look(s);
    const abs = u => new URL(u, location.href).href;
    const img = s.img ? `url("${s.img}")` : t.image ? `url("${abs(t.image)}")` : t.art || `linear-gradient(135deg, ${mix(accent, .45)}, ${accent})`;
    el.className = `pv ${dev} h-${s.hero}${s.anim && !still ? ' anim' : ''}${live ? ' live' : ''}`;
    Object.assign(el.style, { background: p.bg, color: p.fg });
    const v = { '--pbg': p.bg, '--pfg': p.fg, '--pa': accent, '--pao': onColor(accent), '--psf': p.surface, '--pd': `"${family}", Georgia, serif`, '--pdw': weight,
      '--pr': t.radius, '--pimg': img, '--pglass': rgba(p.bg, .55), '--pline': rgba(p.fg, .16), '--pov1': rgba(p.bg, .9), '--pov2': rgba(p.bg, .42),
      '--pb1': mix(accent, .3), '--pb2': mix(accent, .7) };
    for (const k in v) el.style.setProperty(k, v[k]);
    const navCls = { classic: '', centered: 'centered', glass: 'floating', minimal: 'minimal' }[s.nav];
    const has = k => s.feats.includes(k);
    const brand = s.logo ? `<span class="lg logo"><img src="${escH(s.logo)}" alt="${escH(tx('brand'))}"></span>` : `<span class="lg" data-k="brand">${escH(tx('brand'))}</span>`;
    const lang = has('en') ? '<span class="lang">PT · <b>EN</b></span>' : '';
    const useProduct = s.hero === 'angle' && t.product && !s.img;
    const imgEl = `<div class="img${useProduct ? ' prod' : ''}"${useProduct ? ` style="background-image:url('${abs(t.product)}')"` : ''}></div>`;
    const hd = `<div class="hd"><h1 data-k="headline">${escH(tx('headline'))}</h1><p data-k="sub">${escH(tx('sub'))}</p><span class="cta" data-k="cta">${escH(tx('cta'))}</span></div>`;
    const cards = s.cards ? `<div class="cards">${t.cards.map(([a, b]) => `<div><b>${escH(a)}</b><span>${escH(b)}</span></div>`).join('')}</div>` : '';
    const wa = waInside && has('wa') ? `<span class="wa-in">${WA_SVG}</span>` : '';
    let top;
    if (dev === 'desk') {
      const [l1, l2] = [t.links.slice(0, 2), t.links.slice(2)];
      const dec = s.decor ? `<i class="dec" style="width:340px;height:340px;right:-90px;top:-110px;background:var(--pa);opacity:.22"></i><i class="dec" style="width:140px;height:140px;left:520px;top:560px;border:14px solid var(--pa);opacity:.35"></i>` : '';
      top = `<div class="n ${navCls}"><span class="l1 lk">${l1.map(x => `<span>${escH(x)}</span>`).join('')}</span>${brand}<span class="l2 lk">${l2.map(x => `<span>${escH(x)}</span>`).join('')}</span>${lang}<span class="b" data-k="cta">${escH(tx('cta'))}</span><span class="menu"></span></div>
        ${dec}${s.hero === 'angle' ? '<div class="block"></div>' : ''}${imgEl}${hd}${cards}${wa}`;
    } else {
      const dec = s.decor ? `<i class="dec" style="width:200px;height:200px;right:-70px;top:-60px;background:var(--pa);opacity:.22"></i><i class="dec" style="width:90px;height:90px;right:-34px;top:300px;border:10px solid var(--pa);opacity:.3"></i>` : '';
      const vis = s.hero === 'angle' ? `<div class="vis"><div class="block"></div>${imgEl}</div>` : s.hero === 'type' ? '' : imgEl;
      top = `${dec}<div class="n ${navCls}">${brand}${lang}<span class="menu"></span></div>${vis}${hd}${wa}`;
    }
    el.innerHTML = `<div class="top">${top}</div>${dev === 'mob' ? cards : ''}${sections(t, s, dev)}<div class="ft"><span>© ${new Date().getFullYear()} ${escH(tx('brand'))}</span><span>${escH(domain)}</span></div>`;
  }

  function sections(t, s, dev) {
    const has = k => s.feats.includes(k), out = [];
    const ph = (i, extra = '') => `<i class="ph" style="background-position:${[50, 20, 80, 35, 65][i % 5]}% ${[50, 30, 70, 60, 40][i % 5]}%${extra}"></i>`;
    if (has('shop')) out.push(`<section class="sec"><h2>Loja</h2><p class="lead">Paga com M-Pesa, e-Mola ou cartão. Entregamos em casa.</p><div class="grid3">${(t.shop || []).map(([n, pr], i) =>
      `<div class="tile">${ph(i)}<div class="tx"><b>${escH(n)}</b><span>${escH(pr)}</span><em class="btn sm">Pagar com M-Pesa</em></div></div>`).join('')}</div></section>`);
    if (has('book')) out.push(`<section class="sec"><h2>${escH(t.book || 'Faz a tua marcação')}</h2><p class="lead">Escolhe o dia e a hora. Confirmamos pelo WhatsApp.</p>
      <div class="bk"><span class="fi">Data<i>Sáb, 14 Dez</i></span><span class="fi">Hora<i>19:30</i></span><span class="fi">Nome<i>O teu nome</i></span><em class="btn">Confirmar</em></div></section>`);
    if (has('gallery')) out.push(`<section class="sec"><h2>Galeria</h2><div class="gal">${[0, 1, 2, 3].map(i => ph(i)).join('')}<i class="ph acc"></i></div></section>`);
    if (has('blog')) { const d = new Date(), m = i => new Date(d.getFullYear(), d.getMonth() - i, 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
      out.push(`<section class="sec"><h2>Notícias</h2><div class="grid3">${['Novidades da época', 'Bastidores da equipa', 'Perguntas frequentes'].map((n, i) =>
        `<div class="tile">${ph(i + 2)}<div class="tx"><span>${m(i)}</span><b>${n}</b></div></div>`).join('')}</div></section>`); }
    if (has('form')) out.push(`<section class="sec"><h2>Fala connosco</h2><p class="lead">Respondemos no mesmo dia.</p><div class="cf"><span class="fi">Nome<i></i></span><span class="fi">Telefone<i></i></span><span class="fi wide">Mensagem<i class="tall"></i></span><em class="btn">Enviar</em></div></section>`);
    return out.join('');
  }

  // atualização leve: só os textos (sem reiniciar animações enquanto escreves)
  function paintText() {
    const { tx, domain } = look(S);
    $$('[data-k]', pv).forEach(n => { n.textContent = tx(n.dataset.k); });
    const ft = $('.ft', pv); if (ft) { ft.firstElementChild.textContent = `© ${new Date().getFullYear()} ${tx('brand')}`; ft.lastElementChild.textContent = domain; }
    const lg = $('.lg.logo img', pv); if (lg) lg.alt = tx('brand');
    $('#edUrl').textContent = `${domain} — editor`;
    summaryLine();
  }

  // ---------- controlos ----------
  $('#edPills').innerHTML = ids.map(id => `<button type="button" class="pill-opt glass" data-t="${id}" aria-pressed="false">${escH(T[id].label)}</button>`).join('');
  const seg = (box, list, key, extra = () => '') => { box.innerHTML = list.map(([v, l, ...r]) => `<button type="button" data-v="${v}" aria-pressed="false"${extra(r)}>${l}</button>`).join('');
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; change(); }); };
  seg($('#edNav'), NAVS, 'nav'); seg($('#edHero'), HEROS, 'hero');
  seg($('#edFont'), FONTS, 'font', ([fam, w]) => fam ? ` style="font-family:'${fam}',Georgia,serif;font-weight:${w}"` : '');
  $('#edFeats').innerHTML = FEATS.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="false">${l}</button>`).join('');
  $('#edFeats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.f;
    S.feats = S.feats.includes(k) ? S.feats.filter(x => x !== k) : FEATS.map(f => f[0]).filter(x => x === k || S.feats.includes(x)); change(); });
  $('#edPills').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.t === S.tpl) return; load(b.dataset.t); });
  $('#edPal').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.pal = +b.dataset.i; S.accent = null; change(); });
  $('#edAccent').addEventListener('input', e => { if (!isHex(e.target.value)) return; S.accent = e.target.value.toLowerCase(); colors(); commitSoon(); });
  [['#edCards', 'cards'], ['#edDecor', 'decor'], ['#edAnim', 'anim']].forEach(([sel, k]) => $(sel).addEventListener('change', e => { S[k] = e.target.checked; change(); }));

  // textos: o campo mostra sempre o texto em uso; só guardamos o que difere do modelo
  for (const k in TXT) {
    const inp = $(`#edT-${k}`); inp.maxLength = TXT[k];
    inp.addEventListener('input', () => { const v = clean(inp.value, TXT[k]); S.txt[k] = v.trim() && v !== T[S.tpl][k] ? v : ''; paintText(); commitSoon(); });
    inp.addEventListener('blur', () => { if (!inp.value.trim()) inp.value = T[S.tpl][k]; });
  }
  // clicar num texto da pré-visualização leva ao campo certo
  pv.addEventListener('click', e => { const n = e.target.closest('[data-k]'); if (!n) return; const inp = $(`#edT-${n.dataset.k}`); inp.focus({ preventScroll: false }); inp.select(); });

  // imagens: validadas e reduzidas no navegador (nada é enviado)
  async function readImage(file, maxW, maxH, type) {
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml|heic|heif)$/.test(file.type)) throw new Error('Formato não suportado. Usa JPG, PNG, WebP ou SVG.');
    if (file.size > 15e6) throw new Error('Imagem demasiado grande (máx. 15 MB).');
    if (file.type === 'image/svg+xml') { if (file.size > 3e5) throw new Error('SVG demasiado grande (máx. 300 KB).');
      return await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); }); }
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('Não foi possível ler esta imagem.'); });
    const k = Math.min(1, maxW / bmp.width, maxH / bmp.height), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return c.toDataURL(type, .86);
  }
  const upload = (input, key, resetBtn, ...dims) => {
    input.addEventListener('change', async () => { const f = input.files?.[0]; if (!f) return;
      try { const url = await readImage(f, ...dims); if (!isImg(url)) throw new Error('Não foi possível ler esta imagem.'); S[key] = url; resetBtn.hidden = false; change(); say(key === 'logo' ? 'Logótipo aplicado.' : 'Imagem aplicada.'); }
      catch (err) { say(err.message, true); } input.value = ''; });
    resetBtn.addEventListener('click', () => { S[key] = null; resetBtn.hidden = true; change(); });
  };
  upload($('#edImg'), 'img', $('#edImgReset'), 1800, 1800, 'image/jpeg');
  upload($('#edLogo'), 'logo', $('#edLogoReset'), 640, 200, 'image/png');

  $$('#edDev button').forEach(b => b.addEventListener('click', () => { UI.dev = b.dataset.d; scroller.scrollTop = 0; render(); }));
  $('#edPropose').addEventListener('click', () => openProposal(summary()));
  $('#edNext').addEventListener('click', () => onNext?.());
  $('#edUndo').addEventListener('click', undo); $('#edRedo').addEventListener('click', redo);
  $('#edReset').addEventListener('click', () => { const keep = { brand: S.txt.brand, logo: S.logo }; Object.assign(S, base(S.tpl)); S.txt.brand = keep.brand; S.logo = keep.logo; change(); say('Modelo reposto. O teu nome e logótipo ficaram.'); });
  $('#edShare').addEventListener('click', async () => {
    const url = shareUrl();
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: `${look(S).tx('brand')}: o meu site`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); say('Link copiado. Quem o abrir vê este design (sem as tuas imagens).'); }
    catch { say('Copia este link: ' + url); }
  });
  $('#editor').addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.target.matches('input[type=text], textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (k === 'y') { e.preventDefault(); redo(); }
  });
  scroller.addEventListener('scroll', () => { hint.hidden = true; }, { passive: true });

  let sayT = 0;
  function say(msg, warn = false) { status.textContent = msg; status.classList.toggle('warn', warn); clearTimeout(sayT); sayT = setTimeout(() => { status.textContent = ''; }, 6000); }

  // ---------- histórico ----------
  const snap = () => ({ ...S, txt: { ...S.txt }, feats: [...S.feats] });
  const same = (a, b) => JSON.stringify(pack(a, false)) === JSON.stringify(pack(b, false)) && a.img === b.img && a.logo === b.logo;
  const past = [], future = []; let last = null, commitT = 0;
  function commit() { clearTimeout(commitT); const s = snap(); if (last && same(s, last)) return; if (last) { past.push(last); if (past.length > 80) past.shift(); future.length = 0; } last = s; save(); histBtns(); }
  const commitSoon = () => { clearTimeout(commitT); commitT = setTimeout(commit, 450); };
  function restore(s) { Object.assign(S, s, { txt: { ...s.txt }, feats: [...s.feats] }); render(); save(); histBtns(); }
  function undo() { commit(); if (!past.length) return; future.push(last); last = past.pop(); restore(last); say('Desfeito.'); }
  function redo() { if (!future.length) return; past.push(last); last = future.pop(); restore(last); say('Refeito.'); }
  function histBtns() { $('#edUndo').disabled = !past.length; $('#edRedo').disabled = !future.length; }

  // ---------- ciclo ----------
  function load(id) { const brand = S.txt.brand, logo = S.logo, img = S.img; Object.assign(S, base(id), { feats: S.feats, cards: S.cards, decor: S.decor, anim: S.anim });
    S.txt.brand = brand; S.logo = logo; S.img = img; change(); }
  function change() { render(); commit(); }

  // só as variáveis de cor: arrastar o seletor não reconstrói a página
  function colors() {
    const { p, accent } = look(S);
    for (const [k, v] of [['--pa', accent], ['--pao', onColor(accent)], ['--pb1', mix(accent, .3)], ['--pb2', mix(accent, .7)]]) pv.style.setProperty(k, v);
    if (!S.img && !T[S.tpl].image && !T[S.tpl].art) pv.style.setProperty('--pimg', `linear-gradient(135deg, ${mix(accent, .45)}, ${accent})`);
    $$('#edPal button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === S.pal && !S.accent)));
    const cta = contrast(accent, onColor(accent)), edge = contrast(accent, p.bg), c = $('#edContrast');
    const bad = cta < 4.5 ? `O texto do botão fica difícil de ler (${cta.toFixed(1)}:1).` : edge < 2 ? `O botão quase desaparece no fundo (${edge.toFixed(1)}:1). Experimenta um tom mais forte.` : '';
    c.textContent = bad || `Contraste do botão: ${cta.toFixed(1)}:1. Lê-se bem.`; c.classList.toggle('bad', !!bad);
    summaryLine();
  }

  let tplShown = null;
  function controls() {
    const t = T[S.tpl], { tx } = look(S);
    if (tplShown !== S.tpl) { tplShown = S.tpl; // só reconstrói a lista de paletas quando o modelo muda (o foco do teclado não se perde)
      $('#edPal').innerHTML = t.palettes.map((q, i) => `<button type="button" class="pal" data-i="${i}" aria-pressed="false"><span><i style="background:${q.bg}"></i><i style="background:${q.fg}"></i><i style="background:${q.accent}"></i></span>${escH(q.name)}</button>`).join(''); }
    $$('#edPills button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === S.tpl)));
    for (const [box, key] of [['#edNav', 'nav'], ['#edHero', 'hero'], ['#edFont', 'font']]) $$(`${box} button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === S[key])));
    $$('#edFeats button').forEach(b => b.setAttribute('aria-pressed', String(S.feats.includes(b.dataset.f))));
    $$('#edDev button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === UI.dev)));
    $('#edAccent').value = look(S).accent;
    $('#edCards').checked = S.cards; $('#edDecor').checked = S.decor; $('#edAnim').checked = S.anim;
    for (const k in TXT) { const inp = $(`#edT-${k}`); if (document.activeElement !== inp) inp.value = tx(k); }
    $('#edImgReset').hidden = !S.img; $('#edLogoReset').hidden = !S.logo;
  }

  function render() {
    controls();
    paint(pv, S, UI.dev, { live: true });
    frame.className = `pv-frame ${UI.dev}`;
    waBub.hidden = !S.feats.includes('wa');
    colors(); paintText(); fit();
  }

  function summaryLine() {
    const { t, tx } = look(S), n = S.feats.length;
    $('#edSummary').textContent = `${tx('brand')} · ${t.label} · ${t.palettes[S.pal].name}${S.accent ? ' + cor própria' : ''} · ${n} ${n === 1 ? 'funcionalidade' : 'funcionalidades'}`;
  }

  function summary() {
    commit();
    const L = look(S), lab = (list, v) => list.find(x => x[0] === v)[1];
    return { template: L.t, state: snap(), palette: L.p, accent: L.accent, navLabel: lab(NAVS, S.nav), heroLabel: lab(HEROS, S.hero),
      fontLabel: S.font === 'tpl' ? `${L.family} (do modelo)` : `${lab(FONTS, S.font)} · ${L.family}`,
      feats: FEATS.filter(f => S.feats.includes(f[0])).map(f => f[1]),
      texts: { brand: L.tx('brand'), headline: L.tx('headline'), sub: L.tx('sub'), cta: L.tx('cta') }, domain: L.domain,
      link: shareUrl(), notes: $('#edNotes').value.trim(),
      // cópia fora do ecrã, sem escala nem animações, para o PDF
      snapshot: dev => { const el = document.createElement('div'); paint(el, S, dev, { still: true, waInside: true }); return el; } };
  }

  // ---------- escala da pré-visualização ----------
  function fit() {
    const w = DEV[UI.dev][0], s = scroller.clientWidth / w || 0;
    pv.style.transform = `scale(${s})`; sizer.style.height = `${pv.offsetHeight * s}px`; frame.style.setProperty('--s', s);
    hint.hidden = scroller.scrollTop > 4 || pv.offsetHeight * s <= scroller.clientHeight + 8;
  }
  const ro = new ResizeObserver(fit); ro.observe(scroller); ro.observe(pv);

  // ---------- arranque: link partilhado > gravação local > primeiro modelo ----------
  let shared = false;
  const q = new URLSearchParams(location.search).get('e');
  let restored = null;
  if (q && q.length < 4000) { try { restored = unpack(JSON.parse(b64d(q))); shared = !!restored; } catch {} }
  if (q) { const u = new URL(location.href); u.searchParams.delete('e'); history.replaceState(null, '', u); }
  if (!restored) { try { restored = unpack(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch {} }
  Object.assign(S, restored || base(ids[0]));
  render(); commit();
  if (shared) { say('Abriste um design partilhado. Podes continuar a editar.'); onShared?.(); }
  else if (restored) say('Continuámos de onde ficaste.');
}
