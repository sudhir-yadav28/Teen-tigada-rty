// Real-run demo: a deliberately bad caption on a real frame. Prints real numbers; logs to runs/<stage>_vN.json.
// usage: node demo.ts <plate.png> [runsDir]
import { loadConfig, runLoop } from "./src/index.ts";
import type { ReelJson } from "./src/index.ts";

const plate = process.argv[2];
const runsDir = process.argv[3] ?? "../../runs/_work/rs/runs";
if (!plate) { console.error("usage: node demo.ts <plate.png> [runsDir]"); process.exit(2); }

const cfg = loadConfig();
const reel: ReelJson = {
  genre: "tech-explainer",
  story: { hook: "We shipped a harness that fixes its own reels", beats: ["b"], payoff: "p", sources: [] },
  scenes: [{ id: "s1", duration_s: 2, source: "footage",
    caption: { text: "Every single caption is checked and repaired before you ever see it", x: 0.01, y: 0.4, w: 0.7, h: 0.2, font_px: 22, color: "#FFFFFF", scrim: 0 } }],
};
const res = await runLoop({ reel, plates: { s1: [plate] }, frame: { w: 1080, h: 1920 } }, cfg, { stage: "scenes", runsDir });
const fmt = (d: any) => `${d.code}@${d.scene} ${d.measured.toFixed(3)} ${d.unit} (bar ${d.threshold})`;
console.log("BEFORE:", res.gates_before.map(fmt).join(" | ") || "clean", " score", res.score_before.toFixed(3));
for (const t of res.traces) console.log(` try ${t.n}: ${t.rung} - ${t.note} -> ${t.committed ? "KEPT" : "ROLLED BACK"} (${t.reason})`);
console.log("AFTER :", res.gates_after.map(fmt).join(" | ") || "clean", " score", res.score_after.toFixed(3), " status", res.status);
console.log("log   :", res.log_path);
