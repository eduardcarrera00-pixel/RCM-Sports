// CAM SPORTS · Redacción (Edge Function `cam-redaccion`, 9 dic 2026).
//
// Lo usa la página redaccion/ (solo los administradores de la tabla `editors`).
//
//  · preparar  → convierte lo que el administrador dijo o escribió en un paquete:
//                tipo, título, resumen, texto de la nota, frases para el carrusel y
//                textos para X, Instagram y TikTok. No publica nada: la página
//                enseña la vista previa y publica con cam_redaccion_publicar().
//                Escribe Claude si su clave está conectada (de pago, opcional); si no,
//                los modelos abiertos de Cloudflare Workers AI (gratis; CF_WRITERS,
//                13 dic: Mistral Small 3.1, luego gpt-oss-120b y Llama 4 Scout). Si
//                ninguno contesta a tiempo, responde con «respaldo» y la página prepara
//                la publicación con el texto del administrador (modo guiado).
//                modo «nota» (por defecto): la redacta como nota periodística de CAM
//                Sports; modo «literal»: respeta las palabras del administrador.
//  · ilustrar  → dibuja el icono de la publicación con FLUX.2 [klein] 4B de
//                Cloudflare Workers AI (gratis: 10.000 «neuronas» al día) con el
//                estilo de los iconos del Instagram de CAM Sports (dorado plano sobre
//                azul marino; referencias en assets/redaccion-base/). Uno cuadrado
//                de 1024 px, ≈115 neuronas. Si FLUX.2 falla, FLUX.1 schnell sin base.
//                Sin personas reconocibles, sin logos y sin texto. Devuelve base64.
//  · mejorar   → «Mejorar texto» (12 dic): pule un texto que escribió el admin (la
//                nota o el texto de una red) sin cambiar lo que dice; devuelve el
//                texto nuevo para que la página lo enseñe al lado del original.
//  · conectar  → comprueba y guarda en Vault la cuenta de Cloudflare (gratis), la
//                clave de Buffer o la de Claude. Buffer: al guardarla se reactiva la cola.
//
// Acceso: la sesión del administrador (su token de Supabase) y su fila en `editors`.
// Las claves nunca vuelven al navegador. Sin dependencias externas.

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/+$/, "");
const PUBLIC_KEY = envKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const SECRET_KEY = envKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const ORIGINS = new Set([
  "https://camsports.github.io", "https://eduardcarrera00-pixel.github.io", "https://aesportsclub.github.io",
  "http://127.0.0.1:5500", "http://localhost:5500",
]);
const MODELS = ["claude-sonnet-5-5", "claude-sonnet-5", "claude-sonnet-4-5"];
// Cloudflare Workers AI (plan gratis, sin tarjeta). Los modelos de texto: CF_WRITERS, más abajo.
const CF_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const CF_IMAGE_FALLBACK = "@cf/black-forest-labs/flux-1-schnell";
// Iconos del Instagram de CAM Sports a ≤512 px (límite del modelo para referencias).
const BASE_URLS = [
  "https://camsports.github.io/assets/redaccion-base/",
  "https://raw.githubusercontent.com/eduardcarrera00-pixel/RCM-Sports/main/assets/redaccion-base/",
];
const ICON_REFS = ["icono-podio.jpg", "icono-caida.jpg"];
const ICON_NAVY = "#021B43", ICON_GOLD = "#FABC55";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATEGORIES = ["NFL", "Fútbol", "Fútbol Americano Colegial", "Básquetbol", "Tenis", "Ciclismo", "Picks"];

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

async function rest(path: string, opts: { secret?: boolean; body?: unknown } = {}): Promise<any> {
  const key = opts.secret ? SECRET_KEY : PUBLIC_KEY;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: opts.body === undefined ? "GET" : "POST",
    headers: { ...keyHeaders(key), "Content-Type": "application/json", Accept: "application/json" },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Problem(typeof data?.message === "string" ? data.message : "La base de datos no respondió.", 502);
  return data;
}

// El token es de la sesión del administrador; Supabase Auth lo comprueba.
async function editor(req: Request): Promise<{ id: string; name: string }> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || token.length < 20) throw new Problem("Inicia sesión con tu cuenta de administrador.", 401);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: PUBLIC_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Problem("Tu sesión caducó. Vuelve a entrar.", 401);
  const user = await res.json();
  if (!UUID.test(String(user?.id ?? ""))) throw new Problem("Sesión no válida.", 401);
  const rows = await rest(`editors?select=user_id&user_id=eq.${user.id}`, { secret: true });
  if (!Array.isArray(rows) || !rows.length) throw new Problem("Solo los administradores pueden usar la Redacción.", 403);
  const meta = user.user_metadata ?? {};
  return { id: user.id, name: String(meta.display_name || meta.username || String(user.email ?? "").split("@")[0] || "") };
}

const secret = (name: string) => rest("rpc/cam_redaccion_secret", { secret: true, body: { p_name: name } }) as Promise<string | null>;

