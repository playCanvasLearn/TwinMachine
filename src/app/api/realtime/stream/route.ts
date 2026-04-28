import type { RealtimeMessage } from "@/lib/contracts";
import { getSnapshot, subscribeSse } from "@/lib/realtime-hub";

export const runtime = "nodejs";

function asSse(msg: RealtimeMessage): string {
  return `event: ${msg.type}\ndata: ${JSON.stringify(msg)}\n\n`;
}

export async function GET(req: Request) {
  const accept = req.headers.get("accept") ?? "";
  if (!accept.includes("text/event-stream")) {
    return new Response("Expected text/event-stream", { status: 406 });
  }

  const encoder = new TextEncoder();
  const clientId = crypto.randomUUID();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enqueue = (data: string) => controller.enqueue(encoder.encode(data));
      const unsubscribe = subscribeSse({ id: clientId, enqueue });

      enqueue(`event: ready\ndata: {"clientId":"${clientId}"}\n\n`);

      const snapshot = getSnapshot();
      if (snapshot.states.length) {
        enqueue(asSse({ type: "state.delta", states: snapshot.states }));
      }
      if (snapshot.activeAlarms.length) {
        enqueue(asSse({ type: "alarm.event", events: snapshot.activeAlarms }));
      }

      const keepAlive = setInterval(() => {
        enqueue(`event: ping\ndata: {}\n\n`);
      }, 15000);

      req.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        unsubscribe();
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
}

