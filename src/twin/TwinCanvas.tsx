"use client";

import { useEffect, useMemo, useRef } from "react";
import * as pc from "playcanvas";
import type { AlarmEvent, BootstrapConfig, DeviceState, TwinStatus } from "@/lib/contracts";
import { twinBus } from "@/twin/bus";

type Runtime = {
  app: pc.Application;
  cameraEntity: pc.Entity;
  root: pc.Entity;
  flashTimeS: number;
  mapping: BootstrapConfig["mapping"];
  binding: BootstrapConfig["binding"];
  twinIdByNodeKey: Map<string, string>;
  entityByNodeKey: Map<string, pc.Entity>;
  materialByNodeKey: Map<string, pc.StandardMaterial>;
  flashingNodeKeys: Set<string>;
};

function hexToColor(hex: string): pc.Color {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  return new pc.Color(r, g, b);
}

function statusColor(binding: BootstrapConfig["binding"], status: TwinStatus): pc.Color {
  return hexToColor(binding.statusColors[status]);
}

function applyMaterialColor(mat: pc.StandardMaterial, color: pc.Color) {
  mat.diffuse = color;
  mat.update();
}

function focusOnEntity(app: pc.Application, cameraEntity: pc.Entity, target: pc.Entity) {
  const aabb = target.render?.meshInstances?.[0]?.aabb;
  if (!aabb) return;

  const center = aabb.center.clone();
  const radius = aabb.halfExtents.length();
  const distance = Math.max(2, radius * 3);

  cameraEntity.setPosition(center.x + distance, center.y + distance, center.z + distance);
  cameraEntity.lookAt(center);
  app.renderNextFrame = true;
}

