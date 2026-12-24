// CAM SPORTS · La quiniela de los jueves a las 6 p. m. (24 dic 2026).
// La llama solo .github/workflows/cam-quiniela-jueves.yml de este repositorio, desde main:
// GitHub firma un pase de unos minutos (OIDC) y aquí se comprueba. No hay ninguna clave guardada.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const REPO = "eduardcarrera00-pixel/RCM-Sports", REPO_ID = "1417415276";
const WORKFLOW = REPO + "/.github/workflows/cam-quiniela-jueves.yml@refs/heads/main";
const ISSUER = "https://token.actions.githubusercontent.com", AUDIENCE = "cam-quiniela-jueves";
const BUCKET = "article-images";
const NAMES = /^(quiniela-(post|tiktok)|grupo-(ig|tt)-[1-3])\.jpg$/;
const jwks = createRemoteJWKSet(new URL(ISSUER + "/.well-known/jwks"));

function secretKey() {
  try {
    const all = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const first = Array.isArray(all) ? all[0] : all.default || Object.values(all)[0];
    const key = typeof first === "string" ? first : first?.api_key;
    if (key) return String(key);
  } catch { /* la antigua */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function allowed(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"] });
    return payload.repository_id === REPO_ID && payload.ref === "refs/heads/main" && payload.workflow_ref === WORKFLOW
      && (payload.event_name === "schedule" || payload.event_name === "workflow_dispatch");
  } catch { return false; }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Método no permitido" }, 405);
  if (!(await allowed(req))) return reply({ error: "No autorizado" }, 401);
  try {
    const body = await req.json();
    if (body.accion === "datos") {
      const { data, error } = await db.rpc("cam_quiniela_jueves_datos");
      if (error) throw error;
      return reply(data);
    }
    if (body.accion === "programar") {
      if (!/^[0-9a-f]{32}$/.test(String(body.huella))) return reply({ error: "Huella no válida" }, 400);
      const files = Object.entries(body.fotos || {}) as [string, string][];
      if (files.length !== 8 || files.some(([n, b]) => !NAMES.test(n) || typeof b !== "string" || b.length > 6_000_000)) return reply({ error: "Fotos no válidas" }, 400);
      const folder = "redaccion/jueves-" + body.huella + "/";
      const url: Record<string, string> = {};
      for (const [name, b64] of files) {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return reply({ error: "La foto no es JPG" }, 400);
        const { error } = await db.storage.from(BUCKET).upload(folder + name, bytes, { contentType: "image/jpeg", cacheControl: "31536000", upsert: true });
        if (error) throw error;
        url[name] = db.storage.from(BUCKET).getPublicUrl(folder + name).data.publicUrl;
      }
      const ig = [1, 2, 3].map((i) => url[`grupo-ig-${i}.jpg`]), tt = [1, 2, 3].map((i) => url[`grupo-tt-${i}.jpg`]);
      const post = url["quiniela-post.jpg"];
      const { data, error } = await db.rpc("cam_quiniela_jueves_programar", { p: {
        huella: body.huella,
        quiniela: { titulo: body.quiniela?.titulo, textos: body.quiniela?.textos, imagenes: { instagram: [post], twitter: [post], tiktok: [url["quiniela-tiktok.jpg"]] } },
        // X enseña las fotos juntas: la pregunta y la quiniela.
        grupo: { titulo: body.grupo?.titulo, textos: body.grupo?.textos, imagenes: { instagram: ig, twitter: ig.slice(0, 2), tiktok: tt } },
      } });
      if (error) throw error;
      return reply(data);
    }
    return reply({ error: "Acción desconocida" }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: String((e as Error)?.message || e).slice(0, 300) }, 500);
  }
});
