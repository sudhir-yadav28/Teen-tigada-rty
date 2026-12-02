// Local HTTP server. POST /api/coach {stage, genre, story, grade, scenes, ...} -> CoachReply. GET /api/health.
// Listens on 127.0.0.1 only. Only local pages may call it (so a stranger's web page cannot spend the user's Groq quota).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { coach } from "./coach.ts";
import type { CoachOpts } from "./coach.ts";
import { DEFAULT_MODELS, groqText, readKey, redact } from "./groq.ts";
import { BadInput, viewOf } from "./schema.ts";
import { runHarness } from "./harness.ts";
import type { HarnessRunner } from "./harness.ts";

export interface AppOpts extends CoachOpts { maxBodyBytes?: number; perMinute?: number; now?: () => number; staticDir?: string; harness?: HarnessRunner }

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".mp4": "video/mp4" };

/** Serve one file from root. Returns false when it does not exist or the path tries to leave root. */
async function serveStatic(root: string, urlPath: string, res: ServerResponse): Promise<boolean> {
  let rel: string; try { rel = decodeURIComponent(urlPath); } catch { return false; }
  if (rel.includes("\0")) return false;
  if (rel.endsWith("/")) rel += "index.html";
  const full = normalize(join(root, rel)), base = normalize(root + sep);
  if (!full.startsWith(base)) return false;
  try {
    const buf = await readFile(full);
    res.writeHead(200, { "Content-Type": MIME[extname(full).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
    res.end(buf); return true;
  } catch { return false; }
}

const LOCAL_ORIGIN = /^(null|https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?)$/;

function send(res: ServerResponse, status: number, body: unknown, origin?: string): void {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    ...(origin ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {})
  });
  res.end(text);
}

function readBody(req: IncomingMessage, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0, over = false; const chunks: Buffer[] = [];
    // On overflow keep draining (without storing) so the client still receives our 413 instead of a reset socket.
    req.on("data", (c: Buffer) => { size += c.length; if (over) return; if (size > max) { over = true; chunks.length = 0; reject(new Error("too_big")); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function createApp(o: AppOpts = {}): Server {
  const max = o.maxBodyBytes ?? 64 * 1024, perMinute = o.perMinute ?? 30, now = o.now ?? Date.now;
  const hits = new Map<string, number[]>();
  return createServer(async (req, res) => {
    try {
      const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
      if (origin && !LOCAL_ORIGIN.test(origin)) return send(res, 403, { error: "origin not allowed" });
      const cors = origin || undefined;
      const url = (req.url ?? "/").split("?")[0];
      if (req.method === "OPTIONS") {
        res.writeHead(204, { "Access-Control-Allow-Origin": origin || "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600", Vary: "Origin" });
        return void res.end();
      }
      if (req.method === "GET" && url === "/api/health") return send(res, 200, { ok: true, llm: readKey(o.apiKey ? { GROQ_API_KEY: o.apiKey } : process.env) !== "", provider: "groq", models: o.models ?? DEFAULT_MODELS }, cors);
      if (req.method === "POST" && url === "/api/coach") {
        const ip = req.socket.remoteAddress ?? "?", t = now(), recent = (hits.get(ip) ?? []).filter((x) => t - x < 60000);
        if (recent.length >= perMinute) return send(res, 429, { error: "too many requests, wait a moment" }, cors);
        recent.push(t); hits.set(ip, recent);
        let raw: string;
        try { raw = await readBody(req, max); } catch { res.setHeader("Connection", "close"); return send(res, 413, { error: "request too large" }, cors); }
        let json: unknown;
        try { json = JSON.parse(raw); } catch { return send(res, 400, { error: "body is not valid JSON" }, cors); }
        let view;
        try { view = viewOf(json); } catch (e) { return send(res, 400, { error: e instanceof BadInput ? e.message : "bad request" }, cors); }
        return send(res, 200, await coach(view, o), cors);
      }
      if (req.method === "POST" && url === "/api/complete") {
        // Browser proxy for the page's own AI buttons: the key stays here, the page validates the text itself.
        const ip = req.socket.remoteAddress ?? "?", t = now(), recent = (hits.get(ip) ?? []).filter((x) => t - x < 60000);
        if (recent.length >= perMinute) return send(res, 429, { error: "too many requests, wait a moment" }, cors);
        recent.push(t); hits.set(ip, recent);
        let raw: string;
        try { raw = await readBody(req, max); } catch { res.setHeader("Connection", "close"); return send(res, 413, { error: "request too large" }, cors); }
        let j: any; try { j = JSON.parse(raw); } catch { return send(res, 400, { error: "body is not valid JSON" }, cors); }
        if (!j || typeof j.system !== "string" || typeof j.user !== "string" || !j.user.trim() || j.system.length > 4000 || j.user.length > 12000) return send(res, 400, { error: "need system (max 4000 chars) and user (1 to 12000 chars) strings" }, cors);
        const mt = Number.isFinite(j.maxTokens) ? Math.min(1500, Math.max(50, Math.floor(j.maxTokens))) : 700;
        if (!readKey(o.apiKey ? { GROQ_API_KEY: o.apiKey } : process.env)) return send(res, 503, { error: "AI is off: no key on the server", reason: "no_key" }, cors);
        const r = await groqText({ system: j.system, user: j.user, maxTokens: mt, apiKey: o.apiKey, models: o.models, fetchImpl: o.fetchImpl, sleep: o.sleep });
        return r.ok ? send(res, 200, { text: r.text, model: r.model }, cors) : send(res, r.reason === "bad_key" ? 503 : 502, { error: r.detail, reason: r.reason }, cors);
      }
      if (req.method === "POST" && url === "/api/harness") {
        // Runs Sudhir's real gate -> patch -> re-gate -> commit/rollback loop on the wizard's reel. No LLM, no key, no network.
        const ip = req.socket.remoteAddress ?? "?", t = now(), recent = (hits.get(ip) ?? []).filter((x) => t - x < 60000);
        if (recent.length >= perMinute) return send(res, 429, { error: "too many requests, wait a moment" }, cors);
        recent.push(t); hits.set(ip, recent);
        let raw: string;
        try { raw = await readBody(req, max); } catch { res.setHeader("Connection", "close"); return send(res, 413, { error: "request too large" }, cors); }
        let j: unknown; try { j = JSON.parse(raw); } catch { return send(res, 400, { error: "body is not valid JSON" }, cors); }
        if (!j || typeof j !== "object" || Array.isArray(j)) return send(res, 400, { error: "send the reel as a JSON object" }, cors);
        const out = await (o.harness ?? runHarness)(j);
        return out.ok ? send(res, 200, out, cors) : send(res, 501, { error: out.reason, reason: "harness_unavailable" }, cors);
      }
      if (req.method === "GET" && o.staticDir && !url.startsWith("/api/") && await serveStatic(o.staticDir, url, res)) return;
      return send(res, req.method === "GET" || req.method === "POST" ? 404 : 405, { error: "not found" }, cors);
    } catch (e: any) {
      return send(res, 500, { error: redact(String(e?.message ?? "server error")) });
    }
  });
}