export function TwinCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<Runtime | null>(null);

  const defaultBinding = useMemo<BootstrapConfig["binding"]>(
    () => ({
      statusColors: {
        RUNNING: "#22c55e",
        STOPPED: "#94a3b8",
        FAULT: "#ef4444",
      },
      alarm: { code: "OVER_TEMP", onColor: "#ef4444" },
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const app = new pc.Application(canvas, {
      mouse: new pc.Mouse(canvas),
      touch: new pc.TouchDevice(canvas),
      graphicsDeviceOptions: { antialias: true, alpha: false },
    });

    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    app.start();

    const root = new pc.Entity("TwinRoot");
    app.root.addChild(root);

    const cameraEntity = new pc.Entity("Camera");
    cameraEntity.addComponent("camera", {
      clearColor: new pc.Color(0.05, 0.06, 0.08),
      farClip: 1000,
    });
    cameraEntity.setPosition(4, 4, 6);
    cameraEntity.lookAt(new pc.Vec3(0, 0, 0));
    root.addChild(cameraEntity);

    const lightEntity = new pc.Entity("Light");
    lightEntity.addComponent("light", { type: "directional", intensity: 2 });
    lightEntity.setEulerAngles(45, 45, 0);
    root.addChild(lightEntity);

    const grid = new pc.Entity("Ground");
    grid.addComponent("render", { type: "plane" });
    const gridMat = new pc.StandardMaterial();
    gridMat.diffuse = new pc.Color(0.12, 0.14, 0.16);
    gridMat.update();
    grid.render!.material = gridMat;
    grid.setLocalScale(12, 1, 12);
    root.addChild(grid);

    const motor = new pc.Entity("Motor_01");
    motor.addComponent("render", { type: "box" });
    motor.setPosition(0, 0.5, 0);
    const motorMat = new pc.StandardMaterial();
    motorMat.diffuse = hexToColor(defaultBinding.statusColors.STOPPED);
    motorMat.update();
    motor.render!.material = motorMat;
    root.addChild(motor);

    const runtime: Runtime = {
      app,
      cameraEntity,
      root,
      flashTimeS: 0,
      mapping: {},
      binding: defaultBinding,
      twinIdByNodeKey: new Map(),
      entityByNodeKey: new Map([["Motor_01", motor]]),
      materialByNodeKey: new Map([["Motor_01", motorMat]]),
      flashingNodeKeys: new Set(),
    };
    runtimeRef.current = runtime;

    const resize = () => {
      const parent = canvas.parentElement;
      const width = parent?.clientWidth ?? window.innerWidth;
      const height = parent?.clientHeight ?? window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      app.resizeCanvas(width, height);
      app.renderNextFrame = true;
    };
    resize();
    window.addEventListener("resize", resize);

    const picker = new pc.Picker(app, canvas.width, canvas.height);
    const onDown = (e: MouseEvent) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
      const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
      picker.resize(canvas.width, canvas.height);
      picker.prepare(rt.cameraEntity.camera!, rt.app.scene);
      const selection = picker.getSelection(x, y);
      const first = selection?.[0];
      const nodeName = (first as unknown as { node?: { name?: string } })?.node?.name;
      if (!nodeName) return;
      const twinId = rt.twinIdByNodeKey.get(nodeName);
      if (!twinId) return;
      twinBus.emit("twin.picked", { twinId });
    };
    canvas.addEventListener("mousedown", onDown);

    const onSceneLoad = (payload: { sceneId: string; mapping: BootstrapConfig["mapping"]; binding: BootstrapConfig["binding"] }) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      rt.mapping = payload.mapping;
      rt.binding = payload.binding;
      rt.twinIdByNodeKey.clear();
      for (const [twinId, nodeKeys] of Object.entries(payload.mapping)) {
        for (const nodeKey of nodeKeys) rt.twinIdByNodeKey.set(nodeKey, twinId);
      }
    };

    const onStateBatch = (payload: { states: DeviceState[] }) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      for (const state of payload.states) {
        const nodeKeys = rt.mapping[state.twinId] ?? [];
        for (const nodeKey of nodeKeys) {
          const mat = rt.materialByNodeKey.get(nodeKey);
          if (!mat) continue;
          if (rt.flashingNodeKeys.has(nodeKey)) continue;
          applyMaterialColor(mat, statusColor(rt.binding, state.status));
        }
      }
      rt.app.renderNextFrame = true;
    };

    const onAlarmApply = (payload: { events: AlarmEvent[] }) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      for (const ev of payload.events) {
        if (ev.code !== rt.binding.alarm.code) continue;
        const nodeKeys = rt.mapping[ev.twinId] ?? [];
        for (const nodeKey of nodeKeys) {
          if (ev.type === "CLEAR") rt.flashingNodeKeys.delete(nodeKey);
          else rt.flashingNodeKeys.add(nodeKey);
        }
      }
    };

    const onFocus = (payload: { twinId: string }) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      const nodeKey = (rt.mapping[payload.twinId] ?? [])[0];
      if (!nodeKey) return;
      const entity = rt.entityByNodeKey.get(nodeKey);
      if (!entity) return;
      focusOnEntity(rt.app, rt.cameraEntity, entity);
    };

    twinBus.on("scene.load", onSceneLoad);
    twinBus.on("twin.setStateBatch", onStateBatch);
    twinBus.on("alarm.apply", onAlarmApply);
    twinBus.on("twin.focus", onFocus);

    const update = (dt: number) => {
      const rt = runtimeRef.current;
      if (!rt) return;
      if (!rt.flashingNodeKeys.size) return;
      rt.flashTimeS += dt;
      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(rt.flashTimeS * 8));
      const alarmColor = hexToColor(rt.binding.alarm.onColor);
      for (const nodeKey of rt.flashingNodeKeys) {
        const mat = rt.materialByNodeKey.get(nodeKey);
        if (!mat) continue;
        mat.emissive = new pc.Color(alarmColor.r * pulse, alarmColor.g * pulse, alarmColor.b * pulse);
        mat.diffuse = alarmColor;
        mat.update();
      }
      rt.app.renderNextFrame = true;
    };

    app.on("update", update);

    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("mousedown", onDown);
      twinBus.off("scene.load", onSceneLoad);
      twinBus.off("twin.setStateBatch", onStateBatch);
      twinBus.off("alarm.apply", onAlarmApply);
      twinBus.off("twin.focus", onFocus);
      app.off("update", update);
      app.destroy();
      runtimeRef.current = null;
    };
  }, [defaultBinding]);

  return <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />;
}
