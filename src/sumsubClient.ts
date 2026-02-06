import crypto from "crypto";
import { getEnabledCategories } from "trace_events";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

function getEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missin env var ${name}`);
  return v;
}

const APP_TOKEN = () => getEnv("SUMSUB_APP_TOKEN");
const SECRET_KEY = () => getEnv("SUMSUB_SECRET_KEY");
const BASE_URL = () => getEnv("SUMSUB_BASE_URL");

/**
 * Sumsub signature string:
 * ts + METHOD + pathWithQuery + body
 * - METHOD must be UPPERCASE
 * - path starts with "/" and includes query string
 * - body must be EXACT as sent; if no body, omit it
 * Signature in HEX lowercase.
 */

export function signSumsubRequest(params: {
  ts: number;
  method: HttpMethod;
  pathWithQuery: string; // e.g. "/resources/accessTokens/sdk"
  bodyString?: string; // JSON.stringify(body) exactly
}): string {
  const { ts, method, pathWithQuery, bodyString } = params;

  const toSign = `${ts}${method}${pathWithQuery}${bodyString ?? ""}`;
  return crypto.createHmac("sha256", SECRET_KEY()).update(toSign).digest("hex"); // hex lowercase by default
}

export async function sumsubRequest<T>(args: {
  method: HttpMethod;
  pathWithQuery: string;
  body?: unknown;
}): Promise<T> {
  const ts = Math.floor(Date.now() / 1000);

  const bodyString =
    args.body !== undefined ? JSON.stringify(args.body) : undefined;

  const sig = signSumsubRequest({
    ts,
    method: args.method,
    pathWithQuery: args.pathWithQuery,
    bodyString,
  });

  const url = `${BASE_URL()}${args.pathWithQuery}`;

  const res = await fetch(url, {
    method: args.method,
    headers: {
      "Content-Type": "application/json",
      "X-App-Token": APP_TOKEN(),
      "X-App-Access-Ts": String(ts),
      "X-App-Access-Sig": sig,
    },
    body: bodyString,
  });

  const text = await res.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!res.ok) {
    const msg =
      typeof json === "object" && json?.description
        ? `${json.description} (code ${json.code}, errorCode ${json.errorCode})`
        : `Sumsub error HTTP ${res.status}`;
    throw new Error(msg);
  }

  return json as T;
}
