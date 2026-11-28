import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

export const store = () => getStore({ name: "codes", consistency: "strong" });

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

// "mr-ab12-cd34" -> "MRAB12CD34"
export const norm = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export const pretty = (c) => `${c.slice(0, 2)}-${c.slice(2, 6)}-${c.slice(6, 10)}`;

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = () => {
  let s = "MR";
  for (let i = 0; i < 8; i++) s += ALPHA[crypto.randomInt(ALPHA.length)];
  return s;
};

export const secret = () => process.env.TOKEN_SECRET || "";

export const sign = (code, device) =>
  crypto.createHmac("sha256", secret()).update(`${code}|${device}`).digest("hex");

export const safeEq = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const readBody = async (req) => {
  try {
    return await req.json();
  } catch {
    return {};
  }
};
