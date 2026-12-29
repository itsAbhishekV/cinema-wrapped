// Adds the TMDB key on the server so it never reaches the browser.
// Only the four read-only TMDB calls the app makes, plus a member's public Letterboxd feed.
const ROUTES = [
  [/^\/configuration$/, [], {}],
  [/^\/search\/movie$/, ['query', 'year'], { include_adult: 'false' }],
  [/^\/movie\/\d{1,9}$/, [], { append_to_response: 'credits' }],
  [/^\/movie\/\d{1,9}\/images$/, ['include_image_language'], {}],
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    if (!env.ALLOWED_ORIGINS.split(',').includes(origin)) return new Response('Forbidden', { status: 403 });
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Expose-Headers': 'Retry-After', Vary: 'Origin' };
    const reply = (body, status, headers = {}) => new Response(body, { status, headers: { ...cors, ...headers } });
    if (request.method !== 'GET') return reply('Method not allowed', 405);

    const url = new URL(request.url);
    const feed = /^\/rss\/([A-Za-z0-9_]{1,40})$/.exec(url.pathname);
    const route = ROUTES.find(([path]) => path.test(url.pathname));
    if (!route && !feed) return reply('Not found', 404);

    const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!success) return reply('Too many requests', 429, { 'Retry-After': '30' });

    if (feed) {
      const res = await fetch(`https://letterboxd.com/${feed[1].toLowerCase()}/rss/`, { headers: { 'User-Agent': 'Aftercredits' } }).catch(() => undefined);
      if (!res) return reply('Letterboxd unreachable', 502);
      return reply(res.body, res.status, { 'Content-Type': 'application/xml' });
    }

    const [, allowed, fixed] = route;
    const params = new URLSearchParams(fixed);
    for (const name of allowed) {
      const value = url.searchParams.get(name);
      if (value) params.set(name, value.slice(0, 200));
    }
    const bearer = env.TMDB_KEY.length > 40;
    if (!bearer) params.set('api_key', env.TMDB_KEY);
    const target = `https://api.themoviedb.org/3${url.pathname}?${params}`;
    const init = { headers: bearer ? { Authorization: `Bearer ${env.TMDB_KEY}` } : {} };
    let res;
    for (let attempt = 0; attempt < 3 && !res; attempt++) {
      // A dropped connection throws; without this the browser would only see a CORS error.
      res = await fetch(target, init).catch(() => undefined);
    }
    if (!res) return reply('TMDB unreachable', 502);
    const headers = { 'Content-Type': 'application/json' };
    const retry = res.headers.get('Retry-After');
    if (retry) headers['Retry-After'] = retry;
    return reply(res.body, res.status, headers);
  },
};
