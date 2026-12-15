// CAM SPORTS · «Mejorar» en «Publicar mi Take» (Edge Function `cam-take-mejorar`, 14 dic 2026).
//
// Pedido de Eduard: que la gente, además de dictar su Take, lo pueda mejorar (o
// publicarlo como quiera). La página (assets/cam-take-composer.js) manda el título y
// el texto; esta función devuelve una versión más clara, que la página enseña antes de
// usarla («Usar esta versión», «Otra versión», «Dejar el mío»). No publica nada.
//
//  · Solo los modelos gratis de Cloudflare Workers AI (la misma cuenta que la Redacción:
//    secreto `cam_cloudflare_ai`): Mistral Small 3.1 y, si falla, gpt-oss-120b. Nunca
//    Claude (de pago). Una mejora ≈ 20–60 neuronas.
//  · Cupo compartido con la Redacción: 6 mejoras por cuenta cada 24 h y 60 al día en
//    total (public.cam_take_mejorar_turno); solo cuentan las que salieron bien.
//  · Fiel a lo que dijo la persona: si la versión trae cifras que no estaban (un
//    marcador, un año), se descarta y se prueba con el otro modelo.
//  · Acceso: una cuenta de CAM Sports (no anónima), con su token de Supabase.
//  · Sin máximo de 1800 (14 dic, «Quita el máximo de caracteres en el take»): los
//    Takes ya no tienen tope; aquí se mejoran hasta MODEL_MAX caracteres (los más
//    largos los ordena la página sin llamar a esta función). Un Take largo tiene más
//    tiempo y más tokens.
// Sin dependencias externas.

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
const PUBLIC_KEY = envKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const SECRET_KEY = envKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const ORIGINS = new Set([
  "https://camsports.github.io", "https://eduardcarrera00-pixel.github.io", "https://aesportsclub.github.io",
  "http://127.0.0.1:5500", "http://localhost:5500",
]);
const MODELS = ["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/openai/gpt-oss-120b"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODEL_MAX = 6000, TITLE_MAX = 110, LONG = 1800;
// Un Take largo (más de LONG) tiene más tiempo; la página espera hasta 90 s.
const BUDGET_MS = 50000, TRY_MS = 30000, LONG_BUDGET_MS = 80000, LONG_TRY_MS = 60000;

type Json = Record<string, unknown>;
class Problem extends Error { constructor(msg: string, public status = 400) { super(msg); } }

function envKey(modern: string, legacy: string): string {
  try {
    const all = JSON.parse(Deno.env.get(modern) ?? "{}") as Record<string, string>;
    const value = all.default ?? Object.values(all)[0];
    if (value) return value;
  } catch { /* sin claves nuevas */ }
  return Deno.env.get(legacy) ?? "";
}
function keyHeaders(key: string): Record<string, string> {
  return key.startsWith("eyJ") ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key };
}
async function rpc(name: string, body: Json): Promise<any> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...keyHeaders(SECRET_KEY), "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Problem("La base de datos no respondió. Inténtalo en un momento.", 502);
  return data;
}

// La sesión de la persona (token de Supabase). Las cuentas anónimas no cuentan.
async function account(req: Request): Promise<string> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || token.length < 20) throw new Problem("Entra a tu cuenta para mejorar tu Take.", 401);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: PUBLIC_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Problem("Tu sesión caducó. Vuelve a entrar para mejorar tu Take.", 401);
  const user = await res.json();
  if (!UUID.test(String(user?.id ?? "")) || user?.is_anonymous) throw new Problem("Entra a tu cuenta para mejorar tu Take.", 401);
  return String(user.id);
}

