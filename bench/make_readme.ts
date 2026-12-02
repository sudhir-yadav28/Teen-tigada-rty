// Rewrites the README tables between <!-- TABLE:x --> markers from runs/. No number is typed by hand.
//   npx tsx bench/make_readme.ts          (--check exits 1 if README is stale)
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { REPO_ROOT } from "../harness/node";

const readme = path.join(REPO_ROOT, "README.md");
const load = (p: string) => (existsSync(path.join(REPO_ROOT, p)) ? JSON.parse(readFileSync(path.join(REPO_ROOT, p), "utf8")) : null);
const pct = (x: number | null) => (x == null ? "n/a" : `${Math.round(x * 100)}%`);

function bench(): string {
  const r = load("runs/bench/results.json");
  if (!r) return "_Not measured yet: run `npm run bench`._";
  const rows = ["| Arm | What it does | Defects in the drafts | Shipped | New defects it introduced | Patches kept / rolled back | Escalated to creator |",
    "|---|---|---|---|---|---|---|"];
  for (const a of r.arms) rows.push(`| ${a.arm === "C" ? "**C**" : a.arm} | ${a.label} | ${a.defects_in_draft} | ${a.defects_shipped} | ${a.new_defects_shipped} | ${a.patches_committed} / ${a.patches_rolled_back} | ${a.escalated} |`);
  rows.push("", `Same ${r.n_drafts} cached drafts (${r.genres.join(", ")}) through all ${r.arms.length} arms, every gated stage. n is small: read these as counts, not rates. Machine: ${r.machine}. Source: \`runs/bench/results.json\`.`,
    "", "**How often an unchecked draft fails each stage's checks** (failed checks / checks run):", "",
    "| Stage | Failed | Checks | Share |", "|---|---|---|---|");
  for (const s of r.unchecked_fail_share) rows.push(`| ${s.stage} | ${s.failed} | ${s.checks} | ${pct(s.share)} |`);
  return rows.join("\n");
}

function demo(): string {
  const base = path.join(REPO_ROOT, "runs", "demo");
  if (!existsSync(base)) return "_Fills from `runs/demo/` when the committed run lands._";
  const runs = readdirSync(base).filter((d) => existsSync(path.join(base, d, "reel.json")));
  if (!runs.length) return "_Fills from `runs/demo/` when the committed run lands._";
  const rows = ["| Run | Stage | Checks | Defects found | Patches kept / rolled back | Escalated | Score before to after |", "|---|---|---|---|---|---|---|"];
  for (const id of runs) {
    for (const f of readdirSync(path.join(base, id)).filter((x) => /_v\d+\.json$/.test(x)).sort()) {
      const l = load(path.join("runs", "demo", id, f));
      if (!l?.stage) continue;
      rows.push(`| ${id} | ${l.stage} | ${l.checks} | ${l.defects_before.length} | ${l.steps.filter((s: { outcome: string }) => s.outcome === "committed").length} / ${l.steps.filter((s: { outcome: string }) => s.outcome === "rolled_back").length} | ${l.steps.filter((s: { outcome: string }) => s.outcome === "escalated").length} | ${l.score_before} to ${l.score_after} |`);
    }
  }
  return rows.join("\n");
}

const TABLES: Record<string, () => string> = { bench, demo };
let text = readFileSync(readme, "utf8");
const old = text;
for (const [name, fn] of Object.entries(TABLES)) {
  text = text.replace(new RegExp(`(<!-- TABLE:${name} -->)[\\s\\S]*?(<!-- /TABLE:${name} -->)`), (_m, a, b) => `${a}\n${fn()}\n${b}`);
}
if (process.argv.includes("--check")) { if (text !== old) { console.log("README tables are stale: npx tsx bench/make_readme.ts"); process.exit(1); } console.log("README tables up to date"); }
else { writeFileSync(readme, text); console.log("README tables regenerated from runs/"); }
