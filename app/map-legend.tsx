import { Bike, House, Plus } from "lucide-react";
export default function MapLegend({
  bn,
  tracking = false,
}: {
  bn: boolean;
  tracking?: boolean;
}) {
  return (
    <ul
      className="map-legend"
      aria-label={bn ? "মানচিত্রের চিহ্ন" : "Map legend"}
    >
      <li>
        <Plus size={16} className="pharmacy-pin" />
        {bn ? "ফার্মেসি" : "Pharmacy"}
      </li>
      {tracking && (
        <li>
          <Bike size={16} className="rider-pin" />
          {bn ? "রাইডার" : "Rider"}
        </li>
      )}
      <li>
        <House size={16} className="delivery-pin" />
        {bn ? "ডেলিভারি ঠিকানা" : "Drop-off"}
      </li>
    </ul>
  );
}
