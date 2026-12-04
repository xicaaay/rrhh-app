import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Imagen de Docker mínima para Cloud Run (.next/standalone + server.js).
  output: "standalone",
  cacheComponents: true,
  // CV y entregas de evaluaciones (10 MB por archivo, hasta 5 archivos en una entrega).
  experimental: {
    serverActions: { bodySizeLimit: "55mb" },
    proxyClientMaxBodySize: "55mb",
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
