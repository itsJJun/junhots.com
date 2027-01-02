// Shared top bar for Jun's sites. The bar works without this file; this adds new sites, the Live dot and the sliding row.
(() => {
  const bar = document.getElementById('jjbar');
  if (!bar) return;
  const SITES = 'https://itsjjun.com/sites.json', LIVE = 'https://junhots.com/api/live';
  const HOUR = 36e5, MINUTE = 6e4;
  const list = bar.querySelector('.jjb-list'), twitch = bar.querySelector('.jjb-twitch');

  // Remembers a good answer for `keep` and a failed one for a minute.
  async function ask(url, keep) {
    const key = `jjbar:${url}`;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(key)); } catch {}
    if (old && Date.now() - old.at < keep && old.at <= Date.now()) return old.data;
    let data = null;
    try {
      const answer = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(5000) });
      if (answer.ok) data = await answer.json();
    } catch {}
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now() - (data ? 0 : keep - MINUTE), data })); } catch {}
    return data;
  }

  const ours = (address) => {
    try {
      const { protocol, hostname, username, port } = new URL(address);
      return protocol === 'https:' && !username && !port && /^([a-z0-9-]+\.)*(itsjjun|junhots)\.com$/.test(hostname);
    } catch { return false; }
  };
  const good = (site) => site && typeof site.id === 'string' && /^[a-z0-9-]{1,20}$/.test(site.id) && typeof site.name === 'string' && site.name.trim() && /^[\w .:+-]{1,16}$/.test(site.name) && ours(site.url);
  const goodNew = (site) => [site.dark, site.light].every((c) => /^#[0-9a-f]{6}$/i.test(c)) && typeof site.icon === 'string' && /^[MLHVCSQTAZ\d\s.,e-]{4,4000}$/i.test(site.icon);

  function add({ id, name, url, dark, light, icon }) {
    const link = document.createElement('a'), label = document.createElement('b'), NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.overflow = 'hidden';
    for (const [key, value] of [['d', icon], ['fill', 'currentColor'], ['fill-rule', 'evenodd']]) path.setAttribute(key, value);
    svg.append(path);
    label.textContent = name;
    link.dataset.id = id;
    link.href = url;
    const paint = () => link.style.setProperty('--jjb-game', document.documentElement.dataset.theme === 'light' ? light : dark);
    paint();
    new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
    link.append(svg, label);
    list.append(link);
  }

  // Known sites only get a changed address; sites this page doesn't know yet go at the end.
  ask(SITES, 6 * HOUR).then((data) => {
    for (const site of Array.isArray(data?.sites) ? data.sites.slice(0, 30) : []) {
      if (!good(site)) continue;
      const known = [...list.children].find((link) => link.dataset.id === site.id);
      if (known) known.href = site.url;
      else if (goodNew(site)) add(site);
    }
    fit();
  });

  ask(LIVE, 3 * MINUTE).then((data) => {
    if (data?.live !== true) return;
    twitch.classList.add('jjb-live');
    twitch.querySelector('b').textContent = 'Live';
    twitch.setAttribute('aria-label', 'Live now on Twitch');
  });

  function slide() {
    const hidden = list.scrollWidth - list.clientWidth;
    list.classList.toggle('jjb-more-left', list.scrollLeft > 1);
    list.classList.toggle('jjb-more-right', hidden - list.scrollLeft > 1);
  }
  const center = (link) => { list.scrollLeft = link.offsetLeft - list.offsetLeft - (list.clientWidth - link.offsetWidth) / 2; };
  // Closer together when they don't all fit, so the next one peeks out; the current site stays in view.
  function fit() {
    list.classList.remove('jjb-tight');
    list.classList.toggle('jjb-tight', list.scrollWidth > list.clientWidth);
    const here = list.querySelector('[aria-current]');
    if (here) center(here);
    slide();
  }
  list.addEventListener('focusin', ({ target }) => { if (target.matches(':focus-visible')) center(target); });
  list.addEventListener('scroll', slide, { passive: true });

  // How much of the bar is still on screen, for a fixed side menu that starts under it.
  let last = null;
  function seen() {
    const now = `${Math.max(0, Math.round(bar.getBoundingClientRect().bottom))}px`;
    if (now !== last) document.documentElement.style.setProperty('--jjb-seen', (last = now));
  }
  addEventListener('scroll', seen, { passive: true });
  // Only a new width: phones also report a resize each time their address bar slides away.
  let width = innerWidth;
  addEventListener('resize', () => {
    seen();
    if (innerWidth !== width) { width = innerWidth; fit(); }
  });
  seen();
  fit();
})();