async function cloudflare(): Promise<{ account: string; token: string } | null> {
  const raw = await rpc("cam_redaccion_secret", { p_name: "cam_cloudflare_ai" }) as string | null;
  const at = raw ? raw.indexOf(":") : -1;
  return raw && at > 0 ? { account: raw.slice(0, at), token: raw.slice(at + 1) } : null;
}
async function cfRun(cf: { account: string; token: string }, model: string, body: Json, timeoutMs: number): Promise<any> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  let res: Response, data: any;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cf.account}/ai/run/${model}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cf.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
    data = await res.json().catch(() => ({}));
  } catch (why) {
    const err = new Problem(stop.signal.aborted ? "timeout" : "sin conexión", 504);
    (err as any).raw = String((why as Error)?.message ?? why).slice(0, 140);
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (res.ok && data?.success !== false) return data?.result ?? data;
  const msg = String(data?.errors?.[0]?.message ?? res.status);
  if (res.status === 429 || /neuron|free allocation|daily/i.test(msg)) {
    throw new Problem("Por hoy ya no hay mejoras disponibles. Vuelve más tarde o publícalo tal cual.", 429);
  }
  const err = new Problem("El modelo no respondió.", 502);
  (err as any).raw = msg.slice(0, 200);
  throw err;
}
function cfReply(r: any): string {
  const v = r?.choices?.[0]?.message?.content ?? r?.response ?? r?.output_text;
  if (typeof v === "string") return v;
  if (v && typeof v === "object") return JSON.stringify(v);
  const parts = Array.isArray(r?.output) ? r.output.flatMap((o: any) => Array.isArray(o?.content) ? o.content : []) : [];
  return parts.filter((c: any) => typeof c?.text === "string" && c?.type !== "reasoning_text").map((c: any) => c.text).join("");
}
// {"titulo": "...", "texto": "..."} aunque venga con ``` o con saltos de línea sin escapar.
function readPair(raw: string): { titulo: string; texto: string } | null {
  const text = String(raw ?? "").replace(/```(?:json)?/gi, "").trim();
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const chunk = text.slice(start, end + 1);
    try {
      const o = JSON.parse(chunk);
      if (o && typeof o.texto === "string") return { titulo: String(o.titulo ?? ""), texto: o.texto };
    } catch { /* abajo */ }
    const t = chunk.match(/"titulo"\s*:\s*"([\s\S]*?)"\s*,\s*"texto"/);
    const b = chunk.match(/"texto"\s*:\s*"([\s\S]*?)"\s*}\s*$/);
    if (b) return { titulo: t ? t[1] : "", texto: b[1].replace(/\\n/g, "\n").replace(/\\"/g, '"') };
  }
  return null;
}
const clean = (s: string) => String(s ?? "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n")
  .replace(/^["«“]+|["»”]+$/g, "").replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]{2,}/g, " ").trim();
function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const part = text.slice(0, max);
  const stop = Math.max(part.lastIndexOf(". "), part.lastIndexOf("! "), part.lastIndexOf("? "), part.lastIndexOf("\n"));
  return (stop > max * 0.6 ? part.slice(0, stop + 1) : part.slice(0, part.lastIndexOf(" ") > 0 ? part.lastIndexOf(" ") : max)).trim();
}
// Cifras nuevas = datos inventados (un marcador, una fecha, un récord). «dos goles» →
// «2 goles» no cuenta como nuevo: las palabras de números del original valen como cifras.
const NUMBER_WORDS: Record<string, string> = {
  cero: "0", uno: "1", una: "1", un: "1", primer: "1", primero: "1", primera: "1", dos: "2", segundo: "2", segunda: "2",
  tres: "3", tercer: "3", tercero: "3", tercera: "3", cuatro: "4", cuarto: "4", cuarta: "4", cinco: "5", quinto: "5", quinta: "5",
  seis: "6", sexto: "6", siete: "7", séptimo: "7", ocho: "8", octavo: "8", nueve: "9", noveno: "9", diez: "10", décimo: "10",
  once: "11", doce: "12", trece: "13", catorce: "14", quince: "15", dieciséis: "16", diecisiete: "17", dieciocho: "18",
  diecinueve: "19", veinte: "20", treinta: "30", cuarenta: "40", cincuenta: "50", cien: "100", mil: "1000",
};
function newNumbers(out: string, source: string): string[] {
  const words = source.toLowerCase().match(/\p{L}+/gu) ?? [];
  const have = (source.replace(/\D+/g, " ") + " " + words.map((w) => NUMBER_WORDS[w] ?? "").join(" "));
  return [...new Set(out.match(/\d+/g) ?? [])].filter((n) => !have.includes(n));
}

const SYSTEM = [
  "Eres el editor de CAM Sports, una web deportiva en español (de México) donde la comunidad publica «Takes»: predicciones u opiniones que después se comprueban.",
  "Te paso el título y el texto de un Take que una persona escribió o dictó. Mejóralos para que se lean claros y con fuerza, sin cambiar lo que dijo.",
  "Reglas:",
  "- Corrige ortografía, acentos, mayúsculas y puntuación. Quita muletillas y repeticiones del dictado («eh», «o sea», «este», «pues», «bueno»).",
  "- Conserva exactamente la predicción y la opinión: quién, qué pasará, cuándo y por qué. No cambies ningún número ni nombre, y no añadas datos, cifras, estadísticas, fechas ni razones que no estén.",
  "- Escribe los nombres de equipos, jugadores y competiciones como se escriben de verdad (Barça, Champions, Lamine Yamal), sin cambiar a quién se refiere.",
  "- Mantén su voz y su tono (primera persona si la usa). No lo hagas formal ni de noticia. Sin emojis ni hashtags.",
  "- El texto: igual de largo o un poco más corto, con sus mismos párrafos (si es corto, uno o dos). Si ya está bien, cambia solo lo necesario.",
  "- El título: una frase corta (máximo 90 caracteres) con la predicción principal, sin punto final. Si viene vacío, sácalo del texto.",
  'Responde SOLO con JSON, sin nada más: {"titulo": "…", "texto": "…"}',
].join("\n");

async function mejorar(args: Json) {
  const titulo = String(args.titulo ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  const texto = String(args.texto ?? "").replace(/\r/g, "").trim();
  const deporte = String(args.deporte ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  const otra = args.otra === true;
  const anterior = String(args.anterior ?? "").trim().slice(0, MODEL_MAX);
  if (texto.length < 15) throw new Problem("Escribe un poco más (al menos una frase) y lo mejoramos.");
  if (texto.length > MODEL_MAX) throw new Problem("Tu Take es muy largo para la mejora completa. Puedes publicarlo tal cual.", 413);
  const long = texto.length > LONG;
  const budget = long ? LONG_BUDGET_MS : BUDGET_MS, tryMs = long ? LONG_TRY_MS : TRY_MS;
  const outMax = Math.max(LONG, Math.round(texto.length * 1.3));
  const cf = await cloudflare();
  if (!cf) throw new Problem("Ahora no se puede mejorar el texto. Puedes publicarlo tal cual.", 503);
  const user = [
    deporte ? `Deporte: ${deporte}` : "",
    `Título: ${titulo || "(vacío)"}`,
    `Texto:\n${texto}`,
    otra ? `\nYa le propusiste esta versión y quiere otra distinta (otra forma de decirlo, mismas reglas):\n${anterior || "(no disponible)"}` : "",
  ].filter(Boolean).join("\n");
  const source = `${deporte} ${titulo} ${texto}`;
  const started = Date.now();
  const tried: Json[] = [];
  for (const model of MODELS) {
    const left = budget - (Date.now() - started);
    if (left < 8000) break;
    const t0 = Date.now();
    try {
      const r = await cfRun(cf, model, {
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
        max_tokens: Math.min(8000, 300 + Math.round(texto.length * 0.9)),
        temperature: otra ? 0.85 : 0.3,
      }, Math.min(tryMs, left));
      const pair = readPair(cfReply(r));
      const nuevoTexto = cut(clean(pair?.texto ?? ""), outMax);
      let nuevoTitulo = cut(clean(pair?.titulo ?? "").replace(/[.]+$/, "").replace(/\n+/g, " "), TITLE_MAX);
      const extra = newNumbers(`${nuevoTitulo} ${nuevoTexto}`, source);
      const ok = nuevoTexto.length >= 15 && !extra.length;
      tried.push({ model, ms: Date.now() - t0, ok, ...(extra.length ? { inventos: extra } : {}) });
      if (!ok) continue;
      if (nuevoTitulo.length < 5) nuevoTitulo = titulo.length >= 5 ? titulo : cut(nuevoTexto.split(/(?<=[.!?])\s/)[0].replace(/[.!?]+$/, ""), TITLE_MAX);
      console.log("cam-take-mejorar", JSON.stringify({ tried }));
      return { titulo: nuevoTitulo, texto: nuevoTexto };
    } catch (e) {
      tried.push({ model, ms: Date.now() - t0, ok: false, error: (e as any)?.raw ?? (e as Error)?.message });
      if (e instanceof Problem && e.status === 429) throw e;
    }
  }
  console.error("cam-take-mejorar", JSON.stringify({ tried }));
  throw new Problem("Ahora no salió una versión mejor. Inténtalo otra vez o publícalo tal cual.", 502);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = {
    "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (origin && ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  const respond = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
  if (origin && !ORIGINS.has(origin)) return respond({ ok: false, error: "Origen no permitido." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return respond({ ok: false, error: "Usa POST." }, 405);
  try {
    if (!SUPABASE_URL || !PUBLIC_KEY || !SECRET_KEY) throw new Problem("La función no está configurada.", 500);
    const args = await req.json().catch(() => null) as Json | null;
    if (!args || typeof args !== "object") throw new Problem("Solicitud no válida.");
    const user = await account(req);
    const turno = await rpc("cam_take_mejorar_turno", { p_user: user, p_anotar: false });
    if (!turno?.ok) {
      throw new Problem(turno?.motivo === "cuenta"
        ? "Ya usaste tus mejoras de hoy. Mañana tendrás más; mientras, puedes publicarlo tal cual."
        : "Por hoy ya no hay mejoras disponibles. Vuelve mañana o publícalo tal cual.", 429);
    }
    const out = await mejorar(args);
    const anotado = await rpc("cam_take_mejorar_turno", { p_user: user, p_anotar: true }).catch(() => null);
    return respond({ ok: true, ...out, quedan: anotado?.quedan ?? null });
  } catch (e) {
    const status = e instanceof Problem ? e.status : 500;
    const message = e instanceof Problem ? e.message : "Algo falló al mejorar tu Take. Inténtalo de nuevo.";
    if (!(e instanceof Problem)) console.error("cam-take-mejorar", e);
    return respond({ ok: false, error: message }, status);
  }
});