// ── Conectar claves ───────────────────────────────────────────────────────
async function conectar(args: Json) {
  const service = String(args.servicio ?? "");
  const key = String(args.clave ?? "").trim();
  if (!/^\S{20,400}$/.test(key)) throw new Problem("Pega la clave completa, sin espacios.");
  if (service === "claude") {
    const res = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    });
    if (res.status === 401 || res.status === 403) throw new Problem("Claude no aceptó esa clave. Revisa que la copiaste entera.");
    if (!res.ok) throw new Problem("No pude comprobar la clave de Claude ahora mismo. Inténtalo en un momento.", 502);
    await rest("rpc/cam_redaccion_secret_set", { secret: true, body: { p_name: "cam_anthropic_api_key", p_value: key } });
    return { ok: true, servicio: "claude" };
  }
  if (service === "buffer") {
    const res = await fetch("https://api.buffer.com", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: "query CamCheck { account { id } }" }),
    });
    const data = await res.json().catch(() => ({}));
    const errors = JSON.stringify(data?.errors ?? "").toLowerCase();
    if (res.status === 401 || res.status === 403 || /unauth|not valid|invalid token|access token/.test(errors)) {
      throw new Problem("Buffer no aceptó esa clave. Créala de nuevo en Buffer y pégala entera.");
    }
    if (!res.ok) throw new Problem("No pude comprobar la clave de Buffer ahora mismo. Inténtalo en un momento.", 502);
    const saved = await rest("rpc/cam_redaccion_secret_set", { secret: true, body: { p_name: "cam_buffer_api_key", p_value: key } });
    return { ok: true, servicio: "buffer", caducadas: saved?.caducadas ?? 0 };
  }
  if (service === "cloudflare") {
    const account = String(args.cuenta ?? "").trim().toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(account)) throw new Problem("El Account ID son 32 letras y números. Cópialo de la página de Workers AI.");
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/models/search?per_page=1`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403 || data?.success === false) {
      throw new Problem("Cloudflare no aceptó esa cuenta o ese token. Revisa que el token sea de Workers AI y que el Account ID sea de la misma cuenta.");
    }
    if (!res.ok) throw new Problem("No pude comprobar Cloudflare ahora mismo. Inténtalo en un momento.", 502);
    await rest("rpc/cam_redaccion_secret_set", { secret: true, body: { p_name: "cam_cloudflare_ai", p_value: `${account}:${key}` } });
    return { ok: true, servicio: "cloudflare" };
  }
  throw new Problem("Servicio desconocido.");
}

// ── Preparar el paquete con Claude ────────────────────────────────────────
const PACKAGE_TOOL = {
  name: "paquete",
  description: "Devuelve la publicación lista para revisar: nota de la web, frases del carrusel y textos de redes.",
  input_schema: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["power_rankings", "noticia", "opinion"] },
      falta: { type: ["string", "null"], description: "Una sola pregunta corta si falta algo imprescindible (p. ej. un puesto del ranking). Si no falta nada, null." },
      sport: { type: "string", description: "power_rankings: nfl | champions. opinion: nfl | futbol | colegial | ciclismo | tenis. noticia: vacío." },
      category: { type: "string", enum: CATEGORIES, description: "Solo para noticia." },
      edition: { type: "string", description: "Solo power_rankings: «Semana 14», «Jornada 6»…" },
      title: { type: "string", description: "Titular, 5–110 caracteres." },
      kicker: { type: "string", description: "Antetítulo corto en mayúsculas iniciales, 2–4 palabras (p. ej. «Power Rankings NFL»)." },
      summary: { type: "string", description: "Entradilla de 1–2 frases, máx. 220 caracteres." },
      teams: {
        type: "array", description: "Solo power_rankings: los 10 puestos en orden.",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "id exacto del equipo de la lista dada." },
            frase: { type: "string", description: "Una frase para la foto del carrusel, máx. 110 caracteres." },
            texto: { type: "string", description: "Párrafo de la nota sobre ese equipo (lo que dijo el admin, ordenado)." },
          },
          required: ["id", "frase", "texto"],
        },
      },
      intro: { type: "string", description: "Solo power_rankings: párrafo breve de entrada (opcional, puede ir vacío)." },
      body: {
        type: "array", description: "Solo noticia/opinion: la nota en bloques en orden.",
        items: {
          type: "object",
          properties: { tipo: { type: "string", enum: ["parrafo", "subtitulo"] }, texto: { type: "string" } },
          required: ["tipo", "texto"],
        },
      },
      puntos: { type: "array", items: { type: "string" }, description: "Solo noticia/opinion: 3–4 ideas clave para el carrusel, máx. 120 caracteres cada una." },
      pregunta: { type: "string", description: "Pregunta de cierre para la última foto, máx. 80 caracteres." },
      escena: { type: "string", description: "En inglés, una frase: la idea de un icono plano y simbólico que resuma la publicación, hecho con objetos o figuras simples (p. ej. «an American football on a winners' podium with light rays», «a fallen crown beside a cracked column and a downward zigzag arrow», «a whistle and a referee card»). Sin personas reconocibles, nombres, logos ni texto." },
      x: { type: "string", description: "Texto para X sin el enlace, máx. 200 caracteres." },
      instagram: { type: "string", description: "Pie para Instagram: gancho, 2–4 frases cortas, llamada a entrar a CAM Sports y 3–6 hashtags. Máx. 1200 caracteres." },
      tiktok: { type: "string", description: "Texto para TikTok: corto, gancho y 3–5 hashtags. Máx. 600 caracteres." },
    },
    required: ["kind", "title", "summary", "pregunta", "x", "instagram", "tiktok"],
  },
};

function systemPrompt(ctx: Json): string {
  return [
    "Eres la mesa de redacción de CAM Sports (camsports.github.io), una web deportiva en español con tono sereno, cercano y con criterio.",
    "Un administrador te dice —a veces dictado por voz, con muletillas— qué quiere publicar. Tú lo conviertes en una publicación lista para revisar.",
    "Reglas:",
    "- Escribe en español natural de México, claro y sin relleno. Respeta la opinión y la voz del administrador: ordena, corrige y pule, pero no cambies lo que piensa.",
    "- No inventes datos: ni marcadores, ni estadísticas, ni lesiones, ni declaraciones que el administrador no haya dicho. Si no lo dijo, no lo pongas.",
    "- Power Rankings: necesitas los 10 puestos. Usa los id exactos de la lista de equipos. Si falta algún puesto o no reconoces un equipo, pregunta en «falta» (una sola pregunta) y devuelve lo que sí tengas.",
    "- Si dice «igual que la semana pasada» para algún puesto, usa el ranking vigente que te paso.",
    "- La edición del ranking: si no la dice, deja «edition» vacío y no preguntes por eso.",
    "- Noticia u opinión: si habla en primera persona y argumenta, es opinión; si informa de algo, es noticia.",
    ctx.modo === "literal"
      ? "- MODO LITERAL: el administrador quiere su texto tal cual. En «body» (y en «texto» de cada equipo) copia sus palabras exactas, en su orden; solo puedes separar párrafos, quitar muletillas evidentes del dictado («eh», «este…») y poner la puntuación que falte. No resumas ni reescribas. El título, la entradilla, las frases del carrusel y los textos de redes sí los escribes tú."
      : "- MODO NOTA: redacta una nota periodística con el estilo de CAM Sports: un primer párrafo que enganche y diga lo esencial, párrafos cortos y claros, subtítulos solo si ayudan, y un cierre con criterio. Conserva la opinión, el tono y todos los datos del administrador; mejora la forma, no el fondo.",
    "- Textos de redes: X directo (sin enlace, se añade solo); Instagram y TikTok con un gancho al inicio y hashtags al final (siempre #CAMSports). Sin emojis en exceso (máx. 2).",
    "- Nada de avisos sobre automatización ni de mencionar que lo escribió una IA.",
    "",
    `Hoy es ${ctx.hoy} (hora de Toronto). Firma: ${ctx.autor || "el administrador"}.`,
    `Tipo elegido en la página: ${ctx.tipo || "el que corresponda"}. Modo: ${ctx.modo}.`,
    "",
    "Equipos de la NFL (id = nombre):",
    String(ctx.nfl_teams),
    `Power Ranking NFL vigente (${ctx.nfl_edition}): ${ctx.nfl_ranking}`,
    "",
    "Clubes de la Champions 2026/27 (id = nombre):",
    String(ctx.champions_clubs),
    `Power Ranking Champions vigente (${ctx.champions_edition}): ${ctx.champions_ranking}`,
  ].join("\n");
}

async function context(tipo: string, autor: string, modo: string): Promise<Json> {
  const [teams, nfl, clubs, champ] = await Promise.all([
    rest("nfl_teams?select=id,name&order=id"),
    rest("nfl_rankings?select=edition,team_ids&id=eq.1"),
    rest("champions_clubs?select=id,name&season=eq.2026%2F27&participating=is.true&order=name"),
    rest("champions_rankings?select=edition,team_ids&season=eq.2026%2F27&order=published_at.desc&limit=1"),
  ]);
  const hoy = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Toronto", dateStyle: "full" }).format(new Date());
  return {
    hoy, tipo, autor, modo,
    nfl_teams: (teams ?? []).map((t: Json) => `${t.id} = ${t.name}`).join("; "),
    nfl_edition: nfl?.[0]?.edition ?? "sin publicar",
    nfl_ranking: (nfl?.[0]?.team_ids ?? []).map((id: string, i: number) => `${i + 1}. ${id}`).join(", ") || "—",
    champions_clubs: (clubs ?? []).map((t: Json) => `${t.id} = ${t.name}`).join("; "),
    champions_edition: champ?.[0]?.edition ?? "sin publicar",
    champions_ranking: (champ?.[0]?.team_ids ?? []).map((id: string, i: number) => `${i + 1}. ${id}`).join(", ") || "—",
  };
}

async function preparar(args: Json, who: { name: string }) {
  const texto = String(args.texto ?? "").trim();
  if (texto.length < 8) throw new Problem("Cuéntame un poco más de lo que quieres publicar.");
  if (texto.length > 12000) throw new Problem("El texto es demasiado largo (máximo 12.000 caracteres).");
  const tipo = ["power_rankings_nfl", "power_rankings_champions", "noticia", "opinion"].includes(String(args.tipo)) ? String(args.tipo) : "";
  const autor = String(args.autor ?? who.name).slice(0, 80);
  const modo = args.modo === "literal" ? "literal" : "nota";
  const key = await secret("cam_anthropic_api_key");
  const ctx = await context(tipo, autor, modo);
  if (!key) {
    const cf = await cloudflare();
    if (!cf) throw new Problem("Todavía no está conectada la escritura (Cloudflare o Claude).", 409);
    return await prepararGratis(cf, ctx, texto);
  }
  const body = {
    max_tokens: 6000,
    system: systemPrompt(ctx),
    tools: [PACKAGE_TOOL],
    tool_choice: { type: "tool", name: "paquete" },
    messages: [{ role: "user", content: `Esto es lo que quiero publicar:\n\n${texto}` }],
  };
  let lastError = "";
  for (const model of MODELS) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, ...body }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const use = (data?.content ?? []).find((c: Json) => c.type === "tool_use" && c.name === "paquete");
      if (!use?.input) throw new Problem("Claude no devolvió la publicación. Inténtalo otra vez.", 502);
      return { ok: true, modelo: model, paquete: use.input };
    }
    lastError = String(data?.error?.message ?? res.status);
    if (res.status === 401 || res.status === 403) throw new Problem("La clave de Claude ya no es válida. Vuelve a conectarla.", 409);
    if (res.status === 429 || res.status === 529) throw new Problem("Claude está saturado en este momento. Inténtalo en un minuto.", 503);
    if (!(res.status === 404 || /model/i.test(lastError))) break; // solo se prueba otro modelo si este no existe
  }
  throw new Problem(`Claude no pudo preparar la publicación (${lastError.slice(0, 160)}).`, 502);
}

// ── Gratis con Cloudflare Workers AI: escritura e icono ───────────────────
const SCENES: Record<string, string> = {
  nfl: "an American football on a winners' podium with light rays",
  futbol: "a soccer ball inside a laurel wreath with light rays",
  general: "a trophy inside a laurel wreath with light rays",
};
// Cuenta de Cloudflare guardada como «accountId:token».
async function cloudflare(): Promise<{ account: string; token: string } | null> {
  const raw = await secret("cam_cloudflare_ai");
  const at = raw ? raw.indexOf(":") : -1;
  return raw && at > 0 ? { account: raw.slice(0, at), token: raw.slice(at + 1) } : null;
}
async function cfRun(cf: { account: string; token: string }, model: string, body: Json | FormData, timeoutMs = 60000): Promise<any> {
  const form = body instanceof FormData;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  let res: Response, data: any;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cf.account}/ai/run/${model}`, {
      method: "POST",
      headers: form ? { Authorization: `Bearer ${cf.token}` } : { Authorization: `Bearer ${cf.token}`, "Content-Type": "application/json" },
      body: form ? body : JSON.stringify(body),
      signal: stop.signal,
    });
    data = await res.json().catch(() => ({}));
  } catch (why) {
    const late = stop.signal.aborted;
    const err = new Problem(late ? "Cloudflare tardó demasiado en contestar." : "No hubo conexión con Cloudflare.", 504);
    (err as any).raw = late ? "timeout" : String((why as Error)?.message ?? why).slice(0, 140);
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (res.ok && data?.success !== false) return data?.result ?? data;
  const msg = String(data?.errors?.[0]?.message ?? res.status);
  if (res.status === 429 || /neuron|free allocation|daily/i.test(msg)) {
    throw new Problem("Se acabó el cupo gratis de hoy en Cloudflare (se renueva cada día a las 7 de la noche, hora de Toronto; 8 en verano). Mientras, puedes publicar con las plantillas.", 429);
  }
  if (res.status === 401 || (res.status === 403 && !/not available|model/i.test(msg))) throw new Problem("Cloudflare ya no acepta el token. Vuelve a conectarlo en Conexiones.", 409);
  const err = new Problem(`Cloudflare no respondió bien (${msg.slice(0, 140)}).`, 502);
  (err as any).raw = msg.slice(0, 140);
  throw err;
}

