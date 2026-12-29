"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import "./globals.css";

// Render errors are caught by React before they reach window.onerror, so they are reported here
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // __loaded is false when PostHog is not configured, so init never ran
    if (posthog.__loaded) {
      posthog.captureException(error);
    }
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4">
          <h2>Something went wrong!</h2>
          <button type="button" onClick={() => retry()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
