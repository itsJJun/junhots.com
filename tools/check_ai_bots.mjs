// Checks the AI crawler block (src/ai-bots.js + public/robots.txt + wrangler.jsonc).
//   node tools/check_ai_bots.mjs                         -> quick check of the bot list and robots.txt (no internet)
//   node tools/check_ai_bots.mjs https://junhots.com     -> also asks the live site as GPTBot, a browser, Googlebot...
// Prints each check and ends with "All good" or a list of what failed.
import { readFileSync } from "node:fs";
import { AI_BOTS, isAiBot } from "../src/ai-bots.js";

const root = new URL("..", import.meta.url);
const fails = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) fails.push(what);
};

const UA = {
  GPTBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
  ClaudeBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  CCBot: "CCBot/2.0 (https://commoncrawl.org/faq/)",
  Bytespider:
    "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
  OAISearchBot:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  ClaudeSearchBot: "Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)",
  PerplexityBot:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  YouBot: "Mozilla/5.0 (compatible; YouBot (+http://www.you.com))",
  browser:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  headless:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
  Googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  Bingbot:
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36",
  Applebot:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  Discordbot: "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
  Twitterbot: "Twitterbot/1.0",
  Slackbot: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  facebook: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  iMessage:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0",
  WhatsApp: "WhatsApp/2.23.20.0",
  overlay: "HotS-Overlay (junhots.com)",
  python: "python-requests/2.32.3",
};
const blocked = ["GPTBot", "ClaudeBot", "CCBot", "Bytespider"];
// AI search indexers: Jun wants AI search to list the site, so these must stay allowed everywhere
const SEARCH_INDEXERS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "YouBot"];

// 1. The bot list
for (const name of Object.keys(UA))
  check(isAiBot(UA[name]) === blocked.includes(name), `${name} is ${blocked.includes(name) ? "blocked" : "let in"}`);
for (const bot of AI_BOTS)
  check(isAiBot(`Mozilla/5.0 (compatible; ${bot.toUpperCase()}/1.0)`), `${bot} matches in any letter case`);

// 2. robots.txt names every bot and still lets everyone else in
const robots = readFileSync(new URL("public/robots.txt", root), "utf8");
const agents = new Set([...robots.matchAll(/^User-agent:\s*(.+?)\s*$/gim)].map((m) => m[1].toLowerCase()));
for (const bot of [...AI_BOTS, "Google-Extended", "Applebot-Extended"])
  check(agents.has(bot.toLowerCase()), `robots.txt lists ${bot}`);
for (const bot of SEARCH_INDEXERS) {
  check(!agents.has(bot.toLowerCase()), `robots.txt doesn't list AI search indexer ${bot}`);
  check(
    !AI_BOTS.some((b) => b.toLowerCase() === bot.toLowerCase()),
    `the Worker doesn't block AI search indexer ${bot}`,
  );
}
check(/User-agent: \*\s*\nAllow: \//.test(robots), "robots.txt lets everyone else in");
check(robots.includes("Sitemap: https://junhots.com/sitemap.xml"), "robots.txt still has the sitemap");
check(
  readFileSync(new URL("cards/public/robots.txt", root), "utf8").trim() === robots.replace(/Sitemap:.*/, "").trim(),
  "cards.itsjjun.com asks the same of them",
);

// 3. Pages stay static: run_worker_first must never send every request through the Worker. That used up the free
// plan's 100,000 Worker requests a day and took the site down with error 1027 on 2026-12-16.
const wrangler = readFileSync(new URL("wrangler.jsonc", root), "utf8");
const rwf = wrangler.match(/"run_worker_first"\s*:\s*(true|false|\[[^\]]*\])/);
check(!!rwf, "wrangler.jsonc has run_worker_first");
if (rwf) {
  const v = rwf[1];
  const patterns = v.startsWith("[") ? [...v.matchAll(/"([^"]*)"/g)].map((m) => m[1]) : [];
  check(v !== "true", "run_worker_first is not true");
  check(
    !patterns.some((p) => p === "/*" || p === "/" || p === "*" || p === "/**"),
    'run_worker_first has no "/*" catch-all',
  );
}

// 4. The live site (only with a web address)
const site = process.argv[2]?.replace(/\/$/, "");
if (site) {
  const get = async (path, who) => {
    const r = await fetch(site + path, { headers: { "user-agent": UA[who] }, redirect: "manual" });
    return { status: r.status, text: await r.text() };
  };
  // Plain pages ("/", "/tierlist/") skip the Worker (wrangler.jsonc), so only Cloudflare's "Block AI bots" switch covers them
  for (const path of ["/builds/valla", "/api/tierlist?meta"]) {
    for (const who of Object.keys(UA)) {
      const want = blocked.includes(who) ? 403 : 200;
      const got = (await get(path, who)).status;
      check(got === want, `${path} as ${who}: ${got} (want ${want})`);
    }
  }
  const r = await get("/robots.txt", "GPTBot");
  check(
    r.status === 200 && r.text.includes("User-agent: GPTBot"),
    `/robots.txt as GPTBot: ${r.status}, lists the AI bots`,
  );
}

console.log(fails.length ? `\n${fails.length} failed:\n- ${fails.join("\n- ")}` : "\nAll good");
process.exit(fails.length ? 1 : 0);
