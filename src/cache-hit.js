// An answer kept in caches.default comes back with Cloudflare's "Browser Cache TTL" (4 hours on this site) in place of
// our own cache-control, so visitors' browsers kept the Live dot and the stream schedule for hours (2026-12-27: /api/live
// said max-age=14400 on every cache hit, max-age=60 only on a miss). Hand out a new answer with our own cache-control.
// Cloudflare's own copy still expires after our max-age; this only changes what browsers are told.
export async function cacheHit(hit, cacheControl) {
  const headers = new Headers(hit.headers);
  headers.set("cache-control", cacheControl);
  for (const name of ["age", "cf-cache-status", "expires", "last-modified", "etag"]) headers.delete(name);
  return new Response(await hit.text(), { status: hit.status, headers });
}
