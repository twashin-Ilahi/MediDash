"use client";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import MapLegend from "./map-legend";
import { Bike, House, Plus } from "lucide-react";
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
    <div style={{ marginBlock: 14 }}>
      <APIProvider apiKey={key}>
        <Map
          style={{ height: 250 }}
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
          <AdvancedMarker position={point} title={bn ? "ডেলিভারি" : "Delivery"}>
            <House size={20} className="pin delivery-pin" />
          </AdvancedMarker>
          {branch && (
            <AdvancedMarker position={branch}>
              <Plus size={20} className="pin pharmacy-pin" />
            </AdvancedMarker>
          )}
          {rider && (
            <AdvancedMarker position={rider}>
              <Bike size={20} className="pin rider-pin" />
            </AdvancedMarker>
          )}
        </Map>
      </APIProvider>
      {branch && <MapLegend bn={bn} tracking={!!rider} />}
    </div>
  );
}
