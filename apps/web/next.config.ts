import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import type { NextConfig } from "next";

const rootEnv = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnv)) {
  const backend = parseEnv(readFileSync(rootEnv, "utf8")).NABZ_BACKEND_URL;
  if (process.env.NABZ_BACKEND_URL === undefined && backend) process.env.NABZ_BACKEND_URL = backend;
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
