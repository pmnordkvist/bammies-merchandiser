import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 1. Fixes the "500" errors when calling events/actions
  experimental: {
    serverActions: {
      allowedOrigins: ['merchandiser.thebammies.com'],
    },
  },

  // 2. Fixes the "Unauthorized" WebSocket/HMR errors
  allowedDevOrigins: ['merchandiser.thebammies.com'],

  // 3. Optional: If you use Turbopack (default in v16), ensure it's not restricted
  turbopack: {
    // custom rules if needed
  },

  // 4. Custom Headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [{ key: "Cache-Control", value: "no-transform" }],
      },
    ];
  },
};

export default nextConfig;