"use client";

import { useMemo } from "react";
import { TwinCanvas } from "@/twin/TwinCanvas";
import { twinBus } from "@/twin/bus";
import { useTwinRuntime } from "@/twin/use-twin-runtime";
import { useTwinStore } from "@/twin/store";

export function TwinApp() {
  useTwinRuntime();

  const bootstrap = useTwinStore((s) => s.bootstrap);
  const statesByTwinId = useTwinStore((s) => s.statesByTwinId);
  const activeAlarmsByKey = useTwinStore((s) => s.activeAlarmsByKey);
  const selectedTwinId = useTwinStore((s) => s.selectedTwinId);

  const alarmList = useMemo(() => Object.values(activeAlarmsByKey), [activeAlarmsByKey]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", height: "100vh" }}>
      <div style={{ minWidth: 0, background: "#0b0f14" }}>
        <TwinCanvas />
      </div>
      <div
        style={{
          borderLeft: "1px solid #1f2937",
          padding: 16,
          fontFamily: "var(--font-geist-sans)",
          color: "#e5e7eb",
          background: "#0b0f14",
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Twin Runtime</div>
        <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 12 }}>
          Scene: {bootstrap?.scene.name ?? "-"} ({bootstrap?.scene.id ?? "-"})
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Twins</div>
        <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
          {(bootstrap?.twins ?? []).map((t) => {
            const state = statesByTwinId[t.twinId];
            const selected = selectedTwinId === t.twinId;
            return (
              <button
                key={t.twinId}
                onClick={() => twinBus.emit("twin.focus", { twinId: t.twinId })}
                style={{
                  textAlign: "left",
                  padding: 10,
                  borderRadius: 10,
                  border: selected ? "1px solid #60a5fa" : "1px solid #1f2937",
                  background: "#0f172a",
                  color: "#e5e7eb",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t.name}</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  status: {state?.status ?? "-"} | temp: {state?.metrics.tempC?.toFixed?.(1) ?? "-"}°C
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Active Alarms</div>
        <div style={{ display: "grid", gap: 8 }}>
          {alarmList.length ? (
            alarmList.map((a) => (
              <div key={`${a.twinId}:${a.code}`} style={{ padding: 10, borderRadius: 10, border: "1px solid #7f1d1d", background: "#1f2937" }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  {a.code} ({a.level})
                </div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  twin: {a.twinId} | value: {a.value ?? "-"} | ts: {new Date(a.ts).toLocaleTimeString()}
                </div>
              </div>
            ))
          ) : (
            <div style={{ fontSize: 12, opacity: 0.7 }}>None</div>
          )}
        </div>

        <div style={{ marginTop: 16, fontSize: 12, opacity: 0.7 }}>提示：运行 worker 后会持续推送状态与告警。</div>
      </div>
    </div>
  );
}
