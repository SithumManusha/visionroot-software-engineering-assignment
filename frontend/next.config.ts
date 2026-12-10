import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output = small self-contained server, used by the Docker image.
  output: "standalone",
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
