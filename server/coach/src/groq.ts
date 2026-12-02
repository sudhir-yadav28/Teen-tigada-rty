// Groq client. The ONLY file that reads the API key or touches the network.
// Docs checked 2 Dec 2026: POST https://api.groq.com/openai/v1/chat/completions, Bearer key,
// response_format {type:"json_schema", json_schema:{name, strict:true, schema}} on openai/gpt-oss-20b|120b,
// text at choices[0].message.content (a JSON string), max_completion_tokens, reasoning_effort low|medium|high,
// error body {error:{message,type}}. Strict mode: every property required, additionalProperties:false,
// no streaming, no tools. n must be 1.
import { Ajv2020 } from "ajv/dist/2020.js";

export const GROQ_BASE = "https://api.groq.com/openai/v1";
export const DEFAULT_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

export type FailReason =
  | "no_key" | "bad_key" | "rate_limited" | "timeout" | "network" | "server_error" | "bad_request"
  | "model_unavailable" | "empty" | "truncated" | "not_json" | "schema_mismatch";
export type GroqResult<T> = { ok: true; data: T; model: string; attempts: number } | { ok: false; reason: FailReason; detail: string; attempts: number };

export interface GroqOpts {
  schemaName: string;
  schema: Record<string, unknown>;
  system: string;
  user: string;
  apiKey?: string;
  models?: string[];
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxAttempts?: number;
  maxCompletionTokens?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** Remove anything that looks like a Groq key from text that may be logged or returned. */
export function redact(s: string): string {
  return String(s).replace(/gsk_[A-Za-z0-9_-]{8,}/g, "gsk_***").replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, "Bearer ***");
}

