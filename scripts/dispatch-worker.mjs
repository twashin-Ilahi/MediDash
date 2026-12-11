import { setTimeout as sleep } from "node:timers/promises";
const origin = process.env.APP_ORIGIN,
  token = process.env.DISPATCH_WORKER_TOKEN;
if (!origin || !token || token.length < 32)
  throw Error("Configure APP_ORIGIN and DISPATCH_WORKER_TOKEN");
while (true) {
  try {
    const result = await fetch(new URL("/api/desk", origin), {
      method: "POST",
      headers: {
        origin,
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify({ cmd: "dispatch-tick" }),
      signal: AbortSignal.timeout(15000),
    });
    if (!result.ok) console.error("Dispatch tick rejected", result.status);
  } catch {
    console.error("Dispatch tick unavailable");
  }
  await sleep(1500);
}
