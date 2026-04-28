import type { AlarmEvent, DeviceState, RealtimeMessage } from "@/lib/contracts";

type SseClient = {
  id: string;
  enqueue: (data: string) => void;
};

type HubState = {
  clients: Map<string, SseClient>;
  snapshot: {
    statesByTwinId: Map<string, DeviceState>;
    activeAlarmsByKey: Map<string, AlarmEvent>;
  };
};

const globalKey = "__twin_realtime_hub__";

function getHubState(): HubState {
  const g = globalThis as unknown as Record<string, HubState | undefined>;
  if (!g[globalKey]) {
    g[globalKey] = {
      clients: new Map(),
      snapshot: {
        statesByTwinId: new Map(),
        activeAlarmsByKey: new Map(),
      },
    };
  }
  return g[globalKey]!;
}

function alarmKey(e: AlarmEvent): string {
  return `${e.twinId}:${e.code}`;
}

function toSseData(msg: RealtimeMessage): string {
  return `event: ${msg.type}\ndata: ${JSON.stringify(msg)}\n\n`;
}

export function subscribeSse(client: SseClient): () => void {
  const hub = getHubState();
  hub.clients.set(client.id, client);
  return () => {
    hub.clients.delete(client.id);
  };
}

export function publishRealtime(msg: RealtimeMessage): void {
  const hub = getHubState();

  if (msg.type === "state.delta") {
    for (const s of msg.states) hub.snapshot.statesByTwinId.set(s.twinId, s);
  }

  if (msg.type === "alarm.event") {
    for (const e of msg.events) {
      const key = alarmKey(e);
      if (e.type === "CLEAR") hub.snapshot.activeAlarmsByKey.delete(key);
      else hub.snapshot.activeAlarmsByKey.set(key, e);
    }
  }

  const data = toSseData(msg);
  for (const client of hub.clients.values()) client.enqueue(data);
}

export function getSnapshot(): { states: DeviceState[]; activeAlarms: AlarmEvent[] } {
  const hub = getHubState();
  return {
    states: Array.from(hub.snapshot.statesByTwinId.values()),
    activeAlarms: Array.from(hub.snapshot.activeAlarmsByKey.values()),
  };
}

