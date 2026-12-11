export function chooseOffers(
  fleet: { id: string; minutes: number }[],
  wide: boolean,
) {
  const nearest = [...fleet].sort(
    (a, b) => a.minutes - b.minutes || a.id.localeCompare(b.id),
  )[0];
  return !wide && nearest && nearest.minutes <= 4
    ? [nearest.id]
    : fleet.map((r) => r.id);
}
export function fare(meters: number, date: Date) {
  const hour = (date.getUTCHours() + 6) % 24;
  return (
    4000 +
    Math.round(Math.max(0, meters - 2000) * 1.2) +
    (hour >= 23 || hour < 6 ? 1500 : 0)
  );
}
export function arrival(prep: number, pickup: number, journey: number) {
  return Math.ceil(Math.max(prep, pickup) + 1 + journey + 2);
}
