// Local HTTP server. POST /api/coach {stage, genre, story, grade, scenes, ...} -> CoachReply. GET /api/health.
// Listens on 127.0.0.1 only. Only local pages may call it (so a stranger's web page cannot spend the user's Groq quota).
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { coach } from "./coach.ts";
import type { CoachOpts } from "./coach.ts";
import { DEFAULT_MODELS, readKey, redact } from "./groq.ts";
import { BadInput, viewOf } from "./schema.ts";

export interface AppOpts extends CoachOpts { maxBodyBytes?: number; perMinute?: number; now?: () => number }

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
      if (req.method === "GET" && url === "/api/health") return send(res, 200, { ok: true, llm: readKey() !== "", provider: "groq", models: o.models ?? DEFAULT_MODELS }, cors);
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
      return send(res, req.method === "GET" || req.method === "POST" ? 404 : 405, { error: "not found" }, cors);
    } catch (e: any) {
      return send(res, 500, { error: redact(String(e?.message ?? "server error")) });
    }
  });
}
