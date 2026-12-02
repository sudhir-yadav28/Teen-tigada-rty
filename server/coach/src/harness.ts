// Bridge: the wizard's reel (site/reelsmith.js reelObj()) -> Sudhir's frozen contract (shared/reel.ts) -> his real stage loops (harness/loop.ts).
// harness/ uses extensionless imports, so it is loaded lazily: it works under `npm run reelsmith` (tsx) and answers 501 under plain node.
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, d: number, lo = -1e9, hi = 1e9): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const txt = (v: unknown, max = 600): string => (typeof v === "string" ? v : "").slice(0, max);
const hex = (v: unknown, d: string): string => (typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : d);

// The wizard has 8 genre cards; the frozen contract has 8 different ids. Same-name ids pass through; the rest map to the closest one.
export const GENRE_MAP: Record<string, string> = {
  "startup-story": "startup-story", travel: "travel", education: "education", "fashion-food": "food",
  thriller: "motivation", nostalgia: "motivation", emotional: "motivation", "gaming-music": "product-launch"
};
const TEMPLATE_OK = ["kinetic_headline", "split_text", "image_zoom", "big_number", "gradient_shapes", "chat_bubbles", "footage"];

export const HARNESS_STAGES = ["genre", "story", "vibe", "scenes", "sound", "captions"] as const;

/** Pure conversion. Never throws on odd input: every field is bounded and defaulted. */
export function siteToReel(raw: unknown, gradeFor: (p: any) => any): Record<string, any> {
  const r = isObj(raw) ? raw : {};
  const st = isObj(r.story) ? r.story : {}, post = isObj(r.post) ? r.post : {}, snd = isObj(r.sound) ? r.sound : {};
  const scenesIn = (Array.isArray(r.scenes) ? r.scenes : []).slice(0, 12);
  const length = num(st.length, 20, 15, 30);
  const preset = txt(r.grade, 40).replace(/-/g, "_") || "clean_bright";
  const url = txt(st.source, 300).trim();
  const per = length / 3;
  const scenes = scenesIn.map((s: any, i: number) => {
    const p = isObj(s?.props) ? s.props : {};
    return {
      id: txt(s?.id, 12) || `s${i + 1}`, duration_s: num(s?.duration_s, 4, 0.5, 60), script_line: txt(p.text, 300), source: "template",
      template: TEMPLATE_OK.includes(s?.template) ? s.template : "kinetic_headline", props: {}, refs: [], status: "draft",
      caption: { text: txt(p.text, 300), x: num(p.x, 0.08, 0, 1), y: num(p.y, 0.62, 0, 1), w: num(p.w, 0.84, 0, 1), h: num(p.h, 0.2, 0, 1), font_px: num(p.font_px, 72, 8, 400), color: hex(p.color, "#FFFFFF"), scrim: num(p.scrim, 0, 0, 1) }
    };
  });
  let grade: any; try { grade = gradeFor(preset); } catch { grade = undefined; }
  const reel: Record<string, any> = {
    schema_version: 1, run_id: "live", cached_llm: false, aspect: "9:16", target_s: length, genre: GENRE_MAP[txt(r.genre, 40)] ?? undefined,
    story: { id: "live", hook: txt(st.hook, 300), beats: [0, 1, 2].map((i) => ({ text: txt((Array.isArray(st.beats) ? st.beats : [])[i], 300), duration_s: per })), payoff: txt(st.payoff, 300), sources: /^https?:\/\/\S+\.\S+/.test(url) ? [url] : [], locked: r.locked === true },
    scenes: scenes.length ? scenes : undefined,
    sound: { mood: "custom", bpm: num(snd.bpm, 96, 1, 400), cut_times_s: (Array.isArray(snd.cut_times_s) ? snd.cut_times_s : []).slice(0, 60).map((x: unknown) => num(x, 0, 0, 600)), beat_offset_s: num(snd.offset ?? r.offset, 0, -10, 10) },
    post: { caption: txt(post.caption, 2300), hashtags: (Array.isArray(post.hashtags) ? post.hashtags : []).slice(0, 40).map((h: unknown) => txt(h, 40)), plan: "", platform: "instagram" }
  };
  if (grade) {
    reel.vibe = { palette: ["#0B0B0F", "#FFD23F"], text_color: "#FFFFFF", bg_color: "#0B0B0F", font: txt(isObj(r.vibe) ? r.vibe.font : "", 40) || "Geist", motion: "snappy", cuts_per_10s: 5, grade, grade_recommended: grade.preset ?? preset, grade_reason: "wizard" };
  }
  return reel;
}

