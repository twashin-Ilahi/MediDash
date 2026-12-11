import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MediDash Bangladesh",
    short_name: "MediDash",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f9f6",
    theme_color: "#006553",
    icons: [192, 512].map((size) => ({
      src: "/icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any",
    })),
  };
}
