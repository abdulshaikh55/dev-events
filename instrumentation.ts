import { SeverityNumber } from "@opentelemetry/api-logs";
import type { Instrumentation } from "next";

// Reads the browser's distinct id from the posthog-js cookie, to link server errors to the same person
function getDistinctId(cookieHeader: string | string[] | undefined) {
  const cookies = Array.isArray(cookieHeader) ? cookieHeader.join("; ") : cookieHeader;
  const match = cookies?.match(/ph_phc_[^=;]*_posthog=([^;]+)/);
  if (!match) return undefined;

  try {
    const { distinct_id } = JSON.parse(decodeURIComponent(match[1]));
    return typeof distinct_id === "string" ? distinct_id : undefined;
  } catch {
    return undefined;
  }
}

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getPostHogLogs } = await import("@/lib/posthog-logs");
    // Not flushed here, so log delivery never holds up server boot
    getPostHogLogs()?.logger.emit({
      severityNumber: SeverityNumber.INFO,
      severityText: "INFO",
      body: "server started",
      attributes: { environment: process.env.NODE_ENV },
    });
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  // posthog-node needs the Node.js runtime
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { getPostHogLogs } = await import("@/lib/posthog-logs");
  const posthogLogs = getPostHogLogs();
  // Route pattern and error type only: no URL, message, headers or body
  posthogLogs?.logger.emit({
    severityNumber: SeverityNumber.ERROR,
    severityText: "ERROR",
    body: "server request failed",
    attributes: {
      method: request.method,
      route: context.routePath,
      route_type: context.routeType,
      error_name: error instanceof Error ? error.name : typeof error,
    },
  });
  // Sent now because a serverless instance may freeze first; bounded by the exporter's 2s timeout
  const logsSent = posthogLogs?.provider.forceFlush().catch(() => {});

  const { getPostHogClient } = await import("@/lib/posthog-server");
  await getPostHogClient()
    ?.captureExceptionImmediate(error, { distinctId: getDistinctId(request.headers.cookie) })
    .catch(() => {});
  await logsSent;
};