/** Key comes from the environment only (loaded from .env by `node --env-file`). Quotes and spaces are stripped. */
export function readKey(env: Record<string, string | undefined> = process.env): string {
  for (const name of ["GROQ_API_KEY", "LLM_API_KEY"]) {
    const v = (env[name] ?? "").trim().replace(/^["']|["']$/g, "").trim();
    if (v.startsWith("gsk_") && v.length >= 20) return v;
  }
  return "";
}

const ajv = new Ajv2020({ allErrors: true, strict: false });
const compiled = new Map<string, ReturnType<typeof ajv.compile>>();
function validatorFor(name: string, schema: Record<string, unknown>) {
  let v = compiled.get(name);
  if (!v) { v = ajv.compile(schema); compiled.set(name, v); }
  return v;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One structured-JSON request with retries, model fallback and local schema validation. Never throws. */
export async function groqJson<T>(o: GroqOpts): Promise<GroqResult<T>> {
  const key = o.apiKey ?? readKey();
  if (!key) return { ok: false, reason: "no_key", detail: "no GROQ_API_KEY in the environment", attempts: 0 };
  const f = o.fetchImpl ?? fetch;
  const sleep = o.sleep ?? wait;
  const models = (o.models && o.models.length ? o.models : DEFAULT_MODELS).slice();
  const maxAttempts = Math.max(1, o.maxAttempts ?? 3);
  const validate = validatorFor(o.schemaName, o.schema);
  let attempts = 0, last: { reason: FailReason; detail: string } = { reason: "network", detail: "no attempt made" };
  let mi = 0, repairHint = "";

  while (attempts < maxAttempts) {
    attempts++;
    const model = models[Math.min(mi, models.length - 1)];
    const body = {
      model,
      messages: [{ role: "system", content: o.system }, { role: "user", content: o.user + repairHint }],
      response_format: { type: "json_schema", json_schema: { name: o.schemaName, strict: true, schema: o.schema } },
      temperature: 0.4,
      max_completion_tokens: o.maxCompletionTokens ?? 2000,
      reasoning_effort: "low",
      stream: false
    };
    let res: Response;
    try {
      res = await f(`${GROQ_BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(o.timeoutMs ?? 12000)
      });
    } catch (e: any) {
      const timeout = e?.name === "TimeoutError" || e?.name === "AbortError";
      last = { reason: timeout ? "timeout" : "network", detail: redact(String(e?.message ?? e)) };
      if (attempts < maxAttempts) await sleep(400 * attempts);
      continue;
    }

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { const j: any = await res.json(); if (j?.error?.message) msg += `: ${j.error.message}`; } catch { /* body not JSON */ }
      msg = redact(msg);
      if (res.status === 401 || res.status === 403) return { ok: false, reason: "bad_key", detail: msg, attempts };
      if (res.status === 404 || (res.status === 400 && /model/i.test(msg))) {
        last = { reason: "model_unavailable", detail: msg };
        if (mi < models.length - 1) { mi++; continue; }
        return { ok: false, ...last, attempts };
      }
      if (res.status === 400 && /schema/i.test(msg)) {
        // "Generated JSON does not match the expected schema": ask again once with a nudge.
        last = { reason: "schema_mismatch", detail: msg };
        repairHint = "\n\nYour last answer did not match the schema. Return only JSON that matches it exactly.";
        continue;
      }
      if (res.status === 400 || res.status === 413 || res.status === 422) return { ok: false, reason: "bad_request", detail: msg, attempts };
      if (res.status === 429) {
        last = { reason: "rate_limited", detail: msg };
        const ra = Number(res.headers.get("retry-after"));
        if (attempts < maxAttempts) await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 800 * attempts);
        continue;
      }
      last = { reason: "server_error", detail: msg };
      if (attempts < maxAttempts) await sleep(400 * attempts);
      continue;
    }

    let payload: any;
    try { payload = await res.json(); } catch { last = { reason: "not_json", detail: "response body was not JSON" }; continue; }
    const choice = payload?.choices?.[0];
    const text = choice?.message?.content;
    if (choice?.finish_reason === "length") { last = { reason: "truncated", detail: "model ran out of tokens" }; continue; }
    if (typeof text !== "string" || !text.trim()) { last = { reason: "empty", detail: "model returned no text" }; continue; }
    let data: unknown;
    try { data = JSON.parse(text); } catch { last = { reason: "not_json", detail: "model text was not JSON" }; repairHint = "\n\nReturn only a JSON object."; continue; }
    if (!validate(data)) {
      last = { reason: "schema_mismatch", detail: redact(ajv.errorsText(validate.errors, { dataVar: "reply" })) };
      repairHint = "\n\nYour last answer did not match the schema. Return only JSON that matches it exactly.";
      continue;
    }
    return { ok: true, data: data as T, model, attempts };
  }
  return { ok: false, ...last, attempts };
}

export type TextResult = { ok: true; text: string; model: string } | { ok: false; reason: FailReason; detail: string };

/** Plain chat completion (no response_format). Used by the browser proxy: the page's own validators check the text. Never throws. */
export async function groqText(o: { system: string; user: string; maxTokens?: number; apiKey?: string; models?: string[]; fetchImpl?: typeof fetch; timeoutMs?: number; sleep?: (ms: number) => Promise<void> }): Promise<TextResult> {
  const key = o.apiKey ?? readKey();
  if (!key) return { ok: false, reason: "no_key", detail: "no GROQ_API_KEY in the environment" };
  const f = o.fetchImpl ?? fetch, sleep = o.sleep ?? wait;
  const models = o.models && o.models.length ? o.models : DEFAULT_MODELS;
  let last: { reason: FailReason; detail: string } = { reason: "network", detail: "no attempt made" };
  for (let i = 0, mi = 0; i < 3; i++) {
    const model = models[Math.min(mi, models.length - 1)];
    let res: Response;
    try {
      res = await f(`${GROQ_BASE}/chat/completions`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: "system", content: o.system }, { role: "user", content: o.user }], temperature: 0.4, max_completion_tokens: o.maxTokens ?? 1200, reasoning_effort: "low", stream: false }),
        signal: AbortSignal.timeout(o.timeoutMs ?? 15000)
      });
    } catch (e: any) { last = { reason: e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : "network", detail: redact(String(e?.message ?? e)) }; await sleep(400 * (i + 1)); continue; }
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { const j: any = await res.json(); if (j?.error?.message) msg += `: ${j.error.message}`; } catch { /* not JSON */ }
      msg = redact(msg);
      if (res.status === 401 || res.status === 403) return { ok: false, reason: "bad_key", detail: msg };
      if (res.status === 404 || (res.status === 400 && /model/i.test(msg))) { last = { reason: "model_unavailable", detail: msg }; if (mi < models.length - 1) { mi++; continue; } return { ok: false, ...last }; }
      if (res.status === 400 || res.status === 413 || res.status === 422) return { ok: false, reason: "bad_request", detail: msg };
      last = { reason: res.status === 429 ? "rate_limited" : "server_error", detail: msg };
      const ra = Number(res.headers.get("retry-after"));
      await sleep(res.status === 429 && Number.isFinite(ra) && ra > 0 ? Math.min(ra, 5) * 1000 : 600 * (i + 1));
      continue;
    }
    let p: any; try { p = await res.json(); } catch { last = { reason: "not_json", detail: "response body was not JSON" }; continue; }
    const c = p?.choices?.[0], text = c?.message?.content;
    if (c?.finish_reason === "length") { last = { reason: "truncated", detail: "model ran out of tokens" }; continue; }
    if (typeof text !== "string" || !text.trim()) { last = { reason: "empty", detail: "model returned no text" }; continue; }
    return { ok: true, text, model };
  }
  return { ok: false, ...last };
}
