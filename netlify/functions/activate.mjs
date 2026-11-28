import { store, json, norm, sign, secret, readBody } from "../lib/core.mjs";

// Activa un código en un dispositivo. Un código = un dispositivo a la vez.
export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!secret()) return json({ error: "config" }, 500);

  const body = await readBody(req);
  const code = norm(body.code);
  const device = String(body.device || "").slice(0, 64);
  if (code.length < 6 || code.length > 20 || device.length < 8) return json({ error: "bad" }, 400);

  const s = store();
  const rec = await s.get(code, { type: "json" });
  if (!rec || rec.status === "revoked") return json({ error: "invalid" }, 403);
  // Código maestro: sirve en cualquier cantidad de dispositivos.
  if (rec.master) return json({ ok: true, code, token: sign(code, device) });
  // Si ya estaba activado en otro dispositivo, la licencia se mueve a este
  // y el anterior queda bloqueado la próxima vez que verifique.
  if (rec.status !== "used" || rec.device !== device) {
    if (rec.status === "used" && rec.device && rec.device !== device) rec.transfers = (rec.transfers || 0) + 1;
    rec.status = "used";
    rec.device = device;
    rec.activatedAt = new Date().toISOString();
    await s.setJSON(code, rec);
  }
  return json({ ok: true, code, token: sign(code, device) });
};

export const config = { path: "/api/activate" };