export interface StageSummary { stage: string; status: string; score_before: number; score_after: number; defects_before: number; defects_after: number; fixed: number; rolled_back: number; escalated: number; remaining: { type: string; target: string; message: string }[]; error?: string }
export interface HarnessReport { ok: true; engine: "harness/loop.ts"; stages: StageSummary[]; totals: { checked: number; found: number; fixed: number; rolled_back: number; escalated: number; remaining: number }; patched_scenes: { id: string; text: string }[]; note?: string }
export type HarnessRunner = (raw: unknown) => Promise<HarnessReport | { ok: false; reason: string }>;

/** Default runner: loads Sudhir's harness. Injected in tests. */
export const runHarness: HarnessRunner = async (raw) => {
  let loop: any, contract: any, grades: any;
  try {
    loop = await import("../../../harness/loop");
    contract = await import("../../../shared/reel");
    grades = await import("../../../harness/grades");
  } catch (e: any) {
    return { ok: false, reason: "harness not loadable here (start with: npm run reelsmith). " + String(e?.code ?? e?.message ?? e).slice(0, 120) };
  }
  const built = siteToReel(raw, (p: string) => grades.gradeFor(p));
  const parsed = contract.Reel.safeParse(built);
  let reel = parsed.success ? parsed.data : null;
  let note: string | undefined;
  if (!reel) {
    // Still check what we can: drop the pieces the contract rejects and say so.
    const slim = { ...built }; delete slim.vibe; delete slim.scenes; delete slim.genre;
    const again = contract.Reel.safeParse(slim);
    if (!again.success) return { ok: false, reason: "reel does not match the contract: " + again.error.issues.slice(0, 2).map((i: any) => i.path.join(".") + " " + i.message).join("; ") };
    reel = again.data; note = "some fields did not match the contract and were skipped: " + parsed.error.issues.slice(0, 3).map((i: any) => i.path.join(".")).join(", ");
  }
  const stages: StageSummary[] = [];
  for (const stage of HARNESS_STAGES) {
    try {
      const out = loop.runStageLoop(stage, reel);
      reel = out.reel; const log = out.log;
      stages.push({
        stage, status: log.status, score_before: log.score_before, score_after: log.score_after, defects_before: log.defects_before.length, defects_after: log.defects_after.length,
        fixed: log.steps.filter((s: any) => s.outcome === "committed").length, rolled_back: log.steps.filter((s: any) => s.outcome === "rolled_back").length, escalated: log.steps.filter((s: any) => s.outcome === "escalated").length,
        remaining: log.defects_after.slice(0, 6).map((d: any) => ({ type: d.type, target: d.target, message: String(d.message).slice(0, 160) }))
      });
    } catch (e: any) {
      stages.push({ stage, status: "error", score_before: 0, score_after: 0, defects_before: 0, defects_after: 0, fixed: 0, rolled_back: 0, escalated: 0, remaining: [], error: String(e?.message ?? e).slice(0, 160) });
    }
  }
  const sum = (k: keyof StageSummary) => stages.reduce((a, s) => a + (typeof s[k] === "number" ? (s[k] as number) : 0), 0);
  const before = (isObj(raw) && Array.isArray((raw as any).scenes) ? (raw as any).scenes : []) as any[];
  const patched = (reel.scenes ?? []).filter((s: any) => { const o = before.find((b) => b?.id === s.id); return o && txt(o?.props?.text, 300) !== s.caption.text; }).map((s: any) => ({ id: s.id, text: s.caption.text }));
  return { ok: true, engine: "harness/loop.ts", stages, patched_scenes: patched, note,
    totals: { checked: stages.length, found: sum("defects_before"), fixed: sum("fixed"), rolled_back: sum("rolled_back"), escalated: sum("escalated"), remaining: sum("defects_after") } };
};
