import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // The landing page seeds a PGlite database at build time; keep its WASM out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
