/* CAM SPORTS · Dictar un Take (14 dic 2026).
   Pedido de Eduard: que la gente pueda dictar su Take, como los admins en la
   Redacción. Usa el reconocimiento de voz del propio navegador (gratis, sin
   servidor ni claves): lo dicho va al cuadro «Tu Take» y, si el título está
   vacío, la primera frase pasa a ser el título (se puede cambiar antes de
   publicar). Sin reconocimiento de voz (algunos navegadores), el botón explica
   cómo usar el micrófono del teclado. El audio no se guarda.
   API: window.camTakeDictation.start() / stop() / supported. */
(() => {
  'use strict';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>';
  let idle = 'Dicta tu Take';
  const LISTENING = 'Te escucho… toca para terminar';

  let rec = null, base = null, heard = '', ui = null;

  const form = () => document.getElementById('freeTakesForm');
  const field = name => form()?.elements?.[name] || null;
  const lang = () => {
    const l = String(navigator.language || '');
    return /^es\b/i.test(l) ? l : 'es-MX';
  };
  function setValue(input, value) {
    if (!input) return;
    input.value = value;
    // El guardado de borradores (ae-draft-guard.js) escucha «input».
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const tidy = text => String(text || '').replace(/\s+/g, ' ').trim();
  const capital = text => text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

  // Primera frase (o las primeras palabras) como título, de 5 a 160 caracteres.
  function titleFrom(text) {
    const clean = tidy(text);
    if (!clean) return '';
    const sentence = clean.match(/^(.+?[.!?])(?:\s|$)/);
    let first = (sentence ? sentence[1] : clean).replace(/[.,;:!?]+$/, '');
    if (first.length > 110) {
      first = first.slice(0, 110);
      const cut = first.lastIndexOf(' ');
      if (cut > 40) first = first.slice(0, cut);
    }
    first = capital(first);
    return first.length >= 5 ? first.slice(0, 160) : '';
  }

  function paint(listening, message) {
    if (!ui) return;
    ui.button.setAttribute('aria-pressed', String(listening));
    ui.button.classList.toggle('is-listening', listening);
    ui.label.textContent = listening ? LISTENING : idle;
    if (message != null) ui.hint.textContent = message;
  }

  function finish() {
    const body = field('body');
    if (body && heard) {
      let text = tidy(body.value);
      text = capital(text);
      if (text && !/[.!?…]$/.test(text)) text += '.';
      setValue(body, text);
      const title = field('title');
      if (title && !tidy(title.value)) setValue(title, titleFrom(heard));
    }
    rec = null; base = null;
    paint(false, heard ? 'Listo. Revisa el título, elige el deporte y publícalo (o toca «Mejorar»).' : 'No te escuché. Vuelve a tocar el micrófono y habla cerca del teléfono.');
    heard = '';
  }

  function start() {
    if (!SR) { paint(false, 'Tu navegador no dicta aquí: toca el micrófono del teclado del teléfono para hablar.'); field('body')?.focus(); return false; }
    if (rec) return true;
    try {
      rec = new SR();
      rec.lang = lang();
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = event => {
        const body = field('body');
        if (!body) return;
        // Lo ya escrito (o el borrador recuperado) se guarda con el primer resultado.
        if (base === null) base = tidy(body.value) ? tidy(body.value) + ' ' : '';
        let finals = '', interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) finals += r[0].transcript + ' '; else interim += r[0].transcript + ' ';
        }
        heard = tidy(finals + interim);
        setValue(body, capital(tidy(base + heard)));
      };
      rec.onerror = event => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          paint(false, 'Permite el micrófono para dictar, o usa el micrófono del teclado.');
        }
      };
      rec.onend = finish;
      rec.start();
      paint(true, 'Di el partido, qué va a pasar y por qué lo crees.');
      return true;
    } catch {
      rec = null;
      paint(false, 'No pude usar el micrófono. Prueba con el micrófono del teclado.');
      return false;
    }
  }
  function stop() {
    try { rec?.stop(); } catch { finish(); }
  }

  // Botón dentro del formulario «Publicar mi Take». Desde el 14 dic (formulario
  // nuevo, cam-take-composer.js) va en la barra de herramientas del cuadro «Tu Take»
  // («Dictar» · «Mejorar») y el aviso, debajo del cuadro. Sin esa barra, encima de todo.
  function mount() {
    const f = form();
    if (!f || f.querySelector('.cam-dictado')) return;
    const tools = f.querySelector('.cam-tc-tools');
    if (tools) idle = 'Dictar';
    const box = document.createElement('div');
    box.className = 'cam-dictado';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cam-dictado-btn';
    button.setAttribute('aria-pressed', 'false');
    const icon = document.createElement('span');
    icon.className = 'cam-dictado-icon';
    icon.innerHTML = MIC;
    const label = document.createElement('span');
    label.className = 'cam-dictado-label';
    label.textContent = idle;
    button.append(icon, label);
    const hint = document.createElement('p');
    hint.className = tools ? 'cam-dictado-hint cam-tc-hint' : 'cam-dictado-hint';
    hint.setAttribute('role', 'status');
    hint.setAttribute('aria-live', 'polite');
    hint.textContent = SR ? 'Habla y lo escribimos por ti. No se guarda el audio.' : 'Para dictar, usa el micrófono del teclado del teléfono.';
    button.addEventListener('click', () => { if (rec) stop(); else start(); });
    if (tools) {
      box.append(button);
      tools.prepend(box);
      (f.querySelector('.cam-tc-box') || tools).after(hint);
    } else {
      box.append(button, hint);
      f.prepend(box);
    }
    ui = { button, label, hint };
    if (rec) paint(true);
    // Al cerrar el formulario se deja de escuchar.
    document.getElementById('aeTakeComposerDialog')?.addEventListener('close', () => { if (rec) stop(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();

  window.camTakeDictation = Object.freeze({
    start: () => { mount(); return start(); },
    stop,
    get supported() { return Boolean(SR); },
    get listening() { return Boolean(rec); },
    _titleFrom: titleFrom
  });
})();
