import mitt from "mitt";
import type { AlarmEvent, BootstrapConfig, DeviceState } from "@/lib/contracts";

export type TwinBusEvents = {
  "scene.load": {
    sceneId: string;
    mapping: BootstrapConfig["mapping"];
    binding: BootstrapConfig["binding"];
  };
  "twin.setStateBatch": { states: DeviceState[] };
  "alarm.apply": { events: AlarmEvent[] };
  "twin.focus": { twinId: string };
  "twin.picked": { twinId: string };
};

export const twinBus = mitt<TwinBusEvents>();
