import { parse as parseHTML, type DefaultTreeAdapterMap } from "parse5";
type HtmlNode = DefaultTreeAdapterMap["node"];
function* nodes(root: HtmlNode): Generator<HtmlNode> {
  const stack = [root];
  while (stack.length) {
    const n = stack.pop()!;
    yield n;
    if ("childNodes" in n)
      for (let i = n.childNodes.length - 1; i >= 0; i--)
        stack.push(n.childNodes[i]);
  }
}
function tableRows(html: string) {
  const table = Array.from(nodes(parseHTML(html))).find(
    (n) => n.nodeName === "table",
  );
  if (!table) return [];
  const rows = Array.from(nodes(table))
    .filter((n) => n.nodeName === "tr")
    .map((r) =>
      Array.from(nodes(r))
        .filter((n) => n.nodeName === "th" || n.nodeName === "td")
        .map((c) =>
          Array.from(nodes(c))
            .map((n) => ("value" in n ? n.value : ""))
            .join("")
            .trim(),
        ),
    );
  const keys = rows.shift()?.map((k) => k.toLowerCase()) ?? [];
  return rows.map((values) =>
    Object.fromEntries(values.map((v, i) => [keys[i], v])),
  );
}
import { parse } from "csv-parse/sync";
import { z } from "zod";
export const inventoryRow = z.object({
  name: z.string().trim().min(1).max(120),
  generic: z.string().trim().min(1).max(220),
  lot: z.string().trim().min(1).max(80).optional(),
  maker: z.string().trim().min(1).max(120),
  form: z.string().trim().min(1).max(120),
  price: z.coerce.number().int().min(1).max(10000000),
  stock: z.coerce.number().int().min(0).max(1000000),
  rx: z.union([
    z.boolean(),
    z.enum(["true", "false"]).transform((s) => s === "true"),
  ]),
});
export async function previewPartnerFeed() {
  const configured = process.env.APPROVED_CATALOG_FEED_URL;
  if (!configured) throw Error("Feed is not configured");
  const source = new URL(configured);
  if (source.protocol !== "https:" || source.username || source.password)
    throw Error("Invalid feed");
  const response = await fetch(source, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
    headers: { "User-Agent": "MediDash-Catalog/1.0" },
  });
  if (!response.ok || !response.body) throw Error("Feed unavailable");
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  while (true) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    size += chunk.byteLength;
    if (size > 2_000_000) throw Error("Feed exceeds limit");
    parts.push(chunk);
  }
  const raw = Buffer.concat(parts).toString("utf8"),
    type = response.headers.get("content-type") || "";
  let records: unknown;
  if (type.includes("json")) records = JSON.parse(raw);
  else if (type.includes("html")) records = tableRows(raw);
  else
    records = parse(raw, { columns: true, bom: true, skip_empty_lines: true });
  return z.array(inventoryRow).min(1).max(500).parse(records);
}
