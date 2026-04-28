import { create } from "zustand";
import type { AlarmEvent, BootstrapConfig, DeviceState } from "@/lib/contracts";

type TwinStoreState = {
  bootstrap?: BootstrapConfig;
  statesByTwinId: Record<string, DeviceState>;
  activeAlarmsByKey: Record<string, AlarmEvent>;
  selectedTwinId?: string;
  applyBootstrap: (cfg: BootstrapConfig) => void;
  applyStateDelta: (states: DeviceState[]) => void;
  applyAlarmEvents: (events: AlarmEvent[]) => void;
  selectTwin: (twinId: string | undefined) => void;
};

function alarmKey(e: AlarmEvent): string {
  return `${e.twinId}:${e.code}`;
}

export const useTwinStore = create<TwinStoreState>((set) => ({
  statesByTwinId: {},
  activeAlarmsByKey: {},
  applyBootstrap: (cfg) =>
    set(() => {
      const nextStates: Record<string, DeviceState> = {};
      for (const s of cfg.snapshot.states) nextStates[s.twinId] = s;

      const nextAlarms: Record<string, AlarmEvent> = {};
      for (const a of cfg.snapshot.activeAlarms) nextAlarms[alarmKey(a)] = a;

      return {
        bootstrap: cfg,
        statesByTwinId: nextStates,
        activeAlarmsByKey: nextAlarms,
      };
    }),
  applyStateDelta: (states) =>
    set((prev) => {
      const next = { ...prev.statesByTwinId };
      for (const s of states) next[s.twinId] = s;
      return { statesByTwinId: next };
    }),
  applyAlarmEvents: (events) =>
    set((prev) => {
      const next = { ...prev.activeAlarmsByKey };
      for (const e of events) {
        const key = alarmKey(e);
        if (e.type === "CLEAR") delete next[key];
        else next[key] = e;
      }
      return { activeAlarmsByKey: next };
    }),
  selectTwin: (twinId) => set({ selectedTwinId: twinId }),
}));

