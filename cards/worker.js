// cards.itsjjun.com: passes what the page asks on to the junhots Worker, which keeps the cards (src/cards.js) and the
// visit counts (src/stats.js). The request goes on as it came, address included, so a sign-in made here counts here
// only. Everything else of junhots.com stays out.
export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    return pathname.startsWith("/api/cards/") || pathname === "/api/hit"
      ? env.MAIN.fetch(request)
      : new Response("Not found", { status: 404 });
  },
};