// ── Escritura gratis ─────────────────────────────────────────────────────
// Probado el 13 dic 2026 con la misma opinión dictada (Cloudflare, cuenta gratis):
//  · Llama 3.3 70B en modo JSON (lo de antes) se quedaba repitiendo hashtags hasta el
//    límite de 4096 tokens: ≈60 s y ≈870 neuronas por intento, JSON cortado, y con el
//    reintento ≈2 minutos → «La escritura gratis no devolvió la publicación».
//  · Sin modo JSON y con la forma escrita en el prompt: Mistral Small 3.1 24B devuelve
//    JSON válido y buen español con ≈60 neuronas; gpt-oss-120b y Llama 4 Scout también.
// Se prueban en orden, cada uno con su tiempo máximo, y lo que devuelven se lee con
// tolerancia (saltos de línea dentro de textos, comas de más, JSON cortado al final).
const CF_WRITERS = [
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/openai/gpt-oss-120b",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
];
const WRITE_BUDGET_MS = 80000;   // la función entera tiene 150 s; la página espera 2 min
const WRITE_TRY_MS = 45000;

function cfReply(r: any): any {
  const v = r?.choices?.[0]?.message?.content ?? r?.response ?? r?.output_text;
  if (typeof v === "string") return v;
  if (v && typeof v === "object") return v;
  // Formato «Responses» (gpt-oss): output[].content[].text
  const parts = Array.isArray(r?.output) ? r.output.flatMap((o: any) => Array.isArray(o?.content) ? o.content : []) : [];
  const text = parts.filter((c: any) => typeof c?.text === "string" && c?.type !== "reasoning_text").map((c: any) => c.text).join("");
  return text || "";
}
// Lee el primer objeto JSON de un texto aunque venga con ```, con saltos de línea
// sin escapar dentro de las comillas, con comas de más o cortado al final.
function looseJson(input: unknown): any {
  if (input && typeof input === "object") return input;
  let text = String(input ?? "").replace(/^\uFEFF/, "");
  text = text.replace(/```(?:json)?/gi, "");
  const start = text.indexOf("{");
  if (start < 0) return null;
  text = text.slice(start);
  const end = text.lastIndexOf("}");
  try { if (end > 0) return JSON.parse(text.slice(0, end + 1)); } catch { /* se repara abajo */ }
  let out = "", inString = false, escaped = false;
  const stack: string[] = [];
  for (const ch of text) {
    if (inString) {
      if (escaped) { out += ch; escaped = false; continue; }
      if (ch === "\\") { out += ch; escaped = true; continue; }
      if (ch === '"') { inString = false; out += ch; continue; }
      if (ch === "\n") { out += "\\n"; continue; }
      if (ch === "\r") continue;
      if (ch === "\t") { out += " "; continue; }
      if (ch < " ") continue;
      out += ch; continue;
    }
    if (ch === '"') { inString = true; out += ch; continue; }
    if (ch === "{" || ch === "[") { stack.push(ch === "{" ? "}" : "]"); out += ch; continue; }
    if (ch === "}" || ch === "]") {
      out = out.replace(/,\s*$/, "");
      if (stack.length && stack[stack.length - 1] === ch) stack.pop();
      out += ch;
      if (!stack.length) break;
      continue;
    }
    out += ch;
  }
  if (escaped) out = out.slice(0, -1);
  if (inString) out += '"';
  // Cortado: se quita la última clave sin valor y se cierran llaves y corchetes.
  out = out.replace(/,\s*"[^"]*"\s*:?\s*$/, "").replace(/[,:]\s*$/, "");
  while (stack.length) out += stack.pop();
  try { return JSON.parse(out); } catch { return null; }
}
const str = (v: unknown, max: number) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "")
  .replace(/\r/g, "").replace(/\\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max).trim();
// Como mucho `max` hashtags (siempre #CAMSports) y sin repetir.
function tidyTags(text: string, max: number): string {
  const seen = new Set<string>();
  const tags: string[] = [];
  const body = text.replace(/#[\p{L}\p{N}_]+/gu, (tag) => {
    const key = tag.toLowerCase();
    if (!seen.has(key)) { seen.add(key); tags.push(tag); }
    return "";
  }).replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const keep = tags.filter((t) => t.toLowerCase() !== "#camsports").slice(0, max - 1);
  return `${body}\n\n${[...keep, "#CAMSports"].join(" ")}`.trim();
}
// Deja el paquete como lo espera la página, venga del modelo que venga.
function tidyPackage(o: any, ranking: boolean): any {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const out: Json = {};
  out.kind = ranking ? "power_rankings" : (o.kind === "noticia" || o.kind === "opinion" ? o.kind : "opinion");
  for (const [k, max] of [["sport", 20], ["category", 40], ["edition", 40], ["kicker", 60], ["title", 140], ["summary", 300], ["pregunta", 120], ["escena", 400]] as const) {
    const v = str(o[k], max).replace(/\n+/g, " ");
    if (v) out[k] = v;
  }
  if (!out.title) return null;
  out.x = str(o.x, 260).replace(/\s*\bX directo\b\.?/gi, "").replace(/\s*#CAMSports\b/gi, "").trim();
  out.instagram = tidyTags(str(o.instagram, 1400), 6);
  out.tiktok = tidyTags(str(o.tiktok, 700), 5);
  if (!str(o.x, 10)) delete out.x;
  if (!str(o.instagram, 10)) delete out.instagram;
  if (!str(o.tiktok, 10)) delete out.tiktok;
  const falta = str(o.falta, 240);
  out.falta = falta.includes("?") ? falta : null;
  if (ranking) {
    const teams = (Array.isArray(o.teams) ? o.teams : []).slice(0, 10).map((t: any) => t && typeof t === "object"
      ? { id: str(t.id, 20), frase: str(t.frase, 160).replace(/\n+/g, " "), texto: str(t.texto ?? t.frase, 4000) }
      : null).filter((t: any) => t && t.id);
    if (!teams.length) return null;
    out.teams = teams;
    out.intro = str(o.intro, 3000);
  } else {
    let body: any[] = Array.isArray(o.body) ? o.body : typeof o.body === "string" ? o.body.split(/\n\s*\n/) : [];
    body = body.map((b) => typeof b === "string"
      ? { tipo: /^##\s+/.test(b.trim()) ? "subtitulo" : "parrafo", texto: str(b.replace(/^\s*##\s+/, ""), 6000) }
      : { tipo: b?.tipo === "subtitulo" ? "subtitulo" : "parrafo", texto: str(b?.texto, 6000) })
      .flatMap((b) => b.tipo === "parrafo" ? b.texto.split(/\n\s*\n/).map((t: string) => ({ tipo: "parrafo", texto: t.trim() })) : [b])
      .filter((b) => b.texto);
    if (!body.length) return null;
    out.body = body;
    out.puntos = (Array.isArray(o.puntos) ? o.puntos : []).map((p: unknown) => str(p, 160).replace(/\n+/g, " ")).filter(Boolean).slice(0, 4);
  }
  return out;
}
function freePrompt(ctx: Json, ranking: boolean, champions: boolean): string {
  const literal = ctx.modo === "literal";
  const lines: (string | null)[] = [
    "Eres la mesa de redacción de CAM Sports, una web deportiva en español con tono sereno, cercano y con criterio.",
    "Un administrador te dice —a veces dictado por voz, con muletillas— qué quiere publicar. Tú lo conviertes en una publicación lista para revisar.",
    "Reglas:",
    "- Escribe en español natural de México, claro y sin relleno. Respeta la opinión y la voz del administrador: ordena, corrige y pule, pero no cambies lo que piensa.",
    "- No inventes datos: ni marcadores, ni estadísticas, ni lesiones, ni fichajes, ni declaraciones que el administrador no haya dicho. Si no lo dijo, no lo pongas.",
    literal
      ? "- MODO LITERAL: el texto de la nota son las palabras exactas del administrador, en su orden; solo separa párrafos, quita muletillas del dictado («eh», «este…») y pon la puntuación que falte. El título, la entradilla, las ideas y los textos de redes sí los escribes tú."
      : "- MODO NOTA: redacta una nota con el estilo de CAM Sports: un primer párrafo que enganche y diga lo esencial, párrafos cortos y claros, subtítulos solo si ayudan, y un cierre con criterio. Conserva la opinión, el tono y todos los datos del administrador; mejora la forma, no el fondo.",
    "- Redes: Instagram y TikTok empiezan con un gancho y terminan con 3 a 5 hashtags (siempre #CAMSports), nunca más. Máximo 2 emojis. Nada de avisos sobre automatización ni de decir que lo escribió una IA.",
    `- Hoy es ${ctx.hoy} (hora de Toronto). Firma: ${ctx.autor || "el administrador"}.`,
  ];
  if (ranking) {
    lines.push(
      "- Es un Power Ranking: necesitas los 10 puestos en orden. En cada equipo usa el id exacto de la lista. Si dice «igual que la semana pasada», usa el ranking vigente. Si falta un puesto o no reconoces un equipo, pon UNA pregunta en «falta» y devuelve lo que sí tengas. Si no dice la semana, deja «edition» vacío. En la frase y el texto de cada equipo usa solo lo que dijo el administrador de ese equipo (ordenado y bien escrito); si no dijo nada, una frase corta y neutra sobre su puesto, sin inventar datos.",
      "",
      champions
        ? `Clubes de la Champions 2026/27 (id = nombre): ${ctx.champions_clubs}\nRanking vigente (${ctx.champions_edition}): ${ctx.champions_ranking}`
        : `Equipos de la NFL (id = nombre): ${ctx.nfl_teams}\nRanking vigente (${ctx.nfl_edition}): ${ctx.nfl_ranking}`,
      "",
      "Responde SOLO con un objeto JSON válido (nada antes ni después, sin ```), con esta forma:",
      `{"kind":"power_rankings","sport":"${champions ? "champions" : "nfl"}","edition":"Semana 14, o vacío","kicker":"Power Rankings ${champions ? "Champions" : "NFL"}","title":"titular","summary":"1 o 2 frases, máximo 220 caracteres","intro":"párrafo breve de entrada, o vacío","teams":[{"id":"id exacto","frase":"una frase para la foto, máximo 110 caracteres","texto":"párrafo de la nota sobre ese equipo, con lo que dijo el administrador"}],"pregunta":"pregunta de cierre, máximo 80 caracteres","escena":"in English, one short sentence: a flat symbolic icon made of simple objects, no people, names, logos or text","x":"post para X: una o dos frases, sin enlace, máximo 200 caracteres","instagram":"pie de Instagram: gancho, 2 a 4 frases cortas, invitación a entrar a CAM Sports y hashtags","tiktok":"texto corto de TikTok con gancho y hashtags","falta":""}`,
    );
  } else {
    lines.push(
      "- Si habla en primera persona y argumenta, es «opinion»; si informa de algo, es «noticia».",
      ctx.tipo === "noticia" || ctx.tipo === "opinion" ? `- El administrador eligió el tipo: ${ctx.tipo}.` : null,
      "",
      "Responde SOLO con un objeto JSON válido (nada antes ni después, sin ```), con esta forma:",
      `{"kind":"opinion o noticia","sport":"nfl, futbol, colegial, ciclismo o tenis","category":"NFL, Fútbol, Fútbol Americano Colegial, Básquetbol, Tenis, Ciclismo o Picks","kicker":"antetítulo de 2 a 4 palabras","title":"titular de 5 a 110 caracteres","summary":"entradilla de 1 o 2 frases, máximo 220 caracteres","body":[{"tipo":"parrafo","texto":"…"},{"tipo":"parrafo","texto":"…"}],"puntos":["3 o 4 ideas clave, máximo 120 caracteres cada una"],"pregunta":"pregunta de cierre, máximo 80 caracteres","escena":"in English, one short sentence: a flat symbolic icon made of simple objects, no people, names, logos or text","x":"post para X: una o dos frases, sin enlace, máximo 200 caracteres","instagram":"pie de Instagram: gancho, 2 a 4 frases cortas, invitación a entrar a CAM Sports y hashtags","tiktok":"texto corto de TikTok con gancho y hashtags","falta":""}`,
    );
  }
  lines.push("«falta» va vacío salvo que falte algo imprescindible. Dentro de los textos escribe los saltos de línea como \\n.");
  return lines.filter((l) => l !== null).join("\n");
}
async function prepararGratis(cf: { account: string; token: string }, ctx: Json, texto: string) {
  const tipo = String(ctx.tipo ?? "");
  const ranking = tipo.startsWith("power_rankings") || (!tipo && /power\s*rank|ranking/i.test(texto));
  const champions = tipo === "power_rankings_champions" || (!tipo.startsWith("power_rankings") && /champions|champ/i.test(texto));
  const messages = [
    { role: "system", content: freePrompt(ctx, ranking, champions) },
    { role: "user", content: `Esto es lo que quiero publicar:\n\n${texto}` },
  ];
  const started = Date.now();
  const tried: Json[] = [];
  for (const model of CF_WRITERS) {
    const left = WRITE_BUDGET_MS - (Date.now() - started);
    if (left < 10000) break;
    const t0 = Date.now();
    try {
      const r = await cfRun(cf, model, { messages, max_tokens: ranking ? 3500 : 2500, temperature: 0.4 }, Math.min(WRITE_TRY_MS, left));
      const out = tidyPackage(looseJson(cfReply(r)), ranking);
      tried.push({ model, ms: Date.now() - t0, ok: Boolean(out), fin: r?.choices?.[0]?.finish_reason ?? null, neuronas: Math.round(r?.usage?.neurons ?? 0) });
      if (out) {
        console.log("cam-redaccion escritura", JSON.stringify({ tried }));
        if (champions && ranking && !out.sport) out.sport = "champions";
        return { ok: true, modelo: model, paquete: out };
      }
    } catch (e) {
      tried.push({ model, ms: Date.now() - t0, ok: false, error: (e as any)?.raw ?? (e as Error)?.message });
      if (e instanceof Problem && (e.status === 429 || e.status === 409)) {
        console.error("cam-redaccion escritura", JSON.stringify({ tried }));
        throw e;
      }
    }
  }
  console.error("cam-redaccion escritura", JSON.stringify({ tried }));
  const err = new Problem("La escritura gratis no respondió a tiempo. Inténtalo otra vez.", 502);
  (err as any).respaldo = true;
  throw err;
}
// Bases de estilo: se descargan una vez por instancia.
const baseCache = new Map<string, Blob>();
async function baseImage(name: string): Promise<Blob | null> {
  const hit = baseCache.get(name);
  if (hit) return hit;
  for (const root of BASE_URLS) {
    try {
      const res = await fetch(root + name);
      if (!res.ok) continue;
      const blob = new Blob([await res.arrayBuffer()], { type: "image/jpeg" });
      if (blob.size < 2000) continue;
      baseCache.set(name, blob);
      return blob;
    } catch { /* siguiente */ }
  }
  return null;
}
function iconPrompt(escena: string, conBase: boolean): string {
  return [
    conBase
      ? "Image 0 and image 1 are icons from the CAM Sports Instagram. Draw a new icon in exactly the same style:"
      : "An icon for the CAM Sports Instagram:",
    `flat vector pictogram with only two colors, warm golden yellow (${ICON_GOLD}) shapes on a plain solid deep navy (${ICON_NAVY}) background.`,
    "Bold, simple, chunky silhouettes; no outlines, no gradients, no shadows, no texture, no 3D.",
    `The subject, centered with generous navy margins: ${escena}.`,
    "No words, letters, logos, team colors or recognizable people.",
  ].join(" ");
}
function dataUrl(b64: string): string {
  const mime = b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${b64}`;
}
async function paintIcon(cf: { account: string; token: string }, escena: string): Promise<string> {
  const refs = (await Promise.all(ICON_REFS.map(baseImage))).filter(Boolean) as Blob[];
  const form = new FormData();
  form.append("prompt", iconPrompt(escena, refs.length > 0));
  refs.forEach((blob, i) => form.append(`input_image_${i}`, blob, `icono-${i}.jpg`));
  form.append("width", "1024");
  form.append("height", "1024");
  form.append("seed", String(Math.floor(Math.random() * 2_000_000_000)));
  const r = await cfRun(cf, CF_IMAGE_MODEL, form);
  const image = r?.image ?? r?.result?.image;
  if (typeof image !== "string" || image.length < 1000) throw new Problem("No llegó el icono.", 502);
  return dataUrl(image);
}
async function ilustrar(args: Json) {
  const cf = await cloudflare();
  if (!cf) throw new Problem("Todavía no está conectada la cuenta de Cloudflare (gratis).", 409);
  const sport = args.sport === "futbol" || args.sport === "champions" ? "futbol" : args.sport === "nfl" ? "nfl" : "general";
  let escena = String(args.escena ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 400);
  if (escena.length < 12) escena = SCENES[sport];
  let url = "", modelo = CF_IMAGE_MODEL;
  try {
    url = await paintIcon(cf, escena);
  } catch (why) {
    if (why instanceof Problem && (why.status === 429 || why.status === 409)) throw why;
    console.error("cam-redaccion flux-2", (why as Error)?.message ?? why);
    // Respaldo: FLUX.1 schnell, solo con texto.
    const r = await cfRun(cf, CF_IMAGE_FALLBACK, { prompt: iconPrompt(escena, false), steps: 8, seed: Math.floor(Math.random() * 2_000_000_000) });
    if (typeof r?.image !== "string" || r.image.length < 1000) throw new Problem("No llegó el icono. Prueba con «Otro icono».", 502);
    url = dataUrl(r.image); modelo = CF_IMAGE_FALLBACK;
  }
  return { ok: true, modelo, escena, estilo: "icono", fondo: ICON_NAVY, icono: url, wide: url, tall: url };
}

// ── Mejorar texto ─────────────────────────────────────────────────────────
const MEJORAR: Record<string, { max: number; rule: string }> = {
  nota: { max: 12000, rule: "Es el texto de una nota u opinión para la web. Corrige ortografía, acentos y puntuación, ordena las ideas y hazlo más claro y fluido, con párrafos cortos. Conserva los párrafos (separados por una línea en blanco) y los subtítulos que empiezan por «## »." },
  instagram: { max: 1500, rule: "Es el pie de una publicación de Instagram. Empieza con un gancho, frases cortas, una llamada a entrar a CAM Sports y los hashtags al final (siempre #CAMSports). Máximo 1200 caracteres y 2 emojis." },
  tiktok: { max: 800, rule: "Es el texto de un TikTok: corto y directo, con gancho y 3–5 hashtags al final (siempre #CAMSports). Máximo 500 caracteres y 2 emojis." },
  twitter: { max: 400, rule: "Es un post de X. Directo, con gancho, máximo 220 caracteres sin contar «{enlace}». Si el texto trae «{enlace}», déjalo tal cual al final en su propia línea." },
  frase: { max: 300, rule: "Es una frase corta para una foto del carrusel. Máximo 110 caracteres." },
};
async function mejorar(args: Json) {
  const para = MEJORAR[String(args.para)] ? String(args.para) : "nota";
  const spec = MEJORAR[para];
  const texto = String(args.texto ?? "").replace(/\r/g, "").trim();
  if (texto.length < 4) throw new Problem("Escribe algo para mejorarlo.");
  if (texto.length > spec.max) throw new Problem("El texto es demasiado largo para mejorarlo de una vez.");
  const system = [
    "Eres editor de CAM Sports, una web deportiva en español de México con tono sereno, cercano y con criterio.",
    "Mejoras textos que escribió (o dictó) un administrador. " + spec.rule,
    "Reglas: no cambies lo que piensa ni los datos; no inventes marcadores, estadísticas, nombres ni declaraciones; no añadas avisos ni digas que es IA.",
    "Responde SOLO con el texto mejorado, sin comillas, sin títulos y sin explicaciones.",
  ].join("\n");
  const user = `Texto:\n\n${texto}`;
  let out = "";
  const key = await secret("cam_anthropic_api_key");
  if (key) {
    for (const model of MODELS) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 3000, system, messages: [{ role: "user", content: user }] }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { out = (data?.content ?? []).filter((c: Json) => c.type === "text").map((c: Json) => c.text).join(""); break; }
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 529) break;
    }
  }
  if (!out) {
    const cf = await cloudflare();
    if (!cf) throw new Problem("Para mejorar textos hace falta conectar Cloudflare (gratis) en Conexiones.", 409);
    // Los mismos modelos gratis que la escritura, cada uno con su tiempo máximo.
    const started = Date.now();
    const tried: Json[] = [];
    for (const model of CF_WRITERS) {
      const left = WRITE_BUDGET_MS - (Date.now() - started);
      if (left < 10000) break;
      const t0 = Date.now();
      try {
        const r = await cfRun(cf, model, {
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          max_tokens: para === "nota" ? 3500 : 1200, temperature: 0.4,
        }, Math.min(WRITE_TRY_MS, left));
        const v = cfReply(r);
        out = typeof v === "string" ? v.trim() : "";
        tried.push({ model, ms: Date.now() - t0, ok: out.length >= 3 });
        if (out.length >= 3) break;
      } catch (e) {
        tried.push({ model, ms: Date.now() - t0, ok: false, error: (e as any)?.raw ?? (e as Error)?.message });
        if (e instanceof Problem && (e.status === 429 || e.status === 409)) throw e;
      }
    }
    if (out.length < 3) console.error("cam-redaccion mejorar", JSON.stringify({ tried }));
  }
  out = out.replace(/\r/g, "").trim()
    .replace(/^(?:aquí (?:tienes|está)[^\n]*:|texto mejorado:)\s*/i, "")
    .replace(/^["«“]([\s\S]*)["»”]$/, "$1").trim();
  if (out.length < 3) throw new Problem("No salió el texto mejorado. Inténtalo otra vez.", 502);
  if (para === "twitter" && texto.includes("{enlace}") && !out.includes("{enlace}")) out = out.replace(/\s*$/, "") + "\n\n{enlace}";
  return { ok: true, para, texto: out.slice(0, spec.max) };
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
  if (origin && !ORIGINS.has(origin)) return respond({ error: "Origen no permitido." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return respond({ error: "Usa POST." }, 405);
  try {
    if (!SUPABASE_URL || !PUBLIC_KEY || !SECRET_KEY) throw new Problem("La función no está configurada.", 500);
    const args = await req.json().catch(() => null) as Json | null;
    if (!args || typeof args !== "object") throw new Problem("Solicitud no válida.");
    const who = await editor(req);
    if (args.accion === "preparar") return respond(await preparar(args, who));
    if (args.accion === "ilustrar") return respond(await ilustrar(args));
    if (args.accion === "mejorar") return respond(await mejorar(args));
    if (args.accion === "conectar") return respond(await conectar(args));
    throw new Problem("Acción desconocida.");
  } catch (e) {
    const status = e instanceof Problem ? e.status : 500;
    const message = e instanceof Problem ? e.message : "Algo falló en la Redacción. Inténtalo de nuevo.";
    if (!(e instanceof Problem)) console.error("cam-redaccion", e);
    return respond({ ok: false, error: message, ...((e as any)?.respaldo ? { respaldo: true } : {}) }, status);
  }
});
