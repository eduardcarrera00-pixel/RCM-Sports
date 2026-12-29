/* CAM SPORTS · Dictar un Take (14 dic 2026).
   Pedido de Eduard: que la gente pueda dictar su Take, como los admins en la
   Redacción. Usa el reconocimiento de voz del propio navegador (gratis, sin
   servidor ni claves): lo dicho va al cuadro «Tu Take» y, si el título está
   vacío, la primera frase pasa a ser el título (se puede cambiar antes de
   publicar). Sin reconocimiento de voz (algunos navegadores), el botón explica
   cómo usar el micrófono del teclado. El audio no se guarda.
   25 dic 2026: el formulario empieza por la frase. Dictando ahí, lo dicho es la frase; si
   se dice más de una (o es muy larga), la primera se queda de frase y todo va al porqué.
   API: window.camTakeDictation.start() / stop() / supported. */
(() => {
  'use strict';

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>';
  let idle = 'Dicta tu Take';
  const LISTENING = 'Te escucho… toca para terminar';

  let rec = null, base = null, heard = '', ui = null, into = null;

  const form = () => document.getElementById('freeTakesForm');
  const field = name => form()?.elements?.[name] || null;
  const phraseStep = () => document.getElementById('aeTakeComposerDialog')?.dataset.paso === 'frase';
  const lang = () => {
    if (window.camIdioma?.voz) return window.camIdioma.voz;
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
    let done = 'Listo. Revísalo y publícalo (o toca «Mejorar»).';
    if (heard && into && into === field('title')) {
      const text = capital(tidy(into.value)), first = titleFrom(text);
      if (first && tidy(text).replace(/[.,;:!?]+$/, '').length > first.length && !tidy(body?.value)) {
        setValue(body, /[.!?…]$/.test(text) ? text : text + '.');
        done = 'Listo. La primera frase es tu Take; todo lo que dijiste queda en el porqué.';
      } else done = 'Listo. Revisa tu frase y sigue.';
      setValue(into, first || text);
    } else if (body && heard) {
      let text = tidy(body.value);
      text = capital(text);
      if (text && !/[.!?…]$/.test(text)) text += '.';
      setValue(body, text);
      const title = field('title');
      if (title && !tidy(title.value)) setValue(title, titleFrom(heard));
    }
    rec = null; base = null; into = null;
    paint(false, heard ? done : 'No te escuché. Vuelve a tocar el micrófono y habla cerca del teléfono.');
    heard = '';
  }

  function start() {
    if (!SR) { paint(false, 'Tu navegador no dicta aquí: toca el micrófono del teclado del teléfono para hablar.'); field(phraseStep() ? 'title' : 'body')?.focus(); return false; }
    if (rec) return true;
    try {
      rec = new SR();
      rec.lang = lang();
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = event => {
        // El cuadro se decide con el primer resultado: desde Inicio se empieza a escuchar
        // antes de que el formulario sepa si trae un borrador. Lo ya escrito se conserva.
        if (!into) into = field(phraseStep() ? 'title' : 'body');
        if (!into) return;
        if (base === null) base = tidy(into.value) ? tidy(into.value) + ' ' : '';
        let finals = '', interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) finals += r[0].transcript + ' '; else interim += r[0].transcript + ' ';
        }
        heard = tidy(finals + interim);
        setValue(into, capital(tidy(base + heard)));
      };
      rec.onerror = event => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          paint(false, 'Permite el micrófono para dictar, o usa el micrófono del teclado.');
        }
      };
      rec.onend = finish;
      rec.start();
      if (form()?.contains(document.activeElement)) document.activeElement.blur();   // sin teclado mientras se habla
      paint(true, phraseStep() ? 'Di qué va a pasar. No se guarda el audio.' : 'Di por qué lo crees. No se guarda el audio.');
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
    const tools = f.querySelector('.cam-tc-title .cam-tc-tools');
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
      (tools.closest('.cam-tc-box') || tools).after(hint);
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
