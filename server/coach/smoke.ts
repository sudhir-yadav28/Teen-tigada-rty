// Real Groq calls to prove the key and model work on several steps. Run:  npm run smoke   (from server/coach, key in ../../.env)
// Prints tips, suggestions and the model only. Never prints the key.
import { coach, readKey, viewOf } from "./src/index.ts";

if (!readKey()) { console.error("No key. Put GROQ_API_KEY=gsk_... (or LLM_API_KEY=gsk_...) in .env at the repo root, then run again."); process.exitCode = 1; }
else {
  const story = { hook: "We sold coffee from a cart before we had a name and then a very long extra tail of words", beats: ["Day one: twelve cups", "", ""], payoff: "", length: 20 };
  const scenes = [{ id: "s1", duration_s: 2, props: { text: "Day one we had twelve cups, a borrowed table and a lot of hope" } }, { id: "s2", duration_s: 4, props: { text: "A line that reached the library" } }];
  const cases = [
    { stage: 1, genre: "startup-story", story },
    { stage: 3, genre: "startup-story", story, grade: "neon-night", defects: [{ scene: "grade", type: "GRADE_CLIP", measured: 0.2, threshold: 0.05 }] },
    { stage: 5, genre: "startup-story", story, scenes, defects: [{ scene: "s1", type: "TEXT_TOO_LONG", measured: 6.5, threshold: 3 }] },
    { stage: 7, genre: "startup-story", story: { ...story, payoff: "Small start, steady crowd" }, post: { caption: "", hashtags: ["a", "b", "c", "d", "e", "f", "g"] } }
  ];
  let ai = 0;
  for (const c of cases) {
    const r = await coach(viewOf(c), { cacheDir: null });
    if (r.source === "ai") ai++;
    console.log(`\nSTAGE ${c.stage} ${r.stage_name}  source=${r.source}${r.note ? "  note=" + r.note : ""}  model=${r.model ?? "-"}\n  tip: ${r.tip}`);
    for (const s of r.suggestions) console.log(`  - [${s.source}] ${s.field}${s.target ? "@" + s.target : ""} = ${JSON.stringify(s.value)}   (${s.label})`);
  }
  console.log(`\n${ai}/${cases.length} answered by AI`);
  process.exitCode = ai === cases.length ? 0 : 2;
}
