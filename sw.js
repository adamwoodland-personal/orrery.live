// Service worker for orrery.live.
//
// Strategy:
//  - Code, data and navigations: NETWORK-FIRST. Online users always get the
//    freshly deployed files (nothing here is fingerprinted); the cached copy
//    only serves when the network is unavailable.
//  - Textures (/textures/: the Sun, the planets, the Moon and the Milky Way):
//    CACHE-FIRST from ASSETS, which a deploy keeps (see below), so repeat visits
//    and offline use skip the download entirely.
//  - Other images: CACHE-FIRST.
//  - Bump CACHE on deploys that must wipe stale entries (activate deletes
//    every other cache version), and on any that changes a texture.
const CACHE = 'orrery-v50';
const CORE = [
	'/',
	'/index.html',
	'/styles.css',
	'/app.js',
	'/stars.js',
	'/constellations.js',
	'/spacecraft.js',
	'/asteroids.js',
	'/belts.js',
	'/lib/three.module.js',
	'/lib/three.core.js',
	'/lib/jsm/controls/OrbitControls.js',
	'/favicon.svg',
	'/manifest.json',
	// The night-sky map (/night-sky/) and its modules, so it also opens offline.
	'/night-sky/',
	'/night-sky/sky.css',
	'/night-sky/sky.js',
	'/night-sky/astro.js',
	'/night-sky/vsop87.js',
	'/night-sky/orientation.js',
	'/night-sky/cities.js',
	'/night-sky/constellation-names.js',
	'/night-sky/sky-info.js',
	'/guide-orbits.js'
];

// ---- The big files, kept across deploys (2026-11-28; the fleet block, as in lookupanddown.com,
// whatsacross.com, talkinghurts.com and c2paview.com) ---------------------------------------------
// They used to sit in CACHE, so every deploy threw them away and a returning visitor downloaded them
// again. They now live in ASSETS, which a deploy keeps. Each update (install) asks the server whether
// each kept file has changed, with a HEAD request (headers only, no body), and compares ETags
// (CloudFront marks a compressed copy's ETag weak, W/"…", so the W/ is ignored). An unchanged file is
// kept; a changed one is fetched again (a precached one at once, any other when next needed). So a
// file changed in place needs only the usual CACHE bump, which is what makes the update run. The new
// copies go into STAGE and are swapped in on activate, never while the old worker may still be
// serving from ASSETS.
const ASSETS = 'orrery-assets';
const STAGE = 'orrery-assets-next';
// The night-sky map's Milky Way (phone size; on by default there), so it is there offline too.
const ASSET_CORE = ['/textures/milkyway-gaia-4k.jpg'];
const isAsset = (url) => /^\/textures\/[^/]+$/.test(new URL(url, location.href).pathname);
const etagOf = (res) => ((res && res.headers.get('ETag')) || '').replace(/^W\//, '');
const GONE = 'X-Asset-Gone';   // a STAGE entry carrying this header means "delete it from ASSETS"

async function stageAssets() {
	await caches.delete(STAGE);   // what a half-finished earlier install left
	const assets = await caches.open(ASSETS), stage = await caches.open(STAGE);
	// What this browser holds: ASSETS, then any big file an older worker kept in its own cache.
	const held = new Map();
	for (const r of await assets.keys()) held.set(new URL(r.url).pathname, { c: assets, r, kept: true });
	for (const k of await caches.keys()) {
		if (k === ASSETS || k === STAGE || k === CACHE) continue;
		const c = await caches.open(k);
		for (const r of await c.keys()) {
			const p = new URL(r.url).pathname;
			if (isAsset(r.url) && !held.has(p)) held.set(p, { c, r, kept: false });
		}
	}
	await Promise.all([...new Set([...held.keys(), ...ASSET_CORE])].map(async (p) => {
		const h = held.get(p), copy = h && await h.c.match(h.r);
		let same = false;
		if (copy && etagOf(copy)) {
			try {
				const head = await fetch(p, { method: 'HEAD', cache: 'no-store' });
				same = head.ok && etagOf(head) === etagOf(copy);
			} catch (err) { same = true; }   // no answer: keep what is here
		}
		if (same) { if (!h.kept) await stage.put(p, copy); return; }   // an older cache's copy moves across
		// Changed, gone from the server, or never fetched. A precached file is fetched now (a failure fails
		// the install, as addAll always did); any other kept one is dropped, to be fetched when next needed.
		if (ASSET_CORE.includes(p)) await stage.add(new Request(p, { cache: 'no-cache' }));
		else if (h && h.kept) await stage.put(p, new Response(null, { headers: { [GONE]: '1' } }));
	}));
}

async function applyAssets() {
	if (!(await caches.has(STAGE))) return;
	const stage = await caches.open(STAGE), assets = await caches.open(ASSETS);
	for (const r of await stage.keys()) {
		const res = await stage.match(r);
		if (res.headers.get(GONE)) await assets.delete(r);
		else await assets.put(r, res);
	}
	await caches.delete(STAGE);
}

async function fromAssets(e, req) {
	const c = await caches.open(ASSETS);
	const hit = await c.match(req);
	if (hit) return hit;
	const res = await fetch(req);
	// waitUntil keeps the worker alive until the write lands.
	if (res.ok) e.waitUntil(c.put(req, res.clone()).catch(() => { /* storage full: carry on */ }));
	return res;
}
// ---- end of the fleet block ----

self.addEventListener('install', (e) => {
	e.waitUntil(
		Promise.all([caches.open(CACHE).then((c) => c.addAll(CORE)), stageAssets()])
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (e) => {
	e.waitUntil(
		applyAssets()
			.then(() => caches.keys())
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== ASSETS).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

	if (isAsset(req.url)) { e.respondWith(fromAssets(e, req)); return; }

	if (req.destination === 'image') {
		// Other images: cache-first (immutable in practice).
		e.respondWith(
			caches.open(CACHE).then(async (c) => {
				const hit = await c.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				// waitUntil keeps the worker alive until the write lands.
				if (res.ok) e.waitUntil(c.put(req, res.clone()));
				return res;
			})
		);
		return;
	}

	// Everything else: network-first with cache fallback; navigations fall
	// back to the cached shell (share-link query strings and all).
	// A page is stored and looked up under its address without the query or the "#"
	// part (2026-12-14): an old ?at=/?date=/?t= link, or a #… one, must not leave the
	// place or birthday in Cache Storage. The page is the same file whatever the query,
	// so that copy is the clean page, and it serves any of its links offline.
	const url = new URL(req.url);
	const key = req.mode === 'navigate' ? url.origin + url.pathname : req;
	e.respondWith(
		fetch(req)
			.then((res) => {
				if (res.ok) {
					const copy = res.clone();
					e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)));
				}
				return res;
			})
			.catch(async () => {
				const hit = await caches.match(key);
				if (hit) return hit;
				if (req.mode === 'navigate') {
					// Each app page falls back to its own cached shell (query strings and all).
					const path = new URL(req.url).pathname;
					const shell = (path.startsWith('/night-sky') && await caches.match('/night-sky/')) || await caches.match('/index.html');
					if (shell) return shell;
				}
				return Response.error();
			})
	);
});
