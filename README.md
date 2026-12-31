# orrery.live

**Live: <https://orrery.live/>**

An interactive 3D solar system in the browser. Real planet positions computed from JPL data,
comets, spacecraft, a naked-eye star background with constellations, and a time machine covering
3000 BC to 3000 AD. Free, no account, no adverts.

## What it does

- Shows where the planets are right now, or on any date you choose. Drag to orbit, scroll to
  zoom, step time forwards or backwards and watch conjunctions, alignments and retrograde loops
  play out.
- The eight planets and their major moons, dwarf planets, notable comets, and spacecraft
  trajectories (Voyager, New Horizons and others).
- The asteroid belt with Jupiter's Trojans and the Kuiper belt (nearly 5,000 real objects on their own
  orbits), and nine near-Earth asteroids, including Apophis and its April 2029 pass of Earth. All off
  by default.
- Bookmarked historical events and famous planetary alignments to jump straight to.
- A true star field with constellation lines behind it all.
- Installable as an app and usable offline once loaded.
- A night-sky map at [/night-sky/](https://orrery.live/night-sky/): the sky above your own
  horizon tonight, which planets you can see and when, with a point-your-phone-at-the-sky mode.
- Two text guides that share the model: [/now/](https://orrery.live/now/) (where every planet is
  right now) and [/planetary-alignment/](https://orrery.live/planetary-alignment/) (planet parade
  dates, past and future).
- [/planets-on-your-birthday/](https://orrery.live/planets-on-your-birthday/): where the planets
  were on any date from 1000 to 3000 AD (evening or morning sky, constellation, brightness, the
  Moon's phase, a map from above, and your age on every planet). `#date=YYYY-MM-DD` opens a date
  (after a `#`, so a birthday never reaches the server; the older `?date=` still works). Links
  between the pages, and Share, carry the time and place after a `#` too.
- A live Voyager page at [/voyager-1/](https://orrery.live/voyager-1/): where Voyager 1 is right now,
  the moment it passed one light-day from Earth (18 November 2026), and the same figures for Voyager 2.

## How it works

- Static site built on [three.js](https://threejs.org/) (vendored in `lib/`, no CDN):
  `index.html`, `styles.css`, `app.js`, with the data in `stars.js`, `constellations.js`,
  `spacecraft.js`, `asteroids.js` and `belts.js` (loaded only when a belt is switched on). No backend.
- Positions are computed client-side in the J2000 reference frame from JPL's long-range Keplerian
  elements (fitted for 3000 BC – 3000 AD), with JPL Horizons data for the dwarf planets, moons and
  spacecraft and correct planetary spin axes; the time machine is just a change of epoch.
- The guide pages use `guide-orbits.js`, a copy of the planet elements and Kepler solver generated
  from `app.js`, plus `guide-parades.js` (parade dates), `guide-map.js` (the top-down map), `guide-ui.js` and
  `guide.css`; the birthday page uses the night-sky model (`night-sky/astro.js`) for the sky; their live
  sections are pre-rendered into the HTML at publish time and refreshed by JavaScript.
- The star background is the HYG catalogue; constellation lines derive from d3-celestial;
  planet and sky textures are from Solar System Scope.
- Installable PWA: `manifest.json` and a service worker (`sw.js`) — code and navigations are
  served network-first, the large textures cache-first, so repeat visits and offline use skip the
  downloads.
- Hosted as static files on S3 behind CloudFront with a strict Content-Security-Policy
  (`script-src 'self'`, no inline scripts or styles).

## Licence

MIT for this project's own code — see [LICENSE](LICENSE), which also lists the third-party
components and their licences:

- three.js — MIT
- Constellation lines (from d3-celestial) — BSD-3-Clause
- Star catalogue (from the HYG database) — CC BY-SA 4.0 (share-alike applies to that data)
- Spacecraft trajectories — generated from NASA/JPL Horizons, US government work
- Textures — CC BY 4.0, Solar System Scope

Built by Adam Woodland with the assistance of AI (Anthropic Claude).
