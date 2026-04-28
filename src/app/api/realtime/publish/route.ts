import type { RealtimeMessage } from "@/lib/contracts";
import { publishRealtime } from "@/lib/realtime-hub";

export const runtime = "nodejs";

function isRealtimeMessage(input: unknown): input is RealtimeMessage {
  if (!input || typeof input !== "object") return false;
  const any = input as Record<string, unknown>;
  const type = any.type;
  if (type === "state.delta") return Array.isArray(any.states);
  if (type === "alarm.event") return Array.isArray(any.events);
  if (type === "presence.online") return Array.isArray(any.twins);
  return false;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as unknown;
  if (!isRealtimeMessage(body)) return Response.json({ ok: false }, { status: 400 });

  publishRealtime(body);
  return Response.json({ ok: true });
}

