import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Paylaşım görselleri yazı tipini node_modules'tan okur (lib/og/fonts); sunucu paketine dahil edilsin
  outputFileTracingIncludes: {
    "/**/opengraph-image*": ["./node_modules/@fontsource/anton/files/anton-latin*-400-normal.woff"],
  },
};

export default nextConfig;
