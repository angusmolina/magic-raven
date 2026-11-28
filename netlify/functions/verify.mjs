import { store, json, norm, sign, secret, safeEq, readBody } from "../lib/core.mjs";

// Confirma que una licencia ya activada sigue vigente.
export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!secret()) return json({ error: "config" }, 500);

  const body = await readBody(req);
  const code = norm(body.code);
  const device = String(body.device || "").slice(0, 64);
  const token = String(body.token || "");
  if (!code || !device || !safeEq(token, sign(code, device))) return json({ error: "invalid" }, 403);

  const rec = await store().get(code, { type: "json" });
  if (rec && rec.master && rec.status !== "revoked") return json({ ok: true });
  if (!rec || rec.status !== "used") return json({ error: "invalid" }, 403);
  if (rec.device !== device) return json({ error: "moved" }, 403);
  return json({ ok: true });
};

export const config = { path: "/api/verify" };
