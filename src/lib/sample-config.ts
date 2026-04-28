import type { BootstrapConfig } from "@/lib/contracts";
import { getSnapshot } from "@/lib/realtime-hub";

export function buildSampleBootstrap(): BootstrapConfig {
  const snapshot = getSnapshot();

  return {
    scene: {
      id: "scene-demo-001",
      name: "Demo Scene",
    },
    twins: [
      {
        twinId: "motor-01",
        name: "Motor-01",
      },
    ],
    mapping: {
      "motor-01": ["Motor_01"],
    },
    binding: {
      statusColors: {
        RUNNING: "#22c55e",
        STOPPED: "#94a3b8",
        FAULT: "#ef4444",
      },
      alarm: {
        code: "OVER_TEMP",
        onColor: "#ef4444",
      },
    },
    snapshot,
  };
}

