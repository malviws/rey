/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // No instruction files for coding agents in this folder, and no question to
  // npm about newer versions when Rey starts for the first time.
  agentRules: false,
  experimental: { agentUpgrade: false },

  // Rey has no login. No other website may show it in a frame and lead you to
  // click something in it.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ];
  },
};

export default nextConfig;
