/** @type {import('next').NextConfig} */
const nextConfig = {
  // API Routeで大きなファイルを受け取るためbodySizeLimit拡張
  experimental: {
    serverComponentsExternalPackages: ["sharp", "heic-convert", "archiver"],
  },
};

module.exports = nextConfig;
