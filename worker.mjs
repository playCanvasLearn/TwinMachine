const baseUrl = process.env.TWIN_BASE_URL ?? "http://localhost:3000";

const twinId = "motor-01";

let running = false;
let tempC = 30;
let overTempSince = null;
let alarmActive = false;

function now() {
  return Date.now();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function publish(msg) {
  const res = await fetch(`${baseUrl}/api/realtime/publish`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(msg),
  });
  if (!res.ok) throw new Error(`publish failed: ${res.status}`);
}

function stepTemp() {
  const drift = running ? 0.6 : -0.8;
  const noise = (Math.random() - 0.5) * 1.5;
  tempC = Math.max(20, Math.min(110, tempC + drift + noise));
}

function computeStatus() {
  if (alarmActive) return "FAULT";
  return running ? "RUNNING" : "STOPPED";
}

async function main() {
  await publish({
    type: "presence.online",
    twins: [{ twinId, online: true, ts: now() }],
  });

  setInterval(() => {
    running = !running;
  }, 12000);

  while (true) {
    stepTemp();

    const ts = now();
    const over = tempC >= 90;
    if (over && overTempSince === null) overTempSince = ts;
    if (!over) overTempSince = null;

    const shouldAlarm = overTempSince !== null && ts - overTempSince >= 10000;

    if (shouldAlarm && !alarmActive) {
      alarmActive = true;
      await publish({
        type: "alarm.event",
        events: [
          {
            twinId,
            code: "OVER_TEMP",
            level: "CRIT",
            type: "RAISE",
            ts,
            value: Number(tempC.toFixed(1)),
          },
        ],
      });
    }

    if (!shouldAlarm && alarmActive) {
      alarmActive = false;
      await publish({
        type: "alarm.event",
        events: [
          {
            twinId,
            code: "OVER_TEMP",
            level: "CRIT",
            type: "CLEAR",
            ts,
            value: Number(tempC.toFixed(1)),
          },
        ],
      });
    }

    await publish({
      type: "state.delta",
      states: [
        {
          twinId,
          status: computeStatus(),
          metrics: { tempC: Number(tempC.toFixed(1)), running },
          quality: { online: true, ts },
        },
      ],
    });

    await sleep(1000);
  }
}

main().catch((e) => {
  process.stderr.write(`${e?.stack ?? e}\n`);
  process.exit(1);
});

