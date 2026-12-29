import type { Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

// Server-only. A dedicated logger for PostHog Logs: only lines emitted through it are exported
type PostHogLogs = { logger: Logger; provider: LoggerProvider };

let posthogLogs: PostHogLogs | null = null;
let hasWarnedMissingConfig = false;

export function getPostHogLogs(): PostHogLogs | null {
  if (posthogLogs) return posthogLogs;

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/$/, "");

  if (!token || !host || !URL.canParse(host)) {
    if (!hasWarnedMissingConfig && process.env.NODE_ENV !== "production") {
      hasWarnedMissingConfig = true;
      const missing = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return null;
  }

  const provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "capp" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeoutMillis: 2000,
        }),
      }),
    ],
  });

  // Flush on shutdown, only where the server already handles the signal, so exit behaviour is unchanged
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    if (process.listenerCount(signal) > 0) {
      process.once(signal, () => {
        void provider.shutdown().catch(() => {});
      });
    }
  }

  posthogLogs = { logger: provider.getLogger("capp"), provider };
  return posthogLogs;
}
