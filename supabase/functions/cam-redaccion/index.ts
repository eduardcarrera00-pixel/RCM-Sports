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
//                Ideas del carrusel (14 dic): hasta 6, sacadas del texto (ideasFor).
//                Sin límite de texto (14 dic): nada de lo que dice el admin se corta;
//                más de MODEL_MAX caracteres lo prepara la página con su texto tal cual.
//  · ilustrar  → dibuja el icono de la publicación con FLUX.2 [klein] 4B de
//                Cloudflare Workers AI (gratis: 10.000 «neuronas» al día) con el
//                estilo de los iconos del Instagram de CAM Sports (dorado plano sobre
//                azul marino; referencias en assets/redaccion-base/). Uno cuadrado
//                de 1024 px, ≈115 neuronas. Si FLUX.2 falla, FLUX.1 schnell sin base.
//                Sin personas reconocibles, sin logos y sin texto. Devuelve base64.
//  · mejorar   → «Mejorar texto» (12 dic): pule un texto que escribió el admin (la
//                nota o el texto de una red) sin cambiar lo que dice; devuelve el
//                texto nuevo para que la página lo enseñe al lado del original.
//  · Estilo (13 dic): el de CAM Sports (para todos) y el de cada admin, guardados en
//                cam_redaccion.estilos desde la página; entran en lo que se pide a los
//                modelos al preparar y al mejorar, sin poder saltarse «no inventes».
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
// Una por deporte y con un solo objeto (21 dic): con el podio y la «caída» del Instagram, el
// modelo copiaba el balón de americano o la escena entera en vez de solo el estilo.
type IconSport = "nfl" | "futbol" | "tenis" | "ciclismo" | "basquet" | "general";
const ICON_REFS: Record<IconSport, string[]> = {
  nfl: ["icono-nfl-solo.jpg"], futbol: ["icono-balon-solo.jpg"], tenis: ["icono-tenis.jpg"],
  ciclismo: ["icono-ciclismo.jpg"], basquet: ["icono-basquet.jpg"], general: ["icono-medalla.jpg"],
};
const ICON_NAVY = "#021B43", ICON_GOLD = "#FABC55";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Lo más largo que se manda a los modelos de una vez (≈25.000 palabras; todos leen más
// de 100.000 tokens). Más largo, la página prepara con el texto del admin sin modelo.
const MODEL_MAX = 150000;
const LONG = 200000; // textos del modelo: sin tope práctico (14 dic, «que no haya límite»)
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
// La portada (24 dic): la página dibuja una escena del mundo de CAM Sports con los nombres de
// la nota. El título manda; esto ayuda cuando el título no dice claro de qué va.
const SCENES_COVER: Record<string, string> = {
  trono: "alguien domina o manda", campeon: "ganó un título", caida: "crisis, derrota o descenso", ascenso: "mejora, remonta o ilusiona",
  balanza: "debate o comparación: quién merece más", duelo: "dos frente a frente", viaje: "fichaje, llegada o cambio de equipo", herida: "lesión",
  juicio: "arbitraje, VAR o sanción", record: "una cifra o marca histórica", estadio: "el estadio, la afición o la ciudad", oraculo: "pregunta o pronóstico",
  cuesta: "un reto o una racha difícil", despedida: "adiós o retiro", dinero: "contratos o dinero", calendario: "los partidos que vienen", anfora: "un perfil, o nada de lo anterior",
};
const COVER_GUIDE = `«portada» es el dibujo que acompaña al título. «escena» es UNA de estas palabras: ${Object.entries(SCENES_COVER).map(([k, v]) => `${k} (${v})`).join("; ")}. «heroe» es de quién habla el título (equipo, jugador o posición), en 1 o 2 palabras. «otros» son hasta 3 rivales o compañeros que la nota nombra, o vacío. Usa solo nombres que dijo el administrador`;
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
      puntos: { type: "array", items: { type: "string" }, description: "Solo noticia/opinion: las ideas clave del texto del administrador para el carrusel, una por foto, en el orden de la nota (cuántas: lo dicen las reglas; nunca más de 6). Máx. 120 caracteres cada una." },
      pregunta: { type: "string", description: "Pregunta de cierre para la última foto, máx. 80 caracteres." },
      portada: {
        type: "object", description: "Solo noticia/opinion. " + COVER_GUIDE + ".",
        properties: { escena: { type: "string", enum: Object.keys(SCENES_COVER) }, heroe: { type: "string" }, otros: { type: "array", items: { type: "string" } } },
        required: ["escena", "heroe"],
      },
      x: { type: "string", description: "Texto para X sin el enlace, máx. 200 caracteres." },
      instagram: { type: "string", description: "Pie para Instagram: gancho, 2–4 frases cortas, llamada a entrar a CAM Sports y 5 hashtags. Máx. 1200 caracteres." },
      tiktok: { type: "string", description: "Texto para TikTok: corto, gancho y 5 hashtags. Máx. 600 caracteres." },
    },
    required: ["kind", "title", "summary", "pregunta", "x", "instagram", "tiktok"],
  },
};

// 31 dic, Eduard: «quita CAM Sports e intenta poner algo que atraiga a gente». Instagram y
// TikTok solo aceptan cinco por publicación.
const TAG_RULE = "Hashtags: cinco como mucho, los que la gente sigue y busca sobre ESTE tema: el equipo o los equipos, el jugador del que se habla, la competición (#PremierLeague, #LigaMX, #NFL…) y el deporte (#Futbol, #NFLMexico, #FutbolAmericano…). Sin acentos. Nunca #CAMSports, ni genéricos como #fyp, #viral, #parati o #deportes, ni equipos o jugadores que no salgan en el texto.";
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
    ideasRule(String(ctx.texto ?? "")),
    "- Textos de redes: X directo (sin enlace, se añade solo); Instagram y TikTok con un gancho al inicio y hashtags al final. Sin emojis en exceso (máx. 2).",
    `- ${TAG_RULE}`,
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
    styleBlock(ctx),
  ].join("\n").trimEnd();
}

