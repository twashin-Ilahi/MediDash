"use client";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
interface Point {
  lat: number;
  lng: number;
}
export default function DeliveryMap({
  point,
  branch,
  rider,
  onPick,
  bn,
}: {
  point: Point;
  branch?: Point;
  rider?: Point;
  onPick?: (p: Point) => void;
  bn: boolean;
}) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  return (
    <div style={{ height: 250, marginBlock: 14 }}>
      <APIProvider apiKey={key}>
        <Map
          defaultCenter={point}
          defaultZoom={15}
          mapId={process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
          disableDefaultUI
          zoomControl
          restriction={{
            latLngBounds: {
              north: 26.64,
              south: 20.34,
              east: 92.67,
              west: 88.01,
            },
          }}
          onClick={(e) => {
            if (e.detail.latLng) onPick?.(e.detail.latLng);
          }}
        >
          <AdvancedMarker
            position={point}
            title={bn ? "ডেলিভারি" : "Delivery"}
          />
          {branch && (
            <AdvancedMarker position={branch}>
              <span className="pin">✚</span>
            </AdvancedMarker>
          )}
          {rider && (
            <AdvancedMarker position={rider}>
              <span className="pin">{bn ? "রাইডার" : "Rider"}</span>
            </AdvancedMarker>
          )}
        </Map>
      </APIProvider>
    </div>
  );
}
