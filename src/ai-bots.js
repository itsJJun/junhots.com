// Keep AI crawlers and scrapers off junhots.com.
// public/robots.txt asks them to stay out; this answers 403 to the ones that ignore it.
// A bot is matched by a piece of its User-Agent, any letter case. Search engines (Googlebot, Bingbot, Applebot)
// and link previews (Discordbot, Twitterbot, Slackbot, facebookexternalhit) aren't on the list, so they still get
// every page. Google-Extended and Applebot-Extended are only robots.txt names (they never send a User-Agent),
// so they're in robots.txt but not here.
// When adding a bot: add it here AND to public/robots.txt, then run `node tools/check_ai_bots.mjs`.
export const AI_BOTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "FacebookBot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "AI2Bot",
  "Ai2Bot-Dolma",
  "YouBot",
  "DuckAssistBot",
  "MistralAI-User",
  "PanguBot",
  "Timpibot",
  "omgili",
  "omgilibot",
  "ImagesiftBot",
  "img2dataset",
  "Kangaroo Bot",
  "Webzio-Extended",
  "Scrapy",
  "iaskspider/2.0",
  "ICC-Crawler",
  "Sidetrade indexer bot",
  "VelenPublicWebCrawler",
  "FriendlyCrawler",
  "ISSCyberRiskCrawler",
];

const lower = AI_BOTS.map((b) => b.toLowerCase());

export function isAiBot(userAgent) {
  const ua = String(userAgent || "").toLowerCase();
  return !!ua && lower.some((b) => ua.includes(b));
}

// The 403 for an AI bot, or null to carry on. robots.txt stays open to everyone so bots can read the rules.
export function blockAiBot(request, url) {
  if (url.pathname === "/robots.txt") return null;
  if (!isAiBot(request.headers.get("user-agent"))) return null;
  return new Response("AI crawlers are not allowed on junhots.com. See /robots.txt\n", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
