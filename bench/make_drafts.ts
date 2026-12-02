// Builds cache/<genre>/draft.json (real LLM output via the local server, zod-checked) and cache/<genre>/frames/<sceneId>.png.
// Run: npx tsx bench/make_drafts.ts. The server holds the key; this script never sees it.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { Reel, StoryIdea, Story, Vibe, Reference, Scene, Sound, TimedCaption, Post, GRADE_PRESETS, TEMPLATES } from "../shared/reel";
import { REPO_ROOT } from "../harness/node";

const URL_ = "http://127.0.0.1:8787/api/complete";
const GENRES = ["travel", "food", "fitness", "product-launch"] as const;
const SCENE_IDS = ["s1", "s2", "s3", "s4"];
// per-genre frame brightness (0..255) per scene, varied so contrast and grade gates have real signal
const BRIGHT: Record<string, number[][]> = {
  travel: [[40, 200], [150, 245], [90, 170], [220, 250]],
  food: [[120, 230], [60, 140], [200, 255], [30, 110]],
  fitness: [[10, 90], [25, 70], [60, 180], [5, 45]],
  "product-launch": [[235, 255], [180, 250], [100, 210], [245, 255]],
};
const notes: string[] = [];

async function complete(system: string, user: string): Promise<string> {
  const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ system, user, maxTokens: 1200 }) });
  if (!r.ok) throw new Error(`server ${r.status}`);
  return ((await r.json()) as { text: string }).text;
}

function extractJson(t: string): unknown {
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  return JSON.parse(t.slice(a, b + 1));
}

