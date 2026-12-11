import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { transaction, positions } from "../../../../lib/db";
export const dynamic = "force-dynamic";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params,
    token = createHash("sha256")
      .update(req.cookies.get("md_session")?.value || "")
      .digest("hex");
  const snapshot = () =>
    transaction(
      async (q) =>
        (
          await q.query(
            `select r.id,r.lat,r.lng,r.accuracy,r.sample_at as at from desk.session s join desk.actor a on a.id=s.actor join desk.orders o on o.id=$2 join desk.actor r on r.id=o.rider where s.token=$1 and s.expires>$3 and (o.patient=a.id or o.rider=a.id or (a.role='admin' and a.branch=o.branch)) and o.status in ('assigned','picked')`,
            [token, id, Date.now()],
          )
        ).rows[0],
    );
  const first = await snapshot();
  if (!first) return new Response(null, { status: 404 });
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let closed = false,
        pending = false,
        last = "";
      const send = (p: typeof first) => {
        const data = JSON.stringify({
          lat: p.lat,
          lng: p.lng,
          at: Number(p.at),
          accuracy: p.accuracy,
        });
        controller.enqueue(
          encoder.encode(
            last === data ? ": heartbeat\n\n" : "data: " + data + "\n\n",
          ),
        );
        last = data;
      };
      const refresh = async () => {
        if (closed || pending) return;
        pending = true;
        try {
          const p = await snapshot();
          if (closed) return;
          if (!p || p.id !== first.id) {
            stop();
            return;
          }
          send(p);
        } catch {
          stop();
        } finally {
          pending = false;
        }
      };
      const timer = setInterval(refresh, 5000);
      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        positions.off(first.id, refresh);
        req.signal.removeEventListener("abort", stop);
        controller.close();
      };
      positions.on(first.id, refresh);
      req.signal.addEventListener("abort", stop, { once: true });
      send(first);
      void refresh();
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
