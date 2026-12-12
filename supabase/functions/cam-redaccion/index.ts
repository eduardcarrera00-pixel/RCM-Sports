// CAM SPORTS · Redacción (Edge Function `cam-redaccion`, 9 dic 2026).
//
// Lo usa la página redaccion/ (solo los administradores de la tabla `editors`).
//
//  · preparar  → convierte lo que el administrador dijo o escribió en un paquete:
//                tipo, título, resumen, texto de la nota, frases para el carrusel y
//                textos para X, Instagram y TikTok. No publica nada: la página
//                enseña la vista previa y publica con cam_redaccion_publicar().
//                Escribe Claude si su clave está conectada (de pago, opcional); si no,
//                el modelo abierto Llama 3.3 70B de Cloudflare Workers AI (gratis).
//                modo «nota» (por defecto): la redacta como nota periodística de CAM
//                Sports; modo «literal»: respeta las palabras del administrador.
//  · ilustrar  → pinta una ilustración al óleo para la portada con FLUX.1 schnell
//                de Cloudflare Workers AI (gratis: 10.000 «neuronas» al día, ≈100
//                imágenes). Sin personas reconocibles, sin logos y sin texto.
//                Devuelve la imagen en base64; no guarda nada.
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
// Cloudflare Workers AI (plan gratis, sin tarjeta).
const CF_TEXT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const CF_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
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
      escena: { type: "string", description: "En inglés, 1–2 frases: una escena tranquila y genérica para una ilustración al óleo de la portada (estadio, campo, balón, afición en silueta lejana, ciudad de noche…). Sin personas reconocibles, sin nombres, sin logos ni texto." },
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

// ── Gratis con Cloudflare Workers AI: escritura e ilustración al óleo ─────
const SCENES: Record<string, string> = {
  nfl: "an American football stadium at dusk seen from high in the stands, an empty green field with white yard lines, soft mist and distant floodlights",
  futbol: "a football (soccer) stadium at dusk seen from the stands, an empty pitch with a ball resting near the centre circle, soft mist and distant floodlights",
  general: "an empty sports stadium at dusk, soft mist over the field and warm distant lights",
};
// Cuenta de Cloudflare guardada como «accountId:token».
async function cloudflare(): Promise<{ account: string; token: string } | null> {
  const raw = await secret("cam_cloudflare_ai");
  const at = raw ? raw.indexOf(":") : -1;
  return raw && at > 0 ? { account: raw.slice(0, at), token: raw.slice(at + 1) } : null;
}
async function cfRun(cf: { account: string; token: string }, model: string, body: Json): Promise<any> {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cf.account}/ai/run/${model}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cf.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data?.success !== false) return data?.result ?? data;
  const msg = String(data?.errors?.[0]?.message ?? res.status);
  if (res.status === 429 || /neuron|free allocation|daily/i.test(msg)) {
    throw new Problem("Se acabó el cupo gratis de hoy en Cloudflare (se renueva cada día a las 7 de la noche, hora de Toronto; 8 en verano). Mientras, puedes publicar con las plantillas.", 429);
  }
  if (res.status === 401 || res.status === 403) throw new Problem("Cloudflare ya no acepta el token. Vuelve a conectarlo en Conexiones.", 409);
  const err = new Problem(`Cloudflare no respondió bien (${msg.slice(0, 140)}).`, 502);
  (err as any).raw = msg;
  throw err;
}
function firstJson(text: string): any {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}
// Llama 3.3 70B en modo JSON con el mismo esquema que Claude; si el modelo no
// cumple el esquema, se repite pidiendo el JSON en texto.
async function prepararGratis(cf: { account: string; token: string }, ctx: Json, texto: string) {
  const schema = JSON.parse(JSON.stringify(PACKAGE_TOOL.input_schema));
  schema.properties.falta = { type: "string", description: "Una sola pregunta si falta algo imprescindible; vacío si no falta nada." };
  const messages = [
    { role: "system", content: systemPrompt(ctx) + "\n\nResponde únicamente con el objeto JSON de la publicación." },
    { role: "user", content: `Esto es lo que quiero publicar:\n\n${texto}` },
  ];
  let out: any = null;
  try {
    const r = await cfRun(cf, CF_TEXT_MODEL, { messages, max_tokens: 4096, temperature: 0.4, response_format: { type: "json_schema", json_schema: schema } });
    out = typeof r?.response === "string" ? firstJson(r.response) : r?.response;
  } catch (e) {
    if (e instanceof Problem && e.status !== 502) throw e;
  }
  if (!out || typeof out !== "object") {
    const keys = Object.keys(schema.properties).join(", ");
    const r = await cfRun(cf, CF_TEXT_MODEL, {
      messages: [messages[0], { role: "user", content: `${messages[1].content}\n\nDevuelve SOLO un objeto JSON válido con estas claves: ${keys}.` }],
      max_tokens: 4096, temperature: 0.4,
    });
    out = typeof r?.response === "string" ? firstJson(r.response) : r?.response;
  }
  if (!out || typeof out !== "object" || !out.title) throw new Problem("La escritura gratis no devolvió la publicación. Inténtalo otra vez.", 502);
  if (out.falta === "") out.falta = null;
  return { ok: true, modelo: CF_TEXT_MODEL, paquete: out };
}
function imagePrompt(escena: string): string {
  return [
    `Classical oil painting, visible brushstrokes, 19th-century landscape style: ${escena}.`,
    "Deep night blue and slate palette with warm cream highlights and soft gold light, gentle evening mist, serene and calm mood.",
    "Wide, quiet composition with open sky. Pure painting: no lettering, no signs, no logos, no flags. Any people are tiny distant silhouettes seen from behind.",
  ].join(" ");
}
async function ilustrar(args: Json) {
  const cf = await cloudflare();
  if (!cf) throw new Problem("Todavía no está conectada la cuenta de Cloudflare (gratis).", 409);
  const sport = args.sport === "futbol" || args.sport === "champions" ? "futbol" : args.sport === "nfl" ? "nfl" : "general";
  let escena = String(args.escena ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 400);
  if (escena.length < 12) escena = SCENES[sport];
  const r = await cfRun(cf, CF_IMAGE_MODEL, { prompt: imagePrompt(escena), steps: 8, seed: Math.floor(Math.random() * 2_000_000_000) });
  const image = r?.image;
  if (typeof image !== "string" || image.length < 1000) throw new Problem("No llegó la ilustración. Prueba con «Otra ilustración».", 502);
  const url = `data:image/jpeg;base64,${image}`;
  return { ok: true, modelo: CF_IMAGE_MODEL, escena, wide: url, tall: url };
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
    if (args.accion === "conectar") return respond(await conectar(args));
    throw new Problem("Acción desconocida.");
  } catch (e) {
    const status = e instanceof Problem ? e.status : 500;
    const message = e instanceof Problem ? e.message : "Algo falló en la Redacción. Inténtalo de nuevo.";
    if (!(e instanceof Problem)) console.error("cam-redaccion", e);
    return respond({ ok: false, error: message }, status);
  }
});
