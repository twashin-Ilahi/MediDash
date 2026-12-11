export function normalizeBangladeshPhone(value: unknown) {
  if (typeof value !== "string") return null;
  const phone = value
    .trim()
    .replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)))
    .replace(/[ -]/g, "");
  if (!/^(?:\+8801|01)[3-9]\d{8}$/.test(phone)) return null;
  return phone.startsWith("+") ? phone : "+88" + phone;
}