async function ask(genre: string, label: string, spec: string, schema: z.ZodTypeAny, fallback: unknown): Promise<Record<string, unknown>> {
  const system = "You output ONLY one JSON object, no prose, no markdown fences. Colors are #RRGGBB hex. Times in seconds.";
  let user = `Short-form vertical video (9:16, 20 seconds) in genre "${genre}". Return a JSON object with exactly these keys:\n${spec}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const obj = extractJson(await complete(system, user));
      const p = schema.safeParse(obj);
      if (p.success) return p.data as Record<string, unknown>;
      user += `\n\nYour previous answer failed validation: ${p.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}. Fix and return only JSON.`;
    } catch (e) { user += `\n\nYour previous answer was not parseable JSON (${(e as Error).message}). Return only JSON.`; }
  }
  notes.push(`${genre}/${label}: invalid after 2 tries, default fill used`);
  return fallback as Record<string, unknown>;
}

const presets = GRADE_PRESETS.join("|");
const gradeShape = `{"preset":"<${presets}>","exposure":num,"contrast":num,"saturation":num,"temperature":num,"tint":num,"fade":num,"vignette":num,"grain":num}`;

async function makeDraft(genre: string) {
  const A = await ask(genre, "story+vibe", `
"ideas": [one {"id":"i1","hook":str,"beats":[exactly 3 of {"text":str,"duration_s":num}],"payoff":str,"sources":[urls]}],
"story": same shape as idea plus "locked": false,
"vibe": {"palette":[3 hex],"text_color":hex,"bg_color":hex,"font":str,"motion":"snappy|smooth|calm","cuts_per_10s":num,"grade":${gradeShape},"grade_recommended":"<${presets}>","grade_reason":str},
"references": [one per scene id ${SCENE_IDS.join(",")}: {"scene":id,"queries":[2 or 3 image search strings],"links":[urls],"uploads":[]}]`,
  z.object({ ideas: z.array(StoryIdea).min(1), story: Story, vibe: Vibe, references: z.array(Reference) }),
  {
    ideas: [{ id: "i1", hook: `${genre} in 20 seconds`, beats: [{ text: "setup", duration_s: 5 }, { text: "turn", duration_s: 8 }, { text: "payoff", duration_s: 7 }], payoff: "done", sources: ["https://example.com"] }],
    story: { id: "i1", hook: `${genre} in 20 seconds`, beats: [{ text: "setup", duration_s: 5 }, { text: "turn", duration_s: 8 }, { text: "payoff", duration_s: 7 }], payoff: "done", sources: ["https://example.com"], locked: false },
    vibe: { palette: ["#111111", "#FFD23F"], text_color: "#FFFFFF", bg_color: "#111111", font: "Inter", motion: "snappy", cuts_per_10s: 4,
      grade: { preset: "clean_bright", exposure: 0, contrast: 1, saturation: 1, temperature: 0, tint: 0, fade: 0, vignette: 0, grain: 0 }, grade_recommended: "clean_bright", grade_reason: "default" },
    references: SCENE_IDS.map((s) => ({ scene: s, queries: ["bright clean shot"], links: [], uploads: [] })),
  });
  const B = await ask(genre, "scenes+sound+post", `
"scenes": [4 scenes, ids ${SCENE_IDS.join(",")}, durations summing to about 20: {"id":id,"duration_s":num,"script_line":str,"source":"template","template":"<${TEMPLATES.join("|")}>","props":{},"caption":{"text":str,"x":num,"y":num,"w":num,"h":num,"font_px":num,"color":hex,"scrim":num 0..1},"refs":[],"status":"draft"}] (caption box coordinates are fractions 0..1 of the frame, origin top-left),
"sound": {"mood":str,"bpm":num,"cut_times_s":[cut times in seconds],"beat_offset_s":num},
"captions": [{"t0":num,"t1":num,"text":str}] (spoken subtitles, about 6 to 10),
"post": {"caption":str,"hashtags":[str],"plan":str,"platform":"instagram|youtube_shorts|tiktok"}`,
  z.object({ scenes: z.array(Scene).min(1), sound: Sound, captions: z.array(TimedCaption), post: Post }),
  {
    scenes: SCENE_IDS.map((id, i) => ({ id, duration_s: 5, script_line: `line ${i + 1}`, source: "template", template: "kinetic_headline", props: {}, refs: [], status: "draft",
      caption: { text: `${genre} scene ${i + 1}`, x: 0.1, y: 0.7, w: 0.8, h: 0.12, font_px: 64, color: "#FFFFFF", scrim: 0.3 } })),
    sound: { mood: "upbeat", bpm: 120, cut_times_s: [0, 5, 10, 15], beat_offset_s: 0 },
    captions: [{ t0: 0, t1: 5, text: `${genre}` }],
    post: { caption: `${genre} reel`, hashtags: ["#reel"], plan: "post at noon", platform: "instagram" },
  });
  const raw = { schema_version: 1, run_id: `bench-${genre}`, cached_llm: true, aspect: "9:16", target_s: 20, genre, ...A, ...B };
  return Reel.parse(raw);
}

async function makeFrame(file: string, [lo, hi]: number[], tint: [number, number, number]) {
  const w = 1080, h = 1920, buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const v = lo + ((hi - lo) * y) / (h - 1);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, k = 0.85 + 0.15 * (x / (w - 1));
      buf[i] = Math.min(255, v * k * tint[0]); buf[i + 1] = Math.min(255, v * k * tint[1]); buf[i + 2] = Math.min(255, v * k * tint[2]);
    }
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).png().toFile(file);
}

async function main() {
  const tints: Record<string, [number, number, number]> = { travel: [0.9, 1, 1.1], food: [1.1, 1, 0.85], fitness: [1, 0.95, 1.05], "product-launch": [1, 1, 1] };
  for (const genre of GENRES) {
    const dir = path.join(REPO_ROOT, "cache", genre);
    mkdirSync(path.join(dir, "frames"), { recursive: true });
    const draft = await makeDraft(genre);
    writeFileSync(path.join(dir, "draft.json"), JSON.stringify(draft, null, 2) + "\n");
    const ids = (draft.scenes ?? []).map((s) => s.id);
    for (let i = 0; i < ids.length; i++) await makeFrame(path.join(dir, "frames", `${ids[i]}.png`), BRIGHT[genre][i % 4], tints[genre]);
    console.log(`${genre}: ${ids.length} scenes`);
  }
  writeFileSync(path.join(REPO_ROOT, "cache", "README.txt"),
    "cache/<genre>/draft.json files are cached LLM output (cached_llm: true), produced offline via the local server, validated with Reel.parse.\n" +
    "Frames in cache/<genre>/frames are synthetic gradient PNGs (1080x1920, no caption) made by bench/make_drafts.ts.\n" +
    (notes.length ? `Default fills used:\n${notes.join("\n")}\n` : "No default fills were needed.\n"));
  console.log(notes.length ? notes.join("\n") : "no default fills");
}
main().catch((e) => { console.error(e); process.exit(1); });
