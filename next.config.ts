import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/uploads/:folder(attendances|leaves|avatars|branding|logbooks)/:file",
        destination: "/api/uploads/:folder/:file",
      },
    ];
  },
};

export default nextConfig;
