import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";

const project = "my-messenger-2cbdf";
const keys = createRemoteJWKSet(new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
));
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store"
};
const reply = (status: number, data: unknown = {}) =>
  Response.json(data, { status, headers: cors });

Deno.serve(async req => {
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401);
  // Only accept Firebase ID tokens issued for Vibe, never caller-supplied UIDs.
  const verified = await jwtVerify(token, keys, {
    algorithms: ["RS256"], audience: project, issuer: "https://securetoken.google.com/" + project,
    requiredClaims: ["sub", "exp", "iat", "auth_time", "email"]
  }).catch(() => null);
  const uid = verified?.payload.sub;
  const email = verified?.payload.email;
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid) || typeof email !== "string") return reply(401);

  const input = await req.json().catch(() => null);
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  const url = new URL("/rest/v1/directory", Deno.env.get("SUPABASE_URL"));
  if (input?.action === "sync" && typeof input.nick === "string") {
    const row = { uid, email, nick: input.nick.trim().slice(0, 128) || null };
    const res = await fetch(url, {
      method: "POST", headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(row)
    });
    return reply(res.ok ? 200 : 502);
  }
  const q = input?.action === "search" && typeof input.q === "string" && input.q.trim().toLowerCase();
  if (!q || q.length < 2 || q.length > 128 || /[\x00-\x1f*]/.test(q)) return reply(400);
  url.searchParams.set("select", "uid,nick,email");
  url.searchParams.set("uid", "neq." + uid);
  url.searchParams.set("search_text", "like.%" + q.replace(/[\\%_]/g, "\\$&") + "%");
  url.searchParams.set("limit", "10");
  url.searchParams.set("order", "nick.asc,email.asc");
  const res = await fetch(url, { headers });
  return res.ok ? reply(200, await res.json()) : reply(502);
});
