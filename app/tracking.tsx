"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
const DeliveryMap = dynamic(() => import("./map"), { ssr: false });
export default function Tracking({
  order: o,
  bn,
}: {
  order: Record<string, any>;
  bn: boolean;
}) {
  const [sample, update] = useState<{
      lat: number;
      lng: number;
      at: number;
      accuracy: number | null;
    } | null>(null),
    [now, clock] = useState(0);
  useEffect(() => {
    const source = new EventSource("/api/tracking/" + o.id);
    source.onmessage = (e) => {
      update(JSON.parse(e.data));
      clock(Date.now());
    };
    const timer = setInterval(() => clock(Date.now()), 3000);
    return () => {
      source.close();
      clearInterval(timer);
    };
  }, [o.id]);
  const fresh = sample && sample.at > 0 && now - sample.at < 15000;
  return (
    <section aria-label={bn ? "রাইডারের অবস্থান" : "Rider tracking"}>
      <p>
        <b>
          {fresh
            ? bn
              ? "রাইডারের লাইভ অবস্থান"
              : "Live rider position"
            : bn
              ? "নতুন জিপিএস অবস্থানের অপেক্ষায়"
              : "Awaiting fresh GPS"}
        </b>
        {sample && sample.at > 0 && (
          <>
            {" "}
            ·{" "}
            {new Date(sample.at).toLocaleTimeString(bn ? "bn-BD" : "en-GB", {
              timeZone: "Asia/Dhaka",
            })}{" "}
            · {sample.lat.toFixed(5)}, {sample.lng.toFixed(5)}
          </>
        )}
      </p>
      <DeliveryMap
        bn={bn}
        point={{ lat: o.lat, lng: o.lng }}
        branch={{ lat: o.pharmacy_lat, lng: o.pharmacy_lng }}
        rider={sample?.at ? sample : undefined}
      />
    </section>
  );
}
