"use client";

import { useEffect, useMemo } from "react";
import type { AlarmEvent, BootstrapConfig, DeviceState } from "@/lib/contracts";
import { twinBus } from "@/twin/bus";
import { useTwinStore } from "@/twin/store";

function parseJson<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function useTwinRuntime() {
  const applyBootstrap = useTwinStore((s) => s.applyBootstrap);
  const applyStateDelta = useTwinStore((s) => s.applyStateDelta);
  const applyAlarmEvents = useTwinStore((s) => s.applyAlarmEvents);
  const selectTwin = useTwinStore((s) => s.selectTwin);

  const apiBase = useMemo(() => "", []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const res = await fetch(`${apiBase}/api/config/bootstrap`, {
        cache: "no-store",
      });
      const cfg = (await res.json()) as BootstrapConfig;
      if (cancelled) return;

      applyBootstrap(cfg);
      twinBus.emit("scene.load", {
        sceneId: cfg.scene.id,
        mapping: cfg.mapping,
        binding: cfg.binding,
      });
      twinBus.emit("twin.setStateBatch", { states: cfg.snapshot.states });
      twinBus.emit("alarm.apply", { events: cfg.snapshot.activeAlarms });
    })();

    return () => {
      cancelled = true;
    };
  }, [apiBase, applyBootstrap]);

  useEffect(() => {
    const es = new EventSource(`${apiBase}/api/realtime/stream`);

    const onStateDelta = (ev: MessageEvent) => {
      const msg = parseJson<{ type: "state.delta"; states: DeviceState[] }>(ev.data);
      if (!msg) return;
      applyStateDelta(msg.states);
      twinBus.emit("twin.setStateBatch", { states: msg.states });
    };

    const onAlarmEvent = (ev: MessageEvent) => {
      const msg = parseJson<{ type: "alarm.event"; events: AlarmEvent[] }>(ev.data);
      if (!msg) return;
      applyAlarmEvents(msg.events);
      twinBus.emit("alarm.apply", { events: msg.events });
    };

    es.addEventListener("state.delta", onStateDelta as EventListener);
    es.addEventListener("alarm.event", onAlarmEvent as EventListener);

    return () => {
      es.removeEventListener("state.delta", onStateDelta as EventListener);
      es.removeEventListener("alarm.event", onAlarmEvent as EventListener);
      es.close();
    };
  }, [apiBase, applyAlarmEvents, applyStateDelta]);

  useEffect(() => {
    const onPicked = (e: { twinId: string }) => {
      selectTwin(e.twinId);
    };
    twinBus.on("twin.picked", onPicked);
    return () => {
      twinBus.off("twin.picked", onPicked);
    };
  }, [selectTwin]);
}
