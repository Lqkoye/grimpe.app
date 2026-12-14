// Nobbo · fonction serveur « ics » : le calendrier des séances prévues, à s'abonner depuis Agenda / Google Agenda.
// Adresse : <projet>/functions/v1/ics?k=<jeton secret> (jeton donné par rpc/calendar_token). Pas de compte requis.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const KIND: Record<string, string> = { bloc: "Bloc", renfo: "Renfo", mixte: "Bloc + renfo" };

Deno.serve(async (req) => {
  const k = new URL(req.url).searchParams.get("k") ?? "";
  if (!/^[0-9a-f]{36}$/.test(k)) return new Response("Adresse invalide", { status: 404 });
  const { data: tok } = await db.from("calendar_tokens").select("user_id").eq("token", k).maybeSingle();
  if (!tok) return new Response("Adresse inconnue", { status: 404 });

  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data: mine } = await db.from("plan_members").select("plan_id,status").eq("user_id", tok.user_id).neq("status", "no");
  const ids = (mine ?? []).map((m) => m.plan_id);
  const { data: plans } = ids.length
    ? await db.from("plans").select("id,title,starts_at,duration,gym,kind,note,cancelled,updated_at").in("id", ids).gt("starts_at", since)
    : { data: [] };

  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nobbo//Seances prevues//FR", "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Nobbo", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const p of plans ?? []) {
    const a = new Date(p.starts_at), b = new Date(a.getTime() + (p.duration || 120) * 60e3);
    const st = (mine ?? []).find((m) => m.plan_id === p.id)?.status;
    lines.push("BEGIN:VEVENT", `UID:${p.id}@nobbo`, `DTSTAMP:${stamp(new Date(p.updated_at))}`, `DTSTART:${stamp(a)}`, `DTEND:${stamp(b)}`,
      `SUMMARY:${esc((p.title || "") || "Séance " + (KIND[p.kind] ?? "d'escalade"))}`,
      ...(p.gym ? [`LOCATION:${esc(p.gym)}`] : []), ...(p.note ? [`DESCRIPTION:${esc(p.note)}`] : []),
      `STATUS:${p.cancelled ? "CANCELLED" : st === "yes" ? "CONFIRMED" : "TENTATIVE"}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "max-age=900" },
  });
});
