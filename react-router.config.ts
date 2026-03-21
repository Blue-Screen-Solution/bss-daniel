import type { Config } from "@react-router/dev/config";

export default {
  // Config options...
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  // Base path for serving the app under /daniel-form
  basename: "/daniel-form",
  /** All route chunks referenced from the initial load — avoids lazy __manifest + stale CDN mismatches. */
  routeDiscovery: { mode: "initial" },
} satisfies Config;