// ── Estilo de escritura (13 dic) ─────────────────────────────────────────────
// Lo escriben los admins en la página: instrucciones («frases cortas, tutea al lector»)
// o una nota suya de ejemplo. Si falla la lectura, se escribe sin estilo.
async function estiloDe(user: string): Promise<Json> {
  try {
    const r = await rest("rpc/cam_redaccion_estilo_para", { secret: true, body: { p_user: user } });
    return { estilo_casa: cleanStyle(r?.casa), estilo_mio: cleanStyle(r?.mio), estilo_nombre: String(r?.nombre ?? "").slice(0, 40) };
  } catch (e) {
    console.error("cam-redaccion estilo", (e as Error)?.message ?? e);
    return {};
  }
}
function cleanStyle(v: unknown): string {
  return String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\"{3,}/g, '"').trim().slice(0, 2000);
}
function styleBlock(ctx: Json): string {
  const casa = cleanStyle(ctx.estilo_casa), mio = cleanStyle(ctx.estilo_mio);
  if (!casa && !mio) return "";
  return [
    "",
    "Estilo de escritura que pidieron los administradores. Síguelo en la forma: tono, largo de las frases, palabras que usan, cómo empieza y cómo cierra. Si trae una nota de ejemplo, imita cómo está escrita, pero no copies sus datos, nombres ni cifras. Las frases fijas que vengan entre comillas sí las puedes usar tal cual.",
    "El estilo nunca te permite inventar datos, alargar la nota ni saltarte las reglas de arriba: si choca con ellas, mandan las reglas." +
      (ctx.modo === "literal" ? " En modo literal, el texto de la nota no se toca: el estilo es para el título, la entradilla, las ideas y las redes." : ""),
    casa ? `Estilo de CAM Sports:\n\"\"\"\n${casa}\n\"\"\"` : "",
    mio ? `Estilo de ${ctx.estilo_nombre || "quien firma"}${casa ? " (si choca con el de CAM Sports, manda este)" : ""}:\n\"\"\"\n${mio}\n\"\"\"` : "",
  ].filter((l, i) => i === 0 || l).join("\n");
}
// Frases cortas que el estilo pone entre comillas («Nos leemos en la próxima»): se pueden
// usar tal cual, así que sus nombres y cifras no cuentan como inventados. Hasta 80
// caracteres: una nota de ejemplo pegada entre comillas no abre la puerta a sus datos.
function stylePhrases(ctx: Json): string[] {
  const text = `${ctx.estilo_casa ?? ""}\n${ctx.estilo_mio ?? ""}`;
  return [...text.matchAll(/«([^»\n]{2,80})»|“([^”\n]{2,80})”|"([^"\n]{2,80})"/g)].map((m) => (m[1] ?? m[2] ?? m[3]).trim()).filter(Boolean);
}
// Cierres fijos del estilo («En Instagram y TikTok cerramos con «…»»). En la prueba real
// del 13 dic Mistral los ponía unas veces sí y otras no (Instagram sí, TikTok no): si
// faltan, se añaden. Dónde: las redes o la nota que nombre esa frase del estilo; si no
// nombra ninguna, Instagram y TikTok. Si el estilo propio tiene cierre para una red,
// manda sobre el de CAM Sports.
const CIERRE_EN: Record<string, RegExp> = {
  instagram: /instagram|\big\b/, tiktok: /tik ?tok/, x: /\bx\b|twitter|tuit/, nota: /\bnotas?\b|\bweb\b|articulo/,
};
function closingsOf(ctx: Json): { frase: string; donde: string[] }[] {
  const out: { frase: string; donde: string[] }[] = [];
  const taken = new Set<string>();
  for (const raw of [ctx.estilo_mio, ctx.estilo_casa]) {
    const mine: string[] = [];
    for (const sentence of cleanStyle(raw).split(/(?<=[.!?…])\s+|\n+/)) {
      if (!/cierr|cerr|termin|acab|despid|desped|firm/.test(norm(sentence))) continue;
      const m = sentence.match(/«([^»\n]{2,80})»|“([^”\n]{2,80})”|"([^"\n]{2,80})"/);
      if (!m) continue;
      const rest = norm(sentence.replace(m[0], " "));
      let donde = Object.keys(CIERRE_EN).filter((k) => CIERRE_EN[k].test(rest));
      if (!donde.length) donde = ["instagram", "tiktok"];
      donde = donde.filter((d) => !taken.has(d));
      if (donde.length) { out.push({ frase: (m[1] ?? m[2] ?? m[3]).trim(), donde }); mine.push(...donde); }
    }
    mine.forEach((d) => taken.add(d));
  }
  return out;
}
// Pone la frase antes de los hashtags del final (o antes de «{enlace}»), si no está ya.
function withClosing(text: string, frase: string): string {
  if (!frase || norm(text).includes(norm(frase))) return text;
  const tail = text.match(/(\s*\n\s*\{enlace\}\s*|\s*\n(?:\s*#[\p{L}\p{N}_]+)+\s*)$/u);
  const head = (tail ? text.slice(0, tail.index) : text).replace(/\s+$/, "");
  return `${head}\n${frase}${tail ? tail[0] : ""}`.trim();
}
function applyClosings(o: any, closings: { frase: string; donde: string[] }[], literal: boolean) {
  if (!o || typeof o !== "object") return;
  for (const { frase, donde } of closings) {
    for (const k of ["instagram", "tiktok"]) if (donde.includes(k) && typeof o[k] === "string" && o[k]) o[k] = withClosing(o[k], frase);
    if (donde.includes("x") && typeof o.x === "string" && o.x && !norm(o.x).includes(norm(frase)) && o.x.length + frase.length < 230) o.x = `${o.x.trim()} ${frase}`;
    if (donde.includes("nota") && !literal && Array.isArray(o.body) && o.body.length && !o.body.some((b: any) => norm(b?.texto).includes(norm(frase)))) o.body.push({ tipo: "parrafo", texto: frase });
  }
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

async function preparar(args: Json, who: { id: string; name: string }) {
  const texto = String(args.texto ?? "").trim();
  if (texto.length < 8) throw new Problem("Cuéntame un poco más de lo que quieres publicar.");
  if (texto.length > MODEL_MAX) throw new Problem("El texto es más largo de lo que la redacción automática lee de una vez: la página lo prepara con tus palabras tal cual.", 413);
  const tipo = ["power_rankings_nfl", "power_rankings_champions", "noticia", "opinion"].includes(String(args.tipo)) ? String(args.tipo) : "";
  const autor = String(args.autor ?? who.name).slice(0, 80);
  const modo = args.modo === "literal" ? "literal" : "nota";
  const [key, ctx, estilo] = await Promise.all([secret("cam_anthropic_api_key"), context(tipo, autor, modo), estiloDe(who.id)]);
  Object.assign(ctx, estilo);
  if (!key) {
    const cf = await cloudflare();
    if (!cf) throw new Problem("Todavía no está conectada la escritura (Cloudflare o Claude).", 409);
    return await prepararGratis(cf, ctx, texto);
  }
  const body = {
    max_tokens: Math.min(32000, 6000 + Math.round(maxWords(texto) * 2)),
    system: systemPrompt({ ...ctx, texto }),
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
      if (Array.isArray(use.input.puntos)) use.input.puntos = tidyIdeas(use.input.puntos, ideasFor(texto));
      applyClosings(use.input, closingsOf(ctx), modo === "literal");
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
  tenis: "a tennis ball inside a laurel wreath with light rays",
  ciclismo: "a racing bicycle on a winners' podium",
  basquet: "a basketball inside a laurel wreath with light rays",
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
// Como mucho `max` hashtags, sin repetir y sin el de la marca (31 dic).
function tidyTags(text: string, max: number): string {
  const seen = new Set<string>();
  const tags: string[] = [];
  const body = text.replace(/#[\p{L}\p{N}_]+/gu, (tag) => {
    const key = tag.toLowerCase();
    if (!seen.has(key)) { seen.add(key); tags.push(tag); }
    return "";
  }).replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const keep = tags.filter((t) => !/^#cam_?sports$/i.test(t)).slice(0, max);
  return `${body}\n\n${keep.join(" ")}`.trim();
}
// El dibujo que propone el modelo: una escena de la lista y nombres cortos. Que los nombres
// estén en la nota lo comprueba la página (cam-redaccion-portadas.js).
function tidyCover(v: any): Json | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const escena = norm(v.escena).split(/[^a-z]+/)[0];
  if (!SCENES_COVER[escena]) return null;
  const name = (x: unknown) => str(x, 28).replace(/\n+/g, " ");
  return { escena, heroe: name(v.heroe), otros: (Array.isArray(v.otros) ? v.otros : []).map(name).filter(Boolean).slice(0, 3) };
}
// Deja el paquete como lo espera la página, venga del modelo que venga.
function tidyPackage(o: any, ranking: boolean): any {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const out: Json = {};
  out.kind = ranking ? "power_rankings" : (o.kind === "noticia" || o.kind === "opinion" ? o.kind : "opinion");
  for (const [k, max] of [["sport", 20], ["category", 40], ["edition", 40], ["kicker", 60], ["title", LONG], ["summary", LONG], ["pregunta", LONG]] as const) {
    const v = str(o[k], max).replace(/\n+/g, " ");
    if (v) out[k] = v;
  }
  if (!out.title) return null;
  out.x = str(o.x, 260).replace(/\s*\bX directo\b\.?/gi, "").replace(/\s*#CAMSports\b/gi, "").trim();
  out.instagram = tidyTags(str(o.instagram, 1400), 5);
  out.tiktok = tidyTags(str(o.tiktok, 700), 5);
  if (!str(o.x, 10)) delete out.x;
  if (!str(o.instagram, 10)) delete out.instagram;
  if (!str(o.tiktok, 10)) delete out.tiktok;
  const falta = str(o.falta, 240);
  out.falta = falta.includes("?") ? falta : null;
  if (ranking) {
    const teams = (Array.isArray(o.teams) ? o.teams : []).slice(0, 10).map((t: any) => t && typeof t === "object"
      ? { id: str(t.id, 20), frase: str(t.frase, LONG).replace(/\n+/g, " "), texto: str(t.texto ?? t.frase, LONG) }
      : null).filter((t: any) => t && t.id);
    if (!teams.length) return null;
    out.teams = teams;
    out.intro = str(o.intro, LONG);
  } else {
    let body: any[] = Array.isArray(o.body) ? o.body : typeof o.body === "string" ? o.body.split(/\n\s*\n/) : [];
    body = body.map((b) => typeof b === "string"
      ? { tipo: /^##\s+/.test(b.trim()) ? "subtitulo" : "parrafo", texto: str(b.replace(/^\s*##\s+/, ""), LONG) }
      : { tipo: b?.tipo === "subtitulo" ? "subtitulo" : "parrafo", texto: str(b?.texto, LONG) })
      .flatMap((b) => b.tipo === "parrafo" ? b.texto.split(/\n+/).map((t: string) => ({ tipo: "parrafo", texto: t.trim() })) : [b])
      .filter((b) => b.texto);
    const seen = new Set<string>();
    body = body.filter((b) => { const k = norm(b.texto); if (seen.has(k)) return false; seen.add(k); return true; });
    if (!body.length) return null;
    out.body = body;
    out.puntos = tidyIdeas(Array.isArray(o.puntos) ? o.puntos : [], MAX_IDEAS);
    const cover = tidyCover(o.portada);
    if (cover) out.portada = cover;
  }
  return out;
}
// Minúsculas y sin acentos, para comparar.
function norm(v: unknown): string {
  return String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
// «ID = Nombre; ID = Nombre» (como los pone context()) → lista.
function teamList(raw: unknown): { id: string; name: string }[] {
  return String(raw ?? "").split(";").map((x) => x.split(" = ")).filter((x) => x.length >= 2)
    .map(([id, ...name]) => ({ id: id.trim(), name: name.join(" = ").trim() })).filter((t) => t.id && t.name);
}
// El modelo a veces pone bien el nombre y mal el id (13 dic: «Atlético de Madrid» con el
// id de Brujas). Manda el nombre; si no hay nombre, vale el id si existe.
function fixTeams(o: any, list: { id: string; name: string }[]) {
  if (!o || !Array.isArray(o.teams) || !list.length) return;
  const byId = new Map(list.map((t) => [norm(t.id), t]));
  const byName = (v: unknown) => {
    const n = norm(v);
    if (n.length < 3) return null;
    return list.find((t) => norm(t.name) === n) ?? list.find((t) => n.length >= 4 && (norm(t.name).includes(n) || n.includes(norm(t.name)))) ?? null;
  };
  for (const t of o.teams) {
    if (!t || typeof t !== "object") continue;
    const hit = byName(t.nombre ?? t.name) ?? byId.get(norm(t.id)) ?? byName(t.id);
    if (hit) t.id = hit.id;
  }
}
// Datos que el modelo añadió y el administrador no dijo: cifras y nombres propios.
const NUMEROS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, primero: 1, primer: 1, dos: 2, segundo: 2, tres: 3, tercero: 3, tercer: 3, cuatro: 4, cuarto: 4,
  cinco: 5, quinto: 5, seis: 6, sexto: 6, siete: 7, septimo: 7, ocho: 8, octavo: 8, nueve: 9, noveno: 9, diez: 10, decimo: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100,
};
const SIEMPRE = new Set(["cam", "sports", "nfl", "super", "bowl", "champions", "league", "liga", "liguilla", "playoffs", "playoff",
  "semana", "jornada", "power", "rankings", "ranking", "top", "instagram", "tiktok", "mvp", "draft", "aquiles"]);
const CARDINALES = new Set(["tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "veinte", "treinta"].filter((w) => w in NUMEROS));
function numbersIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/\d+/g)) out.add(String(Number(m[0])));
  for (const w of norm(text).split(/[^a-z0-9]+/)) if (w in NUMEROS) out.add(String(NUMEROS[w]));
  return out;
}
function sentencesOf(text: string): string[] {
  return String(text ?? "").split(/\n+/).flatMap((line) => line.split(/(?<=[.!?…:;])\s+/)).map((x) => x.trim()).filter(Boolean);
}
function inventos(o: any, texto: string, allowNames: string[], ranking: boolean): string[] {
  const said = numbersIn(texto + " " + allowNames.join(" "));
  if (ranking) for (let i = 1; i <= 10; i++) said.add(String(i));
  const words = new Set([...norm(texto + " " + allowNames.join(" ")).split(/[^a-z0-9]+/), ...SIEMPRE]);
  const bad = new Set<string>();
  const prose: string[] = [o.summary, o.intro, ...(o.body ?? []).map((b: any) => b?.texto), ...(o.puntos ?? []),
    ...(o.teams ?? []).flatMap((t: any) => [t?.frase, t?.texto])].filter((v) => typeof v === "string");
  const social: string[] = [o.x, o.instagram, o.tiktok].filter((v) => typeof v === "string").map((v) => v.replace(/#[\p{L}\p{N}_]+/gu, ""));
  for (const text of [...prose, ...social, String(o.title ?? "")]) {
    for (const m of text.matchAll(/\d+/g)) if (!said.has(String(Number(m[0])))) bad.add(m[0]);
    // También en letras: «una vez en siete partidos» (eran ocho) pasaba sin que se notara.
    for (const w of norm(text).split(/[^a-z0-9]+/)) if (CARDINALES.has(w) && !said.has(String(NUMEROS[w]))) bad.add(w);
  }
  // Nombres propios en medio de una frase (dos o más palabras con mayúscula seguidas, o
  // una sola si no está en el texto): valen si alguna de sus palabras la dijo el admin.
  for (const text of [...prose, ...social]) {
    for (const name of namesIn(text)) {
      if (!name.some((w) => words.has(w))) bad.add(name.original);
    }
  }
  return [...bad];
}
// Nombres propios de un texto: palabras con mayúscula seguidas. La primera palabra de la
// frase entra en el nombre si le sigue otra con mayúscula («Caleb Williams»), pero sola no
// cuenta (es mayúscula de inicio). Las palabras vacías («Los», «De») no sirven para validar.
const VACIAS = new Set(["el", "la", "los", "las", "lo", "un", "una", "unos", "de", "del", "y", "e", "o", "en", "con", "por", "para", "a", "al", "su", "sus", "que", "se", "este", "esta", "te", "me", "nos", "les", "le", "mi", "ya"]);
function namesIn(text: string): (string[] & { original: string })[] {
  const out: (string[] & { original: string })[] = [];
  for (const sentence of sentencesOf(text)) {
    const tokens = sentence.replace(/^[¿¡"«“(\s]+/, "").split(/\s+/);
    let run: string[] = [];
    let first = false;
    const flush = () => {
      const real = first ? run.slice(1) : run;
      if (real.length) {
        const original = run.join(" ").replace(/[^\p{L}\p{N} ]/gu, "").trim();
        const keys = run.map((w) => norm(w).replace(/[^a-z0-9]/g, "")).filter((w) => w && !VACIAS.has(w));
        if (real.join("").replace(/[^\p{L}]/gu, "").length >= 3 && keys.length) out.push(Object.assign(keys, { original }));
      }
      run = []; first = false;
    };
    tokens.forEach((raw, i) => {
      const w = raw.replace(/^[¿¡"«“(]+|[.,;:!?…"»”)]+$/g, "");
      if (/^[A-ZÁÉÍÓÚÑ][\p{L}\p{N}'’-]*$/u.test(w) && !/^[A-ZÁÉÍÓÚÑ]{1,2}$/.test(w)) { if (i === 0) first = true; run.push(w); }
      else flush();
      if (/[.,;:!?…)]$/.test(raw)) flush();
    });
    flush();
  }
  return out;
}
// Último recurso: quita las frases que llevan algo inventado.
function quitarInventos(o: any, bad: string[], texto: string) {
  if (!bad.length) return;
  const hits = (s: string) => bad.some((b) => /^\d+$/.test(b) ? new RegExp(`(?<!\\d)${b}(?!\\d)`).test(s)
    : CARDINALES.has(b) ? norm(s).split(/[^a-z0-9]+/).includes(b) : norm(s).includes(norm(b)));
  const clean = (t: unknown) => typeof t !== "string" ? t : t.split(/\n/).map((line) => line.trim().startsWith("#") ? line
    : line.split(/(?<=[.!?…])\s+/).filter((x) => !hits(x)).join(" ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  for (const k of ["summary", "intro", "x", "instagram", "tiktok"]) if (typeof o[k] === "string") o[k] = clean(o[k]);
  if (Array.isArray(o.body)) {
    o.body = o.body.map((b: any) => ({ ...b, texto: clean(b.texto) })).filter((b: any) => b.texto);
    if (!o.body.length) o.body = texto.split(/\n\s*\n|\n/).map((t) => t.trim()).filter(Boolean).map((t) => ({ tipo: "parrafo", texto: t }));
  }
  if (Array.isArray(o.puntos)) o.puntos = o.puntos.map(clean).filter(Boolean);
  if (Array.isArray(o.teams)) for (const t of o.teams) { t.frase = clean(t.frase) || ""; t.texto = clean(t.texto) || t.frase; }
  for (const k of ["x", "instagram", "tiktok"]) if (o[k] === "") delete o[k];
}
// Ideas del carrusel (14 dic): Eduard, con captura de Adrián: «que lea el texto y que ya
// ponga las 6 ideas clave para que no lo tengamos que hacer manualmente». Seis con un
// texto normal; con uno corto, menos (con 8 palabras el modelo rellenaba ideas vacías).
// La página completa hasta ese número con frases de la nota si el modelo se queda corto.
const MAX_IDEAS = 6;
function ideasFor(texto: string): number {
  const n = String(texto ?? "").split(/\s+/).filter(Boolean).length;
  return n < 20 ? 2 : n < 40 ? 3 : n < 70 ? 4 : n < 100 ? 5 : MAX_IDEAS;
}
function ideasRule(texto: string): string {
  const n = ideasFor(texto);
  return `- Ideas del carrusel («puntos»): exactamente ${n}, una por foto, en el orden de la nota. Sácalas de lo que dijo el administrador: cada una dice algo concreto suyo (quién, qué pasó, un dato o su argumento) y se entiende sola, con el nombre del equipo o del jugador en vez de «él» o «ellos». Nada genérico como «es clave», «puede ser crucial» o «habrá que ver». Cortas y claras (una o dos frases), sin repetir ideas.`;
}
// Sin vacías, sin repetidas, en una línea y como mucho `max`.
function tidyIdeas(list: unknown[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of list) {
    const t = str(typeof p === "string" ? p : (p as any)?.texto ?? (p as any)?.idea, LONG).replace(/\s+/g, " ").replace(/^\s*(?:\d+[.)-]|[-•·])\s+/, "").trim();
    const k = norm(t).replace(/[^a-z0-9]+/g, " ").trim();
    if (!t || !k || seen.has(k)) continue;
    seen.add(k); out.push(t);
  }
  return out.slice(0, max);
}
// Cuántas palabras puede tener la nota: algo más que lo dicho, nunca un relleno largo.
// Sin tope fijo (14 dic): un texto largo da una nota larga.
function maxWords(texto: string): number {
  const n = texto.split(/\s+/).filter(Boolean).length;
  return Math.max(60, Math.round(n * 1.5) + 30);
}
// Si aun así se alarga (13 dic: 8 palabras dictadas → 4 párrafos), se queda con los
// primeros párrafos hasta el límite.
function trimBody(o: any, texto: string) {
  if (!Array.isArray(o?.body)) return;
  const limit = maxWords(texto) * 1.25;
  let total = 0;
  const keep: any[] = [];
  for (const b of o.body) {
    const w = String(b.texto ?? "").split(/\s+/).filter(Boolean).length;
    if (keep.length && total + w > limit) break;
    keep.push(b); total += w;
  }
  o.body = keep;
}
// Power Rankings: el modelo a veces completa los puestos que el admin no dijo (13 dic:
// dijo 6 y «los demás luego» → puso 4 más del ranking anterior). Si no pidió «igual
// que la semana pasada», los últimos puestos con equipos que no nombró se quitan y la
// página pregunta por ellos.
const GENERICAS = new Set(["city", "new", "york", "los", "angeles", "san", "bay", "real", "club", "united", "de", "fc", "the", "las"]);
const APODOS: Record<string, string[]> = {
  SF: ["niners", "ninos"], KC: ["jefes"], NE: ["pats"], GB: ["empacadores"], DAL: ["vaqueros"], PIT: ["acereros"],
  LAR: ["carneros"], LAC: ["cargadores"], PHI: ["aguilas"], NYG: ["gigantes"], TB: ["bucs"], "52747": ["psg", "paris"],
  "50080": ["barca", "barza"], "50124": ["atleti", "atletico"], "50043": ["brujas"], "50037": ["bayern"], "50138": ["inter"],
};
function said(team: { id: string; name: string }, texto: string): boolean {
  const words = new Set(norm(texto).split(/[^a-z0-9]+/).filter(Boolean));
  const own = [...norm(team.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERICAS.has(w)), norm(team.id), ...(APODOS[team.id] ?? [])];
  return own.some((w) => words.has(w));
}
function trimUnsaid(o: any, list: { id: string; name: string }[], texto: string) {
  if (!Array.isArray(o?.teams) || !list.length) return;
  if (/igual|mism[oa]s?|semana pasada|jornada pasada|anterior|vigente|sin cambios/i.test(norm(texto))) return;
  const byId = new Map(list.map((t) => [String(t.id), t]));
  let last = -1;
  o.teams.forEach((t: any, i: number) => { const team = byId.get(String(t.id)); if (team && said(team, texto)) last = i; });
  if (last >= 0 && last < o.teams.length - 1) o.teams = o.teams.slice(0, last + 1);
}
// Power Rankings, equipo por equipo: lo que se escribe de cada uno sale de lo que el
// admin dijo de ESE equipo (13 dic: el modelo le adjudicó Lamine al PSG y describió
// equipos de los que solo se dijo el nombre). Si de un equipo solo dijo el nombre, su
// frase y su texto quedan vacíos (la nota pone «5. Detroit Lions» y nada más); si dijo
// algo, se quitan las frases con nombres que no dijo de ese equipo.
const RELLENO = new Set(["lugar", "puesto", "numero", "top", "sigue", "siguen", "semana", "jornada", "power", "rankings", "ranking",
  "luego", "despues", "demas", "digo", "voy", "subir", "nfl", "champions", "va", "van", "esta", "estan", "ahi", "pues", "este", "eh"]);
function teamKeys(team: { id: string; name: string }): string[] {
  return [...norm(team.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERICAS.has(w)), norm(team.id), ...(APODOS[team.id] ?? [])];
}
function fixTeamTexts(o: any, list: { id: string; name: string }[], texto: string, extra: string[] = []) {
  if (!Array.isArray(o?.teams) || !list.length) return;
  const byId = new Map(list.map((t) => [String(t.id), t]));
  const tokens = norm(texto).split(/[^a-z0-9]+/).filter(Boolean);
  // Palabras que nombran a cada equipo; para saber dónde empieza lo que se dijo de uno,
  // valen las que no comparte con otro («atletico», no «madrid»).
  const keysOf = new Map(list.map((t) => [String(t.id), new Set(teamKeys(t))]));
  const count = new Map<string, number>();
  for (const keys of keysOf.values()) for (const k of keys) count.set(k, (count.get(k) ?? 0) + 1);
  const anyTeam = new Set([...keysOf.values()].flatMap((k) => [...k]));
  o.teams.forEach((t: any) => {
    const team = byId.get(String(t.id));
    if (!team) return;
    const own = keysOf.get(String(team.id))!;
    const unique = [...own].filter((k) => count.get(k) === 1);
    const lookFor = new Set(unique.length ? unique : [...own]);
    const from = tokens.findIndex((w) => lookFor.has(w));
    // Lo dicho de este equipo llega hasta que se nombra a otro.
    let next = tokens.length;
    if (from >= 0) for (let i = from + 1; i < tokens.length; i++) if (anyTeam.has(tokens[i]) && !own.has(tokens[i])) { next = i; break; }
    const seg = from >= 0 ? tokens.slice(from, next) : [];
    const meaningful = seg.filter((w) => !own.has(w) && !VACIAS.has(w) && !RELLENO.has(w) && !(w in NUMEROS) && !/^\d+$/.test(w));
    if (!meaningful.length) { t.frase = ""; t.texto = ""; return; }
    // Nombres de personas que no dijo de este equipo (otros equipos sí se pueden nombrar).
    const allowed = new Set([...seg, ...anyTeam, ...SIEMPRE, ...extra.flatMap((x) => norm(x).split(/[^a-z0-9]+/).filter(Boolean))]);
    const bad: string[] = [];
    for (const field of [t.frase, t.texto]) for (const name of namesIn(String(field ?? ""))) if (!name.some((w) => allowed.has(w))) bad.push(name.original);
    if (bad.length) {
      const hit = (x: string) => bad.some((b) => norm(x).includes(norm(b)));
      const keep = (v: unknown) => String(v ?? "").split(/(?<=[.!?…])\s+/).filter((x) => !hit(x)).join(" ").trim();
      t.frase = keep(t.frase); t.texto = keep(t.texto);
    }
    if (!t.texto) t.texto = t.frase || "";
  });
}
function freePrompt(ctx: Json, ranking: boolean, champions: boolean): string {
  const literal = ctx.modo === "literal";
  const lines: (string | null)[] = [
    "Eres la mesa de redacción de CAM Sports, una web deportiva en español con tono sereno, cercano y con criterio.",
    "Un administrador te dice —a veces dictado por voz, con muletillas— qué quiere publicar. Tú lo conviertes en una publicación lista para revisar.",
    "Reglas:",
    "- Escribe en español natural de México, claro y sin relleno. Respeta la opinión y la voz del administrador: ordena, corrige y pule, pero no cambies lo que piensa.",
    "- No inventes datos: ni marcadores, ni estadísticas, ni lesiones, ni fichajes, ni declaraciones que el administrador no haya dicho. Si no lo dijo, no lo pongas.",
    "- Fidelidad: cada dato (nombres de personas, cifras, lesiones, cómo fue una jugada o un gol, estadios, ciudades, apodos) tiene que estar en lo que dijo el administrador. No añadas nada de lo que tú sepas: puede estar desactualizado o ser falso. Solo puedes añadir frases que unan sus ideas.",
    `- Extensión: la nota dice lo mismo que el administrador, bien escrito, sin rellenar: como mucho ${maxWords(String(ctx.texto ?? ""))} palabras en total. Si dijo una o dos frases, la nota es un solo párrafo corto. Nunca repitas un párrafo.`,
    literal
      ? "- MODO LITERAL: el texto de la nota son las palabras exactas del administrador, en su orden; solo separa párrafos, quita muletillas del dictado («eh», «este…») y pon la puntuación que falte. El título, la entradilla, las ideas y los textos de redes sí los escribes tú."
      : "- MODO NOTA: redacta una nota con el estilo de CAM Sports: un primer párrafo que enganche y diga lo esencial, párrafos cortos y claros, subtítulos solo si ayudan, y un cierre con criterio. Conserva la opinión, el tono y todos los datos del administrador; mejora la forma, no el fondo.",
    "- Redes: Instagram y TikTok empiezan con un gancho y terminan con 5 hashtags, nunca más. Máximo 2 emojis. Nada de avisos sobre automatización ni de decir que lo escribió una IA.",
    `- ${TAG_RULE}`,
    `- Hoy es ${ctx.hoy} (hora de Toronto). Firma: ${ctx.autor || "el administrador"}.`,
  ];
  const estilo = styleBlock(ctx);
  if (estilo) lines.push(estilo);
  if (ranking) {
    lines.push(
      "- Es un Power Ranking: necesitas los 10 puestos en orden. En cada equipo pon el id y el nombre exactos de la lista. Si dice «igual que la semana pasada», usa el ranking vigente. Si falta un puesto o no reconoces un equipo, pon UNA pregunta en «falta» y devuelve lo que sí tengas. Si no dice la semana, deja «edition» vacío. En la frase y el texto de cada equipo usa solo lo que dijo el administrador de ese equipo (ordenado y bien escrito); si no dijo nada, una frase corta y neutra sobre su puesto, sin inventar datos.",
      "",
      champions
        ? `Clubes de la Champions 2026/27 (id = nombre): ${ctx.champions_clubs}\nRanking vigente (${ctx.champions_edition}): ${ctx.champions_ranking}`
        : `Equipos de la NFL (id = nombre): ${ctx.nfl_teams}\nRanking vigente (${ctx.nfl_edition}): ${ctx.nfl_ranking}`,
      "",
      "Responde SOLO con un objeto JSON válido (nada antes ni después, sin ```), con esta forma:",
      `{"kind":"power_rankings","sport":"${champions ? "champions" : "nfl"}","edition":"${champions ? "Jornada 6" : "Semana 14"}, o vacío","kicker":"Power Rankings ${champions ? "Champions" : "NFL"}","title":"titular","summary":"1 o 2 frases, máximo 220 caracteres","intro":"párrafo breve de entrada, o vacío","teams":[{"id":"id exacto","nombre":"nombre exacto de la lista","frase":"una frase para la foto, máximo 110 caracteres","texto":"párrafo de la nota sobre ese equipo, con lo que dijo el administrador"}],"pregunta":"pregunta de cierre, máximo 80 caracteres","x":"post para X: una o dos frases, sin enlace, máximo 200 caracteres","instagram":"pie de Instagram: gancho, 2 a 4 frases cortas, invitación a entrar a CAM Sports y hashtags","tiktok":"texto corto de TikTok con gancho y hashtags","falta":""}`,
    );
  } else {
    lines.push(
      "- Si habla en primera persona y argumenta, es «opinion»; si informa de algo, es «noticia».",
      ctx.tipo === "noticia" || ctx.tipo === "opinion" ? `- El administrador eligió el tipo: ${ctx.tipo}.` : null,
      ideasRule(String(ctx.texto ?? "")),
      "",
      "Responde SOLO con un objeto JSON válido (nada antes ni después, sin ```), con esta forma:",
      `{"kind":"opinion o noticia","sport":"nfl, futbol, colegial, ciclismo o tenis","category":"NFL, Fútbol, Fútbol Americano Colegial, Básquetbol, Tenis, Ciclismo o Picks","kicker":"antetítulo de 2 a 4 palabras","title":"titular de 5 a 110 caracteres","summary":"entradilla de 1 o 2 frases, máximo 220 caracteres","body":[{"tipo":"parrafo","texto":"…"},{"tipo":"parrafo","texto":"…"}],"puntos":[${Array.from({ length: ideasFor(String(ctx.texto ?? "")) }, (_, i) => `"idea ${i + 1}"`).join(",")}],"pregunta":"pregunta de cierre, máximo 80 caracteres","portada":{"escena":"una palabra de la lista","heroe":"1 o 2 palabras","otros":["nombre"]},"x":"post para X: una o dos frases, sin enlace, máximo 200 caracteres","instagram":"pie de Instagram: gancho, 2 a 4 frases cortas, invitación a entrar a CAM Sports y hashtags","tiktok":"texto corto de TikTok con gancho y hashtags","falta":""}`,
    );
  }
  if (!ranking) lines.push(`Para la portada: ${COVER_GUIDE}.`);
  lines.push("«falta» va vacío salvo que falte algo imprescindible. Dentro de los textos escribe los saltos de línea como \\n.");
  // 13 dic, prueba real: con el estilo arriba, Mistral lo seguía en la nota y a medias en
  // las redes (el cierre fijo salía en Instagram y no en TikTok). Al final pesa más.
  if (estilo) lines.push(`Antes de responder, repasa el estilo de escritura de arriba y aplícalo en todos los textos: ${literal ? "título, entradilla, ideas, x, instagram y tiktok (la nota va con las palabras del administrador)" : "título, entradilla, nota, ideas, x, instagram y tiktok"}. Si pide un cierre o una frase fija para una red, ponla en esa red.`);
  return lines.filter((l) => l !== null).join("\n");
}
async function prepararGratis(cf: { account: string; token: string }, ctx: Json, texto: string) {
  const tipo = String(ctx.tipo ?? "");
  const ranking = tipo.startsWith("power_rankings") || (!tipo && /power\s*rank|ranking/i.test(texto));
  const champions = tipo === "power_rankings_champions" || (!tipo.startsWith("power_rankings") && /champions|champ/i.test(texto));
  const messages = [
    { role: "system", content: freePrompt({ ...ctx, texto }, ranking, champions) },
    { role: "user", content: `Esto es lo que quiero publicar:\n\n${texto}` },
  ];
  const started = Date.now();
  const tried: Json[] = [];
  // Una nota larga tarda más en escribirse: un solo intento con casi todo el tiempo (la
  // función tiene 150 s y la página espera 2 min). Si no llega, la página prepara con el
  // texto del admin tal cual.
  const long = !ranking && maxWords(texto) > 900;
  const budget = long ? 110000 : WRITE_BUDGET_MS, tryMs = long ? 100000 : WRITE_TRY_MS;
  const outTokens = ranking ? 3500 : Math.min(16000, 2500 + Math.round(maxWords(texto) * 2));
  const list = ranking ? teamList(champions ? ctx.champions_clubs : ctx.nfl_teams) : [];
  const phrases = stylePhrases(ctx);
  const allow = [...teamList(ctx.nfl_teams), ...teamList(ctx.champions_clubs)].map((t) => t.name).concat(phrases);
  const write = async (model: string, extra: string, left: number) => {
    const t0 = Date.now();
    const msgs = extra ? [{ role: "system", content: messages[0].content + "\n\n" + extra }, messages[1]] : messages;
    const r = await cfRun(cf, model, { messages: msgs, max_tokens: outTokens, temperature: 0.3 }, Math.min(tryMs, left));
    const raw = looseJson(cfReply(r));
    fixTeams(raw, list);
    const out = tidyPackage(raw, ranking);
    tried.push({ model, ms: Date.now() - t0, ok: Boolean(out), fin: r?.choices?.[0]?.finish_reason ?? null, neuronas: Math.round(r?.usage?.neurons ?? 0), ...(extra ? { reintento: true } : {}) });
    return out;
  };
  for (const model of CF_WRITERS) {
    const left = budget - (Date.now() - started);
    if (left < 10000) break;
    const t0 = Date.now();
    try {
      let out = await write(model, "", left);
      if (out) {
        // ¿Añadió cifras o nombres que el administrador no dijo? Se le pide una vez que
        // los quite; si siguen, se quitan las frases que los llevan.
        let bad = inventos(out, texto, allow, ranking);
        const left2 = budget - (Date.now() - started);
        if (bad.length && left2 > 15000) {
          const again = await write(model, `Ojo: en un primer intento añadiste datos que el administrador no dijo (${bad.slice(0, 8).map((b) => `«${b}»`).join(", ")}). No los pongas: usa solo lo que él dijo.`, left2).catch(() => null);
          if (again) { const bad2 = inventos(again, texto, allow, ranking); if (bad2.length <= bad.length) { out = again; bad = bad2; } }
        }
        if (bad.length) { quitarInventos(out, bad, texto); tried.push({ quitado: bad.slice(0, 12) }); }
        if (ranking) {
          const before = out.teams.length;
          trimUnsaid(out, list, texto);
          if (out.teams.length < before) tried.push({ puestos_sin_decir: before - out.teams.length });
          fixTeamTexts(out, list, texto, phrases);
        } else {
          if (ctx.modo !== "literal") trimBody(out, texto);
          out.puntos = tidyIdeas(out.puntos ?? [], ideasFor(texto));
        }
        applyClosings(out, closingsOf(ctx), ctx.modo === "literal");
        console.log("cam-redaccion escritura", JSON.stringify({ tried, estilo: { casa: Boolean(ctx.estilo_casa), mio: Boolean(ctx.estilo_mio) } }));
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
// El deporte del icono: el de la publicación, no lo que el modelo entienda por «football».
function iconSport(sport: unknown): IconSport {
  if (sport === "futbol" || sport === "champions") return "futbol";
  if (sport === "nfl" || sport === "colegial") return "nfl";
  if (sport === "tenis" || sport === "ciclismo" || sport === "basquet") return sport;
  return "general";
}
function sportScene(escena: string, sport: IconSport): string {
  if (sport === "futbol") {
    return escena
      .replace(/\b(?:american\s+)?football(?=\s+(?:balls?|pitch|field|stadium|goals?|goalposts?|boots?|cleats?|shirts?|jerseys?|net|match|players?|scar(?:f|ves)|club|badge|trophy)\b)/gi, "soccer")
      .replace(/\b(?:american\s+)?football(s?)\b/gi, "soccer ball$1")
      .replace(/\bsoccer ball helmets?\b/gi, "soccer boot")
      .replace(/\ban soccer/gi, "a soccer");
  }
  if (sport === "nfl") {
    return escena.replace(/\bsoccer(?:\s+balls?)?\b/gi, "American football")
      .replace(/(?<!american\s+)\bfootball/gi, "American football").replace(/\ba American/gi, "an American");
  }
  return escena;
}
const BALL_RULE: Record<IconSport, string> = {
  futbol: "This is about soccer: any ball must be a round soccer ball with pentagon panels, never an oval ball with laces.",
  nfl: "This is about American football: any ball must be an oval American football with laces, never a round ball.",
  tenis: "This is about tennis: any ball must be a tennis ball with two curved seams.",
  ciclismo: "This is about road cycling: no balls; use a racing bicycle or a wheel.",
  basquet: "This is about basketball: any ball must be a basketball.",
  general: "",
};
function iconPrompt(escena: string, conBase: boolean, sport: IconSport = "general"): string {
  return [
    conBase
      ? "The reference image only shows the drawing style of the CAM Sports Instagram icons and what the sport's ball looks like. Draw a new, different icon in that style:"
      : "An icon for the CAM Sports Instagram:",
    `flat vector pictogram with only two colors, warm golden yellow (${ICON_GOLD}) shapes on a plain solid deep navy (${ICON_NAVY}) background.`,
    "Every shape is either full golden yellow or navy, never a third tone. Bold, simple, chunky silhouettes; no outlines, no gradients, no shadows, no texture, no 3D.",
    `The subject, one compact group of 2 or 3 objects that do not cover each other, complete and centered with generous navy margins: ${sportScene(escena, sport)}.`,
    BALL_RULE[sport],
    "No words, letters, logos, team colors or recognizable people.",
  ].filter(Boolean).join(" ");
}
function dataUrl(b64: string): string {
  const mime = b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${b64}`;
}
async function paintIcon(cf: { account: string; token: string }, escena: string, sport: IconSport): Promise<string> {
  const refs = (await Promise.all(ICON_REFS[sport].map(baseImage))).filter(Boolean) as Blob[];
  const form = new FormData();
  form.append("prompt", iconPrompt(escena, refs.length > 0, sport));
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
  const sport = iconSport(args.sport);
  let escena = String(args.escena ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 400);
  if (escena.length < 12) escena = SCENES[sport];
  let url = "", modelo = CF_IMAGE_MODEL;
  try {
    url = await paintIcon(cf, escena, sport);
  } catch (why) {
    if (why instanceof Problem && (why.status === 429 || why.status === 409)) throw why;
    console.error("cam-redaccion flux-2", (why as Error)?.message ?? why);
    // Respaldo: FLUX.1 schnell, solo con texto.
    const r = await cfRun(cf, CF_IMAGE_FALLBACK, { prompt: iconPrompt(escena, false, sport), steps: 8, seed: Math.floor(Math.random() * 2_000_000_000) });
    if (typeof r?.image !== "string" || r.image.length < 1000) throw new Problem("No llegó el icono. Prueba con «Otro icono».", 502);
    url = dataUrl(r.image); modelo = CF_IMAGE_FALLBACK;
  }
  return { ok: true, modelo, escena, estilo: "icono", fondo: ICON_NAVY, icono: url, wide: url, tall: url };
}

// ── Mejorar texto ─────────────────────────────────────────────────────────
const MEJORAR: Record<string, { max: number; rule: string }> = {
  nota: { max: MODEL_MAX, rule: "Es el texto de una nota u opinión para la web. Corrige ortografía, acentos y puntuación, ordena las ideas y hazlo más claro y fluido, con párrafos cortos. Conserva los párrafos (separados por una línea en blanco) y los subtítulos que empiezan por «## »." },
  instagram: { max: 1500, rule: "Es el pie de una publicación de Instagram. Empieza con un gancho, frases cortas, una llamada a entrar a CAM Sports y los hashtags al final. Máximo 1200 caracteres y 2 emojis. " + TAG_RULE },
  tiktok: { max: 800, rule: "Es el texto de un TikTok: corto y directo, con gancho y los hashtags al final. Máximo 500 caracteres y 2 emojis. " + TAG_RULE },
  twitter: { max: 400, rule: "Es un post de X. Directo, con gancho, máximo 220 caracteres sin contar «{enlace}». Si el texto trae «{enlace}», déjalo tal cual al final en su propia línea." },
  frase: { max: 20000, rule: "Es una frase corta para una foto del carrusel. Máximo 110 caracteres." },
};
async function mejorar(args: Json, estilo: Json = {}) {
  const para = MEJORAR[String(args.para)] ? String(args.para) : "nota";
  const spec = MEJORAR[para];
  const texto = String(args.texto ?? "").replace(/\r/g, "").trim();
  if (texto.length < 4) throw new Problem("Escribe algo para mejorarlo.");
  if (texto.length > spec.max) throw new Problem("El texto es demasiado largo para mejorarlo de una vez.");
  const system = [
    "Eres editor de CAM Sports, una web deportiva en español de México con tono sereno, cercano y con criterio.",
    "Mejoras textos que escribió (o dictó) un administrador. " + spec.rule,
    "Reglas: no cambies lo que piensa ni los datos; no inventes marcadores, estadísticas, nombres ni declaraciones; no añadas avisos ni digas que es IA.",
    styleBlock({ ...estilo, modo: "nota" }).replace("alargar la nota", "alargar el texto").replace(/^\n/, ""),
    "Responde SOLO con el texto mejorado, sin comillas, sin títulos y sin explicaciones.",
  ].filter(Boolean).join("\n");
  const user = `Texto:\n\n${texto}`;
  // Un texto largo necesita más tokens y más tiempo (sin límite de texto, 14 dic).
  const words = texto.split(/\s+/).filter(Boolean).length;
  const long = words > 900;
  const outTokens = para === "nota" ? Math.min(16000, 1200 + Math.round(words * 2.2)) : 1200;
  const budget = long ? 110000 : WRITE_BUDGET_MS, tryMs = long ? 100000 : WRITE_TRY_MS;
  let out = "";
  const key = await secret("cam_anthropic_api_key");
  if (key) {
    for (const model of MODELS) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: Math.max(3000, outTokens), system, messages: [{ role: "user", content: user }] }),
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
      const left = budget - (Date.now() - started);
      if (left < 10000) break;
      const t0 = Date.now();
      try {
        const r = await cfRun(cf, model, {
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          max_tokens: outTokens, temperature: 0.4,
        }, Math.min(tryMs, left));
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
  const red = para === "twitter" ? "x" : para;
  if (para === "instagram" || para === "tiktok") out = tidyTags(out, 5);
  for (const c of closingsOf(estilo)) if (c.donde.includes(red)) out = withClosing(out, c.frase);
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
    if (args.accion === "mejorar") return respond(await mejorar(args, await estiloDe(who.id)));
    if (args.accion === "conectar") return respond(await conectar(args));
    throw new Problem("Acción desconocida.");
  } catch (e) {
    const status = e instanceof Problem ? e.status : 500;
    const message = e instanceof Problem ? e.message : "Algo falló en la Redacción. Inténtalo de nuevo.";
    if (!(e instanceof Problem)) console.error("cam-redaccion", e);
    return respond({ ok: false, error: message, ...((e as any)?.respaldo ? { respaldo: true } : {}) }, status);
  }
});
