import "./style.css";
export const viewport = { themeColor: "#006553" };
export const metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MediDash" },
  icons: { apple: "/icon-192.png" },
  title: "MediDash · Pharmacy delivery",
  description: "Bilingual pharmacy delivery workspace for Bangladesh",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
