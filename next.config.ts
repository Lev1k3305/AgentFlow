import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable turbopack root to resolve lockfile ambiguity
  // @ts-ignore // turbopack config is not yet typed in Next.js
  experimental: {
// @ts-ignore // turbopack config is not yet typed in Next.js
    turbopack: {
      root: "./",
    },
  },
  // Add other config options here if needed

  /* config options here */
};

export default nextConfig;
