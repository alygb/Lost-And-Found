import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Lets a phone on the same Wi-Fi open the dev server (npm run dev) to test QR scanning
  allowedDevOrigins: ["192.168.1.15", "192.168.137.1"],
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
