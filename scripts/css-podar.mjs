/* Quita del CSS publicado las reglas que ya no pueden aplicarse a nada (24 dic 2026).
 *
 * Una regla se va solo si TODOS sus selectores piden una clase o un id que no aparece en ninguna
 * parte del HTML ni del JavaScript de la web, ni entero ni armado por trozos ('ae-' + algo,
 * `cam-${algo}`). Ante la duda, se queda. No toca el orden, los valores ni las capas. */

const WORD = /[A-Za-z0-9_-]/;

/** Decide si un nombre puede existir. `code`: todo el HTML (sin <style>) y el JS de la web. */
export function nameOracle(code) {
  const words = new Set(code.match(/[A-Za-z0-9_-]+/g));
  // Trozos que el código junta con algo variable: principio ('ae-' + x, `ae-${x}`) o final (x + '-row').
  const heads = new Set(), tails = new Set();
  for (const m of code.matchAll(/([A-Za-z_][A-Za-z0-9_-]*)(?=['"`]\s*\+|['"`]\s*\.concat|\$\{)/g)) heads.add(m[1]);
  for (const m of code.matchAll(/(?:\+\s*['"`]|\})([A-Za-z0-9_-]+)/g)) tails.add(m[1]);
  const known = new Map();
  return name => {
    if (known.has(name)) return known.get(name);
    let alive = words.has(name);
    // Solo cuenta un corte de verdad: ae-|algo, algo|-row, cam|Nfl.
    for (let i = 1; !alive && i < name.length; i++) {
      const cut = /[-_]/.test(name[i - 1]) || /[-_A-Z0-9]/.test(name[i]);
      alive = cut && (heads.has(name.slice(0, i)) || tails.has(name.slice(i)));
    }
    known.set(name, alive);
    return alive;
  };
}

function skipString(css, i) {
  const quote = css[i];
  for (i++; i < css.length && css[i] !== quote; i++) if (css[i] === '\\') i++;
  return i;
}
function closing(css, i, open, close) {
  for (let depth = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '"' || ch === "'") { i = skipString(css, i); continue; }
    if (ch === '/' && css[i + 1] === '*') { i = css.indexOf('*/', i + 2) + 1; if (!i) return css.length; continue; }
    if (ch === open) depth++;
    else if (ch === close && !--depth) return i;
  }
  return css.length;
}
export function splitSelectors(text) {
  const parts = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') i++;
    else if (ch === '"' || ch === "'") i = skipString(text, i);
    else if (ch === '(') i = closing(text, i, '(', ')');
    else if (ch === '[') i = closing(text, i, '[', ']');
    else if (ch === ',') { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts;
}
/** ¿Puede este selector llegar a cumplirse? */
export function selectorAlive(selector, exists) {
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '[') { i = closing(selector, i, '[', ']'); continue; }
    if (ch === '"' || ch === "'") { i = skipString(selector, i); continue; }
    if (ch === ':') {
      const fn = /^::?([a-z-]+)\(/i.exec(selector.slice(i));
      if (!fn) continue;
      const open = i + fn[0].length - 1, end = closing(selector, open, '(', ')');
      // :is(a,b) y :where(a,b) piden que valga al menos uno; :has(x) exige x. :not() nunca descarta.
      if (/^(is|where|has|matches|-webkit-any)$/i.test(fn[1]) &&
          !splitSelectors(selector.slice(open + 1, end)).some(part => selectorAlive(part, exists))) return false;
      i = end;
      continue;
    }
    if (ch === '.' || ch === '#') {
      let name = '', escaped = false, j = i + 1;
      for (; j < selector.length && (WORD.test(selector[j]) || selector[j] === '\\' || selector.charCodeAt(j) > 127); j++) {
        if (selector[j] === '\\') { escaped = true; j++; }
        name += selector[j];
      }
      if (!escaped && !exists(name)) return false;
      i = j - 1;
    }
  }
  return true;
}
/** Devuelve {css, removed}: el CSS sin reglas imposibles y cuántas se quitaron. */
export function pruneCss(css, exists) {
  let out = '', removed = 0, i = 0;
  while (i < css.length) {
    let j = i;
    for (; j < css.length && css[j] !== '{' && css[j] !== ';' && css[j] !== '}'; j++) {
      if (css[j] === '\\') j++;
      else if (css[j] === '"' || css[j] === "'") j = skipString(css, j);
      else if (css[j] === '(') j = closing(css, j, '(', ')');
      else if (css[j] === '[') j = closing(css, j, '[', ']');
      else if (css[j] === '/' && css[j + 1] === '*') j = css.indexOf('*/', j + 2) + 1;
    }
    if (j >= css.length || css[j] !== '{') { out += css.slice(i, j + 1); i = j + 1; continue; }
    const head = css.slice(i, j), end = closing(css, j, '{', '}'), body = css.slice(j + 1, end);
    const clean = head.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (/^@(media|supports|layer|container|scope|starting-style)\b/.test(clean)) {
      const inner = pruneCss(body, exists);
      removed += inner.removed;
      // Una capa vacía se conserva: su primera aparición fija el orden de las capas.
      if (inner.css.trim() || clean.startsWith('@layer')) out += head + '{' + inner.css + '}';
    } else if (clean.startsWith('@')) out += css.slice(i, end + 1);
    else {
      const parts = splitSelectors(clean), alive = parts.filter(part => selectorAlive(part, exists));
      if (!alive.length) removed++;
      else out += (alive.length === parts.length ? head : alive.join(',')) + css.slice(j, end + 1);
    }
    i = end + 1;
  }
  return {css: out, removed};
}
