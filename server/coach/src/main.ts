// npm start  (from server/coach). Reads GROQ_API_KEY from ../../.env, which only a human edits. Never prints the key.
import { fileURLToPath } from "node:url";
import { readKey } from "./groq.ts";
import { createApp } from "./server.ts";

const port = Number(process.env.COACH_PORT ?? 8787);
const cacheDir = fileURLToPath(new URL("../../../cache/coach", import.meta.url));
const staticDir = fileURLToPath(new URL("../../../site", import.meta.url));
const app = createApp({ cacheDir, staticDir });
app.listen(port, "127.0.0.1", () => {
  console.log(`Reelsmith on http://127.0.0.1:${port}  (open this in your browser)  (AI: ${readKey() ? "on, Groq" : "off, built-in tips only. Put GROQ_API_KEY in .env to turn on"})`);
});
