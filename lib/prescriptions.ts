import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
const execute = promisify(execFile);
function bucket() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error("Storage unavailable");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from("prescriptions");
}
export async function savePrescription(
  owner: string,
  key: string,
  data: string,
) {
  const [meta, encoded] = data.split(",");
  const type = meta.slice(5, -7),
    bytes = Buffer.from(encoded, "base64");
  const dir = await mkdtemp(join(tmpdir(), "medidash-rx-"));
  try {
    const file = join(dir, "document");
    await writeFile(file, bytes, { mode: 0o600 });
    await execute("clamdscan", ["--fdpass", "--no-summary", file], {
      timeout: 15000,
      maxBuffer: 4096,
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  const path =
    owner + "/" + key + "/" + createHash("sha256").update(bytes).digest("hex");
  const { error } = await bucket().upload(path, bytes, {
    contentType: type,
    upsert: true,
  });
  if (error) throw Error("Storage unavailable");
  return "object:" + path;
}
export async function readPrescription(ref: string) {
  if (!ref.startsWith("object:")) return ref;
  const { data, error } = await bucket().download(ref.slice(7));
  if (error || !data) throw Error("Storage unavailable");
  return (
    "data:" +
    data.type +
    ";base64," +
    Buffer.from(await data.arrayBuffer()).toString("base64")
  );
}
