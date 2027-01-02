/* ICQGram Live tipo Telegram v2 (Carlos pt1533u, 02-01-2027): borrador por chat, búsqueda dentro del chat,
   botón «ir al final» e Intro para enviar / Mayús+Intro para salto de línea. Solo en el navegador: no envía nada por sí mismo. */
(function () {
  'use strict';
  const q = (s) => document.querySelector(s);
  const en = () => document.documentElement.lang === 'en' || /^\/windows95/.test((window.parent !== window ? '' : location.pathname)) && false || (new URLSearchParams(location.search).get('lang') === 'en');
  let lang = null;
  const isEn = () => { if (lang) return lang === 'en'; try { if (window.parent !== window && window.parent.AdmiraIdioma) return window.parent.AdmiraIdioma.lang() === 'en'; } catch (_) {} return document.documentElement.lang === 'en'; };
  const L = (es, eng) => (isEn() ? eng : es);
  const KEY = 'icqgram.live.v2.borradores';
  const leer = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const guardar = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} };
  let chat = null, restaurando = false;

  function chatActual() { const h = q('#heading'); return h && !q('#composer').hidden ? (h.textContent || '').trim() : null; }

  function montar() {
    const items = q('#items'), draft = q('#draft'), submit = q('#submit');
    if (!items || !draft) return;
    const abajo = document.createElement('button'); abajo.type = 'button'; abajo.id = 'liveV2Abajo'; abajo.textContent = '↓'; abajo.hidden = true;
    abajo.style.cssText = 'position:fixed;right:12px;bottom:96px;width:30px;height:26px;z-index:9;font-weight:bold';
    document.body.appendChild(abajo);
    abajo.addEventListener('click', () => { items.scrollTop = items.scrollHeight; abajo.hidden = true; });
    items.addEventListener('scroll', () => { abajo.hidden = items.scrollHeight - items.scrollTop - items.clientHeight < 60; });

    const barra = document.createElement('div'); barra.id = 'liveV2Buscar'; barra.hidden = true;
    barra.style.cssText = 'display:flex;gap:3px;align-items:center;padding:2px 4px;background:#c0c0c0;font:11px Tahoma,Arial';
    const inp = document.createElement('input'); inp.type = 'text'; inp.style.cssText = 'flex:1;min-width:0;border:2px inset #fff;font:11px Tahoma';
    const cnt = document.createElement('span');
    const mk = (t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; return b; };
    const up = mk('▲'), dn = mk('▼'), cx = mk('×');
    barra.append(inp, cnt, up, dn, cx);
    items.parentNode.insertBefore(barra, items);
    const lupa = mk('🔍'); lupa.id = 'liveV2Lupa'; lupa.type = 'button';
    const header = document.querySelector('header'); if (header) header.appendChild(lupa);
    let res = [], idx = -1;
    function buscar() {
      const t = inp.value.trim().toLowerCase(); res = [];
      items.querySelectorAll('article').forEach((a) => { a.style.background = ''; if (t && (a.textContent || '').toLowerCase().includes(t)) res.push(a); });
      res.forEach((a) => { a.style.background = '#fff6bf'; });
      idx = res.length - 1; if (idx >= 0) { res[idx].style.background = '#ffe066'; res[idx].scrollIntoView({ block: 'center' }); }
      cnt.textContent = t ? (res.length ? (idx + 1) + '/' + res.length : L('Sin resultados', 'No results')) : '';
    }
    function paso(d) { if (!res.length) return; res[idx].style.background = '#fff6bf'; idx = (idx + d + res.length) % res.length; res[idx].style.background = '#ffe066'; res[idx].scrollIntoView({ block: 'center' }); cnt.textContent = (idx + 1) + '/' + res.length; }
    function alternar(v) { barra.hidden = v == null ? !barra.hidden : !v; barra.style.display = barra.hidden ? 'none' : 'flex'; inp.placeholder = L('Buscar en este chat', 'Search in this chat'); if (!barra.hidden) inp.focus(); else { inp.value = ''; buscar(); } }
    barra.style.display = 'none';
    lupa.addEventListener('click', () => alternar());
    inp.addEventListener('input', buscar);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); paso(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') alternar(false); e.stopPropagation(); });
    up.addEventListener('click', () => paso(-1)); dn.addEventListener('click', () => paso(1)); cx.addEventListener('click', () => alternar(false));

    // Intro envía (como Telegram), Mayús+Intro hace salto de línea.
    draft.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (submit && !submit.disabled) submit.click(); }
    });

    draft.addEventListener('input', () => { if (restaurando || !chat) return; const o = leer(); if (draft.value) o[chat] = draft.value; else delete o[chat]; guardar(o); });
    if (submit) submit.addEventListener('click', () => setTimeout(() => { if (chat && !draft.value) { const o = leer(); delete o[chat]; guardar(o); } }, 300));

    setInterval(() => {
      const c = chatActual();
      abajo.title = L('Ir al último mensaje', 'Go to latest message'); lupa.title = L('Buscar en este chat', 'Search in this chat');
      if (c !== chat) {
        if (chat && draft.value) { const o = leer(); o[chat] = draft.value; guardar(o); }
        chat = c;
        if (chat) { const o = leer(); if (!draft.value && o[chat]) { restaurando = true; draft.value = o[chat]; restaurando = false; } }
        if (!barra.hidden) alternar(false);
      }
      if (!chat) { abajo.hidden = true; lupa.hidden = true; } else lupa.hidden = false;
    }, 500);
    window.addEventListener('message', (e) => { if (e.data && e.data.type === 'icqgram-live:language') lang = e.data.lang === 'en' ? 'en' : 'es'; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
