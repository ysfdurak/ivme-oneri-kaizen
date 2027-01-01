// Kişisel MCP erişim anahtarları: GET listele, POST {action:"create", name} | {action:"revoke", id}.
import { loadDocs } from "../../../lib/store";
// Yalnız MCP Tanımlar'dan açıkken (ve BT kilidi yokken).
import { baskaHesap, current, db, edition, json, sameOrigin, showcase } from "../../../lib/server";
import {
  createToken,
  listTokens,
  revokeToken,
  TOKEN_DAYS,
} from "../../../lib/tokens";

async function enabled() {
  // Vitrinde kişisel erişim anahtarı yok: anahtar ortak demo kullanıcısına bağlanırdı.
  if (edition() !== "ai" || showcase()) return false;
  const { settings } = await loadDocs("main", ["settings"]);
  return !!settings?.ai?.mcp;
}

export async function GET(req: Request) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (!(await enabled())) return json({ enabled: false, tokens: [] });
  return json({
    enabled: true,
    days: TOKEN_DAYS,
    tokens: await listTokens(u.id),
  });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u || u.must_change) return json({ error: "Oturum açın." }, 401);
  if (!(await enabled()))
    return json({ error: "Yapay zekâ erişimi kapalı." }, 403);
  const b: any = (await req.json().catch(() => null)) ?? {}; // gövde "null" da boş sayılır
  try {
    if (b.action === "create")
      return json({
        ok: true,
        ...(await createToken(u.id, String(b.name || "").trim())),
      });
    if (b.action === "revoke")
      return json({ ok: await revokeToken(u.id, String(b.id || "")) });
  } catch (e: any) {
    return json({ error: e.message }, 400);
  }
  return json({ error: "İşlem tanınmadı." }, 400);
}
