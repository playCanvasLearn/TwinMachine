export type TwinStatus = "RUNNING" | "STOPPED" | "FAULT";

export type DeviceState = {
  twinId: string;
  status: TwinStatus;
  metrics: {
    tempC: number;
    running: boolean;
  };
  quality: {
    online: boolean;
    ts: number;
    latencyMs?: number;
  };
};

export type AlarmLevel = "WARN" | "CRIT";
export type AlarmType = "RAISE" | "CLEAR" | "UPDATE";

export type AlarmEvent = {
  twinId: string;
  code: "OVER_TEMP";
  level: AlarmLevel;
  type: AlarmType;
  ts: number;
  value?: number;
};

export type RealtimeMessage =
  | {
      type: "state.delta";
      states: DeviceState[];
    }
  | {
      type: "alarm.event";
      events: AlarmEvent[];
    }
  | {
      type: "presence.online";
      twins: Array<{ twinId: string; online: boolean; ts: number }>;
    };

export type BootstrapConfig = {
  scene: {
    id: string;
    name: string;
  };
  twins: Array<{
    twinId: string;
    name: string;
  }>;
  mapping: Record<string, string[]>;
  binding: {
    statusColors: Record<TwinStatus, string>;
    alarm: {
      code: "OVER_TEMP";
      onColor: string;
    };
  };
  snapshot: {
    states: DeviceState[];
    activeAlarms: AlarmEvent[];
  };
};

