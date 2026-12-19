import "./lib/error-capture";

import tanstackServerEntry, {
  createServerEntry,
  type ServerEntry,
} from "@tanstack/react-start/server-entry";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

/** Resolve default/CJS interop without widening to `any`. */
function resolveServerEntry(mod: unknown): ServerEntry {
  if (
    typeof mod === "object" &&
    mod !== null &&
    "fetch" in mod &&
    typeof (mod as ServerEntry).fetch === "function"
  ) {
    return mod as ServerEntry;
  }

  if (typeof mod === "object" && mod !== null && "default" in mod) {
    const nested = (mod as { default: unknown }).default;
    if (
      typeof nested === "object" &&
      nested !== null &&
      "fetch" in nested &&
      typeof (nested as ServerEntry).fetch === "function"
    ) {
      return nested as ServerEntry;
    }
  }

  throw new Error("Invalid @tanstack/react-start/server-entry module shape");
}

/** Static import avoids Vite module-runner timeouts loading the default entry via dynamic import(). */
const baseEntry = resolveServerEntry(tanstackServerEntry);

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default createServerEntry({
  async fetch(request, opts) {
    try {
      const response = await baseEntry.fetch(request, opts);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
});
