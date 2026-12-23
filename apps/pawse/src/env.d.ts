/// <reference path="../worker-configuration.d.ts" />

type Runtime = import("@astrojs/cloudflare").Runtime;

declare namespace App {
  interface Locals extends Runtime {}
}

// The Worker's secret (`wrangler secret put`; .dev.vars locally).
declare namespace Cloudflare {
  interface Env {
    RESEND_API_KEY: string;
  }
}
