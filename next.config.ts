import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';
const video = `https://${process.env.VIDEO_HOST || 'meet.jit.si'}`;
// Next adds small inline scripts to each page, so 'unsafe-inline' stays for scripts. Everything else is limited to this site and the video host.
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://randomuser.me",
  "font-src 'self'", `connect-src 'self'${dev ? ' ws:' : ''}`, `frame-src ${video}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/(.*)', headers: [
        { key: 'Content-Security-Policy', value: csp }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: `camera=(self "${video}"), microphone=(self "${video}"), display-capture=(self "${video}"), geolocation=()` },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      ] },
      // A file someone uploaded may only show itself. This replaces the rule above, and wins over anything the route sends.
      { source: '/api/documents/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" }] },
      // Health data must never be kept by a browser or a proxy.
      { source: '/api/(.*)', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};
export default nextConfig;
