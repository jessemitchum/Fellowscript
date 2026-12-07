// Fellowscript: hands out a short-lived pass (Daily "meeting token") for a group's private video room.
// Only signed-in members of that group get one. Leaders get "owner" passes.
// The Daily API key comes from the group's saved key (Group › Video call) or, if none,
// from the DAILY_API_KEY secret you set in Supabase › Edge Functions › Secrets.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await admin.auth.getUser(jwt);
    const user = who?.user;
    if (!user) return reply({ error: "Sign in first" }, 401);

    const { group_id, check } = await req.json().catch(() => ({}));
    if (typeof group_id !== "string" || !/^[0-9a-f-]{36}$/.test(group_id)) return reply({ error: "Which group?" }, 400);

    const { data: m } = await admin.from("members").select("role").eq("group_id", group_id).eq("user_id", user.id).maybeSingle();
    if (!m) return reply({ error: "You're not in this group" }, 403);
    const { data: g } = await admin.from("groups").select("call_url").eq("id", group_id).maybeSingle();
    const room = (g?.call_url || "").match(/^https:\/\/[a-z0-9-]+\.daily\.co\/([A-Za-z0-9_-]{1,64})$/)?.[1];

    const { data: k } = await admin.from("group_call_keys").select("api_key").eq("group_id", group_id).maybeSingle();
    const key = k?.api_key || Deno.env.get("DAILY_API_KEY") || "";
    const mode = k?.api_key ? "group" : key ? "shared" : "none";
    if (check) return reply({ mode, room: !!room });
    if (!room) return reply({ error: "This group has no Daily room link" }, 400);

    // Video shows someone's face and voice, so it needs the same agreement as notes, and a parent's
    // permission for young people. (Skipped if the database doesn't have the privacy table yet.)
    const { data: pv, error: pe } = await admin.from("privacy").select("minor_until, parent_ok_at").eq("user_id", user.id).maybeSingle();
    if (!pe) {
      if (!pv) return reply({ error: "Agree to the privacy notice first: open the Notes tab in Fellowscript." }, 403);
      if (pv.minor_until && new Date(pv.minor_until) > new Date() && !pv.parent_ok_at)
        return reply({ error: "A parent or guardian needs to give permission first. Your group leader can record it." }, 403);
    }
    if (!key) return reply({ token: null, mode });          // no key: the room must be public

    const { data: p } = await admin.from("profiles").select("first_name,last_initial").eq("id", user.id).maybeSingle();
    const name = p ? `${p.first_name} ${p.last_initial}.` : "Guest";
    const r = await fetch("https://api.daily.co/v1/meeting-tokens", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ properties: {
        room_name: room, user_name: name, user_id: user.id.slice(0, 36),
        is_owner: m.role === "leader", exp: Math.floor(Date.now() / 1000) + 4 * 3600,
      } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) return reply({ error: `Daily didn't give a pass (${r.status}). Check the Daily API key and that the room belongs to that Daily account.` }, 502);
    return reply({ token: j.token, mode });
  } catch (e) {
    console.error(e);
    return reply({ error: "The video pass couldn't be made. Please try again." }, 500);
  }
});
