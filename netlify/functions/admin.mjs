import { store, json, norm, newCode, safeEq, readBody } from "../lib/core.mjs";

// Panel de administración. Requiere el header x-admin-key = ADMIN_KEY.
export default async (req) => {
  const key = req.headers.get("x-admin-key") || "";
  const admin = process.env.ADMIN_KEY || "";
  if (!admin || !safeEq(key, admin)) return json({ error: "auth" }, 401);

  const s = store();

  if (req.method === "GET") {
    const { blobs } = await s.list();
    const items = await Promise.all(
      blobs.map(async (b) => ({ code: b.key, ...((await s.get(b.key, { type: "json" })) || {}) }))
    );
    items.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return json({ items });
  }

  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await readBody(req);

  if (body.action === "generate") {
    const count = Math.max(1, Math.min(200, parseInt(body.count, 10) || 1));
    const note = String(body.note || "").slice(0, 80);
    const createdAt = new Date().toISOString();
    const codes = [];
    for (let i = 0; i < count; i++) {
      let c;
      do c = newCode();
      while (await s.get(c));
      await s.setJSON(c, { status: "new", note, createdAt, device: null, activatedAt: null });
      codes.push(c);
    }
    return json({ codes });
  }

  if (body.action === "master") {
    const c = norm(body.code);
    if (c.length < 6 || c.length > 20) return json({ error: "length" }, 400);
    if (await s.get(c)) return json({ error: "exists" }, 409);
    const rec = { status: "master", master: true, note: String(body.note || "Código maestro").slice(0, 80), createdAt: new Date().toISOString(), device: null, activatedAt: null };
    await s.setJSON(c, rec);
    return json({ ok: true, item: { code: c, ...rec } });
  }

  const code = norm(body.code);
  const rec = await s.get(code, { type: "json" });
  if (!rec) return json({ error: "notfound" }, 404);

  switch (body.action) {
    case "reset": // liberar: el cliente puede activarlo en otro celular
      if (rec.master) return json({ error: "master" }, 400);
      Object.assign(rec, { status: "new", device: null, activatedAt: null });
      break;
    case "revoke": // desactivar: deja de funcionar en todos lados
      rec.status = "revoked";
      break;
    case "restore": // volver a activar un código desactivado
      rec.status = rec.master ? "master" : rec.device ? "used" : "new";
      break;
    case "note":
      rec.note = String(body.note || "").slice(0, 80);
      break;
    case "delete":
      await s.delete(code);
      return json({ ok: true });
    default:
      return json({ error: "action" }, 400);
  }
  await s.setJSON(code, rec);
  return json({ ok: true, item: { code, ...rec } });
};

export const config = { path: "/api/admin" };
