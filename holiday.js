// Seasonal decorations for the header of the map page.
//
// The page dresses itself up by the visitor's own date:
//   Christmas        Dec 1 – Dec 26   string lights, snow, a moon and a
//                                     reindeer team pulling a sleigh
//   New Year         Dec 27 – Jan 7   fireworks and a golden dragon
//   Lunar New Year   2 days before New Year's Day until the Lantern
//                    Festival (day 15)  red lanterns, a dragon, fireworks
//
// Preview any season with ?holiday=christmas, ?holiday=newyear or
// ?holiday=lunar; ?holiday=off turns the decorations off.
//
// Everything is drawn behind the title in the header, ignores the mouse,
// pauses when the header is scrolled out of view or the tab is hidden, and
// holds still for visitors who ask for reduced motion.
(function () {
    'use strict';

    // Lunar New Year's Day (published dates; Intl's Chinese calendar is used
    // as a fallback for years outside the table).
    const LUNAR_NEW_YEAR = {
        2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03',
        2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08',
        2036: '01-28', 2037: '02-15', 2038: '02-04', 2039: '01-24', 2040: '02-12'
    };

    function lunarNewYear(year) {
        if (LUNAR_NEW_YEAR[year]) {
            const [m, d] = LUNAR_NEW_YEAR[year].split('-').map(Number);
            return new Date(year, m - 1, d);
        }
        try {
            const f = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' });
            for (let d = new Date(year, 0, 19); d.getMonth() < 2; d.setDate(d.getDate() + 1)) {
                const p = f.formatToParts(d);
                const month = p.find(x => x.type === 'month'), day = p.find(x => x.type === 'day');
                if (month && day && month.value === '1' && day.value === '1') return new Date(d);
            }
        } catch (e) { /* no Chinese calendar in this browser */ }
        return null;
    }

    function seasonFor(now) {
        const m = now.getMonth() + 1, d = now.getDate();
        if (m === 12 && d <= 26) return 'christmas';
        if ((m === 12 && d >= 27) || (m === 1 && d <= 7)) return 'newyear';
        const lny = lunarNewYear(now.getFullYear());
        if (lny) {
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const days = Math.round((today - lny) / 864e5);
            if (days >= -2 && days <= 14) return 'lunar';
        }
        return null;
    }

    const asked = (new URLSearchParams(location.search).get('holiday') || '').toLowerCase();
    const ALIASES = { christmas: 'christmas', xmas: 'christmas', newyear: 'newyear', 'new-year': 'newyear', lunar: 'lunar', cny: 'lunar', 'lunar-new-year': 'lunar', off: 'off', none: 'off' };
    let season = ALIASES[asked] || seasonFor(new Date());
    if (!season || season === 'off') return;

    const header = document.querySelector('header');
    if (!header) return;

    // ?still shows the decorations without motion, as reduced-motion visitors see them
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        || new URLSearchParams(location.search).has('still');
    const SVGNS = 'http://www.w3.org/2000/svg';
    const rand = (a, b) => a + Math.random() * (b - a);
    const now = new Date();

    // ---------------------------------------------------------------- styles
    const css = `
header.hol { position: relative; overflow: hidden; isolation: isolate; padding-bottom: 6rem; }
header.hol h1, header.hol .subtitle { position: relative; z-index: 2; text-shadow: 0 2px 14px rgba(4,18,38,.55), 0 1px 2px rgba(4,18,38,.35); }
.hol-layer { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
.hol-layer svg, .hol-layer canvas { display: block; }
.hol-greet {
    position: absolute; left: 0; right: 0; bottom: calc(3.4rem + .8rem); z-index: 2;
    text-align: center; pointer-events: none;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif; font-style: italic;
    font-size: .98rem; letter-spacing: .04em; color: #ffe3a3;
    text-shadow: 0 0 12px rgba(255,200,110,.45), 0 1px 2px rgba(4,18,38,.5);
    opacity: 0; animation: hol-fade-in 1.2s ease .6s forwards;
}
.hol-greet span { opacity: .8; margin: 0 .55em; font-style: normal; font-size: .75em; vertical-align: .12em; }
@keyframes hol-fade-in { to { opacity: 1; } }
.hol-paused, .hol-paused * { animation-play-state: paused !important; }

/* --- Christmas --- */
.hol-lights { position: absolute; top: 0; left: 0; }
.hol-bulb { animation: hol-twinkle var(--dur, 2.4s) ease-in-out var(--delay, 0s) infinite alternate; }
.hol-halo { animation: hol-glow var(--dur, 2.4s) ease-in-out var(--delay, 0s) infinite alternate; }
@keyframes hol-twinkle { from { opacity: 1; } to { opacity: .55; } }
@keyframes hol-glow { from { opacity: .95; } to { opacity: .15; } }
.hol-star { animation: hol-star var(--dur, 3s) ease-in-out var(--delay, 0s) infinite alternate; transform-box: fill-box; transform-origin: center; }
@keyframes hol-star { from { opacity: .95; transform: scale(1); } to { opacity: .2; transform: scale(.6); } }
.hol-moon { position: absolute; top: 34px; right: 7%; width: 54px; height: 54px; filter: drop-shadow(0 0 14px rgba(255,236,190,.55)); }
.hol-snow { position: absolute; left: -20px; right: -20px; top: -260px; bottom: 0; will-change: transform; }
.hol-snow.far {
    background-image:
        radial-gradient(circle at 20px 30px, rgba(255,255,255,.75) 0 1.1px, transparent 1.6px),
        radial-gradient(circle at 90px 120px, rgba(255,255,255,.6) 0 1px, transparent 1.5px),
        radial-gradient(circle at 150px 60px, rgba(255,255,255,.7) 0 1.2px, transparent 1.7px),
        radial-gradient(circle at 60px 180px, rgba(255,255,255,.55) 0 .9px, transparent 1.4px),
        radial-gradient(circle at 180px 200px, rgba(255,255,255,.65) 0 1.1px, transparent 1.6px),
        radial-gradient(circle at 120px 10px, rgba(255,255,255,.5) 0 .9px, transparent 1.4px);
    background-size: 220px 220px;
    animation: hol-snow-far 16s linear infinite;
}
.hol-snow.near {
    background-image:
        radial-gradient(circle at 40px 70px, rgba(255,255,255,.9) 0 2px, transparent 2.8px),
        radial-gradient(circle at 200px 20px, rgba(255,255,255,.8) 0 1.6px, transparent 2.4px),
        radial-gradient(circle at 140px 190px, rgba(255,255,255,.85) 0 2.2px, transparent 3px),
        radial-gradient(circle at 250px 140px, rgba(255,255,255,.7) 0 1.5px, transparent 2.3px);
    background-size: 260px 260px;
    animation: hol-snow-near 9s linear infinite;
}
@keyframes hol-snow-far { from { transform: translate3d(0,0,0); } to { transform: translate3d(-20px,220px,0); } }
@keyframes hol-snow-near { from { transform: translate3d(0,0,0); } to { transform: translate3d(26px,260px,0); } }

.hol-team-path { position: absolute; left: 0; top: 30px; width: 470px; animation: hol-fly 26s linear 1.2s infinite; transform: translate(-480px, 70px); will-change: transform; }
.hol-team-bob { animation: hol-bob 2.6s ease-in-out infinite alternate; filter: drop-shadow(0 0 7px rgba(255,214,140,.5)); }
.hol-team-bob svg { width: 100%; height: auto; overflow: visible; }
@keyframes hol-fly {
    0%   { transform: translate(-560px, 78px) rotate(-3deg); }
    66%  { transform: translate(calc(100vw + 40px), -6px) rotate(-7deg); }
    100% { transform: translate(calc(100vw + 40px), -6px) rotate(-7deg); }
}
@keyframes hol-bob { from { transform: translateY(-5px); } to { transform: translateY(6px); } }
.hol-deer { animation: hol-deer-bob 1.3s ease-in-out var(--delay) infinite alternate; }
@keyframes hol-deer-bob { from { transform: translateY(-2px); } to { transform: translateY(2.5px); } }
.hol-fl, .hol-bl { transform-box: fill-box; }
.hol-fl { transform-origin: 12% 0; animation: hol-front .65s ease-in-out var(--delay) infinite alternate; }
.hol-bl { transform-origin: 92% 0; animation: hol-back .65s ease-in-out var(--delay) infinite alternate; }
@keyframes hol-front { from { transform: rotate(-11deg); } to { transform: rotate(10deg); } }
@keyframes hol-back { from { transform: rotate(10deg); } to { transform: rotate(-10deg); } }
.hol-spark { animation: hol-star 1.1s ease-in-out var(--delay) infinite alternate; transform-box: fill-box; transform-origin: center; }

/* --- Lunar New Year lanterns --- */
.hol-lantern { position: absolute; top: -4px; width: 40px; transform-origin: 50% 0; animation: hol-sway var(--dur, 4s) ease-in-out var(--delay, 0s) infinite alternate; filter: drop-shadow(0 4px 10px rgba(255,80,40,.45)); }
.hol-lantern svg { width: 100%; height: auto; overflow: visible; }
@keyframes hol-sway { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }

/* --- still pictures for reduced motion --- */
.hol-static .hol-team-path { animation: none; transform: translate(calc(100vw - 540px), 6px) rotate(-5deg); }
.hol-static .hol-snow, .hol-static .hol-bulb, .hol-static .hol-halo, .hol-static .hol-star,
.hol-static .hol-team-bob, .hol-static .hol-deer, .hol-static .hol-fl, .hol-static .hol-bl,
.hol-static .hol-spark, .hol-static .hol-lantern { animation: none !important; }
.hol-static ~ .hol-greet { animation: none; opacity: 1; }

@media (max-width: 520px) {
    header.hol { padding-bottom: 4.9rem; }
    .hol-greet { bottom: calc(2.6rem + .6rem); font-size: .86rem; }
    .hol-moon { top: 30px; right: 4%; width: 38px; height: 38px; }
    .hol-team-path { width: 250px; top: 22px; }
    .hol-static .hol-team-path { transform: translate(calc(100vw - 268px), 4px) rotate(-5deg); }
    .hol-lantern { width: 26px; }
    .hol-lantern.inner { display: none; }
}
@media (prefers-color-scheme: dark) {
    .hol-greet { color: #ffd98a; }
}
@media print { .hol-layer, .hol-greet { display: none; } }
`;
    const style = document.createElement('style');
    style.id = 'holiday-style';
    style.textContent = css;
    document.head.appendChild(style);

    header.classList.add('hol', 'hol-' + season);
    const layer = document.createElement('div');
    layer.className = 'hol-layer' + (reduceMotion ? ' hol-static' : '');
    layer.setAttribute('aria-hidden', 'true');
    header.insertBefore(layer, header.firstChild);

    const greet = document.createElement('div');
    greet.className = 'hol-greet';
    greet.setAttribute('aria-hidden', 'true');
    const nyYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    greet.innerHTML = {
        christmas: '<span>✦</span>Merry Christmas<span>✦</span>',
        newyear: '<span>✦</span>Happy New Year ' + nyYear + '<span>✦</span>',
        lunar: '<span>✦</span>Happy Lunar New Year · 新春快乐<span>✦</span>'
    }[season];
    header.appendChild(greet);

    // Pause everything while the header is off screen or the tab is hidden.
    let headerVisible = true;
    const listeners = [];
    function updateRunning() {
        const run = headerVisible && !document.hidden;
        layer.classList.toggle('hol-paused', !run);
        listeners.forEach(fn => fn(run));
    }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
            headerVisible = entries[entries.length - 1].isIntersecting;
            updateRunning();
        }).observe(header);
    }
    document.addEventListener('visibilitychange', updateRunning);

    // The map overlaps the bottom of the header; this is the part people see.
    function visibleHeight() {
        const wrap = document.querySelector('.map-wrap');
        const overlap = wrap ? Math.max(0, -parseFloat(getComputedStyle(wrap).marginTop) || 0) : 0;
        return Math.max(120, header.clientHeight - overlap);
    }

    function svgEl(tag, attrs, parent) {
        const el = document.createElementNS(SVGNS, tag);
        for (const k in attrs) el.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(el);
        return el;
    }

    // ============================================================ Christmas
    function christmas() {
        layer.insertAdjacentHTML('beforeend', '<div class="hol-snow far"></div>');

        // twinkling stars
        const stars = svgEl('svg', { width: '100%', height: '100%', style: 'position:absolute;inset:0' }, layer);
        for (let i = 0; i < 22; i++) {
            const x = rand(2, 98), y = rand(14, 62), r = rand(1.4, 3);
            const star = svgEl('path', {
                class: 'hol-star',
                d: `M0,${-r * 2} L${r * .45},${-r * .45} L${r * 2},0 L${r * .45},${r * .45} L0,${r * 2} L${-r * .45},${r * .45} L${-r * 2},0 L${-r * .45},${-r * .45} Z`,
                fill: '#fff6dc',
                transform: `translate(0 0)`,
                style: `--dur:${rand(1.8, 3.6).toFixed(2)}s;--delay:-${rand(0, 3).toFixed(2)}s`
            }, stars);
            // position with a nested svg so percentages work
            const holder = svgEl('svg', { x: x + '%', y: y + '%', overflow: 'visible' }, stars);
            holder.appendChild(star);
        }

        // crescent moon
        layer.insertAdjacentHTML('beforeend', `
<svg class="hol-moon" viewBox="0 0 60 60">
  <defs>
    <radialGradient id="holMoonFill" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#ffe9b8"/><stop offset="1" stop-color="#f3cf86"/>
    </radialGradient>
    <mask id="holMoonMask"><rect width="60" height="60" fill="#fff"/><circle cx="40" cy="22" r="20" fill="#000"/></mask>
  </defs>
  <circle cx="30" cy="30" r="22" fill="url(#holMoonFill)" mask="url(#holMoonMask)"/>
  <circle cx="20" cy="38" r="2.2" fill="#e9c27a" opacity=".45" mask="url(#holMoonMask)"/>
  <circle cx="14" cy="28" r="1.4" fill="#e9c27a" opacity=".4" mask="url(#holMoonMask)"/>
</svg>`);

        // the reindeer team
        layer.insertAdjacentHTML('beforeend', `<div class="hol-team-path"><div class="hol-team-bob">${teamSVG()}</div></div>`);
        layer.insertAdjacentHTML('beforeend', '<div class="hol-snow near"></div>');

        // string lights along the top edge, rebuilt when the width changes
        const lights = svgEl('svg', { class: 'hol-lights', height: 40 }, layer);
        let builtFor = 0;
        function buildLights() {
            const W = header.clientWidth;
            if (Math.abs(W - builtFor) < 2) return;
            builtFor = W;
            lights.setAttribute('width', W);
            lights.setAttribute('viewBox', `0 0 ${W} 40`);
            lights.innerHTML = '';
            const colors = ['#ff4d5e', '#ffd166', '#3ddc97', '#4cc9f0', '#ff8fab'];
            const defs = svgEl('defs', {}, lights);
            colors.forEach((c, i) => {
                const g = svgEl('radialGradient', { id: 'holHalo' + i }, defs);
                svgEl('stop', { offset: '0', 'stop-color': c, 'stop-opacity': '.85' }, g);
                svgEl('stop', { offset: '1', 'stop-color': c, 'stop-opacity': '0' }, g);
            });
            const n = Math.max(3, Math.round(W / 118)), sw = W / n, sag = 13;
            let d = '';
            for (let k = 0; k < n; k++) {
                const x0 = k * sw;
                d += `M${x0},1 Q${x0 + sw / 2},${1 + sag * 2} ${x0 + sw},1 `;
            }
            svgEl('path', { d, fill: 'none', stroke: '#173a2b', 'stroke-width': 1.6, opacity: .9 }, lights);
            let ci = 0;
            for (let k = 0; k < n; k++) {
                const x0 = k * sw;
                for (const t of [0.22, 0.5, 0.78]) {
                    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + sw / 2) + t * t * (x0 + sw);
                    const y = (1 - t) * (1 - t) * 1 + 2 * (1 - t) * t * (1 + sag * 2) + t * t * 1;
                    const c = ci++ % colors.length;
                    const timing = `--dur:${rand(1.4, 3.2).toFixed(2)}s;--delay:-${rand(0, 3).toFixed(2)}s`;
                    const g = svgEl('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, lights);
                    svgEl('circle', { class: 'hol-halo', cx: 0, cy: 8, r: 11, fill: `url(#holHalo${c})`, style: timing }, g);
                    svgEl('rect', { x: -2, y: 0, width: 4, height: 3.6, rx: 1, fill: '#2c5a3f' }, g);
                    svgEl('path', { class: 'hol-bulb', d: 'M0,3 C3.6,3 4.2,7.5 3.2,10 C2.4,12.2 1.2,13.2 0,13.2 C-1.2,13.2 -2.4,12.2 -3.2,10 C-4.2,7.5 -3.6,3 0,3 Z', fill: colors[c], style: timing }, g);
                    svgEl('ellipse', { cx: -1.2, cy: 6.5, rx: .9, ry: 1.8, fill: '#fff', opacity: .55 }, g);
                }
            }
        }
        buildLights();
        window.addEventListener('resize', buildLights);
    }

    function deerSVG(x, y, delay, shade, lead) {
        // a leaping cartoon reindeer facing right, about 70 x 50
        // legs are filled, tapered shapes: thigh, joint, slim cannon bone, then a
        // cloven hoof with a tuft of pale fur above it
        const leg = (pts, far) => {
            const n = pts.length, L = [], R = [];
            for (let i = 0; i < n; i++) {
                const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
                let tx = b[0] - a[0], ty = b[1] - a[1];
                const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
                const h = pts[i][2] / 2;
                L.push([pts[i][0] - ty * h, pts[i][1] + tx * h]);
                R.push([pts[i][0] + ty * h, pts[i][1] - tx * h]);
            }
            const f = v => v.toFixed(2);
            const smooth = P => {   // Catmull-Rom through P, as cubic Béziers
                let d = '';
                for (let i = 0; i < P.length - 1; i++) {
                    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
                    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
                }
                return d;
            };
            const e = pts[n - 1], q = pts[n - 2];
            let ex = e[0] - q[0], ey = e[1] - q[1];
            const el = Math.hypot(ex, ey); ex /= el; ey /= el;
            const tip = [e[0] + ex * e[2] * .6, e[1] + ey * e[2] * .6];
            const d = `M${f(L[0][0])},${f(L[0][1])}${smooth(L)} Q${f(tip[0])},${f(tip[1])} ${f(R[n - 1][0])},${f(R[n - 1][1])}${smooth(R.slice().reverse())} Z`;
            const ang = (Math.atan2(ey, ex) * 180 / Math.PI).toFixed(1);
            // a soft crease at the hock or knee
            const j = pts[2], jw = j[2] * .62;
            return `<path d="${d}" fill="url(#${far ? 'holDeerLegFar' : 'holDeerLeg'})" stroke="#7d4a1f" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M${f(j[0] - jw)},${f(j[1] - jw * .3)} Q${f(j[0])},${f(j[1] + jw * .5)} ${f(j[0] + jw)},${f(j[1] - jw * .3)}" fill="none" stroke="#7d4a1f" stroke-width=".45" opacity=".55" stroke-linecap="round"/>
    <g transform="translate(${f(e[0])} ${f(e[1])}) rotate(${ang})">
      <path d="M-2.8,-1.55 C-1.7,-2.9 -.4,-2.3 .1,-1.35 L.1,1.35 C-.4,2.3 -1.7,2.9 -2.8,1.55 C-2.2,.6 -2.2,-.6 -2.8,-1.55 Z" fill="${far ? '#ead2a8' : '#fff1d6'}"/>
      <path d="M-.3,-1.55 C1.3,-1.95 2.9,-1.75 3.5,-.6 C3.9,.4 3.3,1.6 1.9,1.85 L-.3,1.65 Z" fill="#3b2412"/>
      <path d="M.7,.1 L3.4,.1" stroke="#7a5638" stroke-width=".4" stroke-linecap="round"/>
      <path d="M.3,-1.05 C1.3,-1.4 2.3,-1.3 2.9,-.8" stroke="#8a6a4a" stroke-width=".35" fill="none" stroke-linecap="round"/>
    </g>`;
        };
        const nose = lead
            ? `<circle cx="68.3" cy="9.5" r="4.6" fill="url(#holNoseGlow)"/><circle cx="68.3" cy="9.5" r="1.9" fill="#ff3b4a"/><circle cx="67.8" cy="8.9" r=".6" fill="#fff" opacity=".85"/>`
            : `<ellipse cx="68.2" cy="9.4" rx="1.7" ry="1.4" fill="#3b2412"/><circle cx="67.7" cy="8.9" r=".45" fill="#fff" opacity=".6"/>`;
        return `
<g transform="translate(${x} ${y})"><g class="hol-deer" style="--delay:${delay}s" opacity="${shade}">
  <g class="hol-bl">
    ${leg([[25, 28, 8], [21.4, 33, 5.8], [17.4, 36.4, 3.3], [12.6, 38.2, 2.4], [8.4, 39.3, 2.1]], true)}
    ${leg([[22, 26, 8.6], [18.4, 30.8, 6.4], [14, 33.8, 3.6], [9, 35, 2.5], [4.8, 35.7, 2.2]], false)}
  </g>
  <g class="hol-fl">
    ${leg([[42, 27, 7], [44.6, 32.4, 4.4], [50.2, 35.6, 3], [55.4, 36.6, 2.3], [59.2, 36.4, 2.1]], true)}
    ${leg([[44.8, 26, 7.4], [46.4, 31.6, 4.6], [51, 34.4, 3.1], [49.2, 38.2, 2.4], [46.4, 40, 2.1]], false)}
  </g>
  <!-- tail -->
  <path fill="#fff7e6" stroke="#b98448" stroke-width=".6" d="M15.4,23.4 C13,20.8 10.4,20 8.2,20.6 C9.6,22.8 12,24.2 14.8,25 Z"/>
  <!-- body, haunch and belly -->
  <path fill="url(#holDeerBody)" stroke="#8a5523" stroke-width=".8" d="M14,26.5 C14,20 24,18 34,18.6 C42,19 47,18.6 50,21.5 C52.4,24.6 50.5,30.5 45,32.6 C38,35.2 24,34.8 18,32.8 C15,31.8 14,29.5 14,26.5 Z"/>
  <path fill="#a8662e" opacity=".28" d="M16,23.2 C20,19.6 28,18.6 36,19 C42,19.2 46.4,19.2 49.2,21.2 C44,20.6 38,21 30,21 C24,21 19.6,21.8 16,23.2 Z"/>
  <path fill="none" stroke="#a8662e" stroke-width=".7" opacity=".55" d="M19.6,22.6 C24,23.2 26.6,26.4 26.4,30.6"/>
  <path fill="#fff1d6" d="M19,30.6 C25,33.8 38,34.4 45.6,31.4 C43,30.2 39,30.6 33.4,31 C27,31.4 22.6,31.2 19,30.6 Z"/>
  <!-- neck with a fluffy chest -->
  <path fill="url(#holDeerBody)" stroke="#8a5523" stroke-width=".8" d="M43.4,23 C45.4,16.6 49,12.2 53,9.2 L58,13.6 C55.4,16.6 53.6,19.8 52.4,24 Z"/>
  <path fill="#fff1d6" d="M50.8,25.6 L52.6,23.2 L52.6,24.6 L54.2,21.4 L54.3,22.8 L55.6,19.4 L55.9,20.6 L57.2,16.8 C56.4,20 54.6,23.6 52.8,26.2 Z"/>
  <!-- collar with bells -->
  <path d="M44.2,20.6 C46.4,23.2 50,24.4 53.4,23.6" stroke="#c4222f" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M44.6,19.9 C46.8,22.4 50.2,23.5 53.4,22.8" stroke="#ff7a85" stroke-width=".6" fill="none" opacity=".7"/>
  <g fill="#ffd166" stroke="#b07a10" stroke-width=".4">
    <circle cx="46.6" cy="23.2" r="1.35"/><circle cx="49.8" cy="24.6" r="1.45"/><circle cx="52.8" cy="24.4" r="1.3"/>
  </g>
  <!-- harness -->
  <path d="M38.6,19.2 C40.6,23.6 41.2,28.6 40.2,33.4" stroke="#c4222f" stroke-width="2.3" fill="none" stroke-linecap="round"/>
  <path d="M38.2,19.6 C40,23.8 40.5,28.4 39.6,33" stroke="#ffd98a" stroke-width=".5" fill="none" opacity=".8"/>
  <rect x="39.3" y="25.7" width="3" height="2.6" rx=".6" fill="#ffd166" stroke="#b07a10" stroke-width=".4"/>
  <!-- far antler -->
  <g stroke-linecap="round" fill="none" opacity=".85">
    <path d="M58.6,4.6 C59.6,0.4 59,-3.6 56.8,-7.6 M59.2,0.2 C61.2,-0.6 62.6,-2.2 63.2,-4.2 M58.7,-3.4 C60,-5 60.6,-6.6 60.4,-8.2" stroke="#7a4a1e" stroke-width="2.4"/>
    <path d="M58.6,4.6 C59.6,0.4 59,-3.6 56.8,-7.6 M59.2,0.2 C61.2,-0.6 62.6,-2.2 63.2,-4.2 M58.7,-3.4 C60,-5 60.6,-6.6 60.4,-8.2" stroke="#e9c48c" stroke-width="1.3"/>
  </g>
  <!-- head -->
  <ellipse cx="57.4" cy="9.2" rx="5.6" ry="4.6" transform="rotate(-14 57.4 9.2)" fill="url(#holDeerBody)" stroke="#8a5523" stroke-width=".8"/>
  <path fill="#fbe3bd" stroke="#8a5523" stroke-width=".8" d="M57.6,6.2 C61.6,5.4 66.4,6.8 68.6,9 C69.8,10.4 69,12.6 66.8,12.9 C63.4,13.4 60.2,13.2 58,12.2 Z"/>
  <ellipse cx="57.4" cy="9.2" rx="5.1" ry="4.1" transform="rotate(-14 57.4 9.2)" fill="url(#holDeerBody)"/>
  <path d="M65.4,12 C66.4,12.4 67.4,12.2 68,11.6" stroke="#8a5523" stroke-width=".55" fill="none" stroke-linecap="round"/>
  <ellipse cx="60.6" cy="10.8" rx="1.3" ry=".8" fill="#ff9aa2" opacity=".55"/>
  <!-- ear -->
  <path fill="url(#holDeerBody)" stroke="#8a5523" stroke-width=".7" d="M54.8,6.8 C52.4,4.2 49.4,3.6 47.2,4.4 C49,6.6 51.6,8.2 54.4,8.8 Z"/>
  <path fill="#f4a9a0" d="M53.8,7 C52,5.4 50,5 48.6,5.2 C50,6.6 51.8,7.6 53.6,8 Z"/>
  <!-- eye -->
  <ellipse cx="59.5" cy="8" rx="1.3" ry="1.55" fill="#2a1608"/>
  <circle cx="59.9" cy="7.4" r=".5" fill="#fff"/>
  <path d="M58,6.2 C58.8,5.6 59.9,5.5 60.8,5.9" stroke="#5a3414" stroke-width=".5" fill="none" stroke-linecap="round"/>
  ${nose}
  <!-- near antler -->
  <g stroke-linecap="round" fill="none">
    <path d="M56,4.8 C55,0.6 52.6,-3.4 48.6,-6.8 M54.6,0.4 C56.6,-1 57.6,-2.8 57.8,-5 M52.7,-3.1 C53.5,-5.3 53.5,-7.1 52.9,-8.7 M50.4,-5.3 C48.6,-5.4 46.8,-4.8 45.4,-3.8" stroke="#7a4a1e" stroke-width="2.6"/>
    <path d="M56,4.8 C55,0.6 52.6,-3.4 48.6,-6.8 M54.6,0.4 C56.6,-1 57.6,-2.8 57.8,-5 M52.7,-3.1 C53.5,-5.3 53.5,-7.1 52.9,-8.7 M50.4,-5.3 C48.6,-5.4 46.8,-4.8 45.4,-3.8" stroke="#f7dfb0" stroke-width="1.4"/>
  </g>
</g></g>`;
    }

    function teamSVG() {
        const deer = [[118, 6, 0, .92], [186, 0, -.35, 1], [254, 5, -.7, .92], [322, -1, -1.05, 1]];
        const harness = deer.map(([x, y]) => [x + 40.8, y + 27]);
        let reins = 'M66,31';
        let prev = [66, 31];
        for (const [hx, hy] of harness) {
            reins += ` Q${((prev[0] + hx) / 2).toFixed(1)},${(Math.max(prev[1], hy) + 5).toFixed(1)} ${hx},${hy}`;
            prev = [hx, hy];
        }
        const sparks = [[-6, 30, 3.2], [-22, 38, 2.4], [-36, 27, 2.8], [-52, 40, 1.8], [-66, 32, 2.2], [-84, 41, 1.5], [-98, 34, 1.3]]
            .map(([x, y, r], i) => `<path class="hol-spark" style="--delay:-${(i * .27).toFixed(2)}s" fill="#ffe8a8" opacity="${(1 - i * .11).toFixed(2)}" d="M${x},${y - r * 2} L${x + r * .45},${y - r * .45} L${x + r * 2},${y} L${x + r * .45},${y + r * .45} L${x},${y + r * 2} L${x - r * .45},${y + r * .45} L${x - r * 2},${y} L${x - r * .45},${y - r * .45} Z"/>`).join('');
        return `
<svg viewBox="-104 -14 506 64" aria-hidden="true">
  <defs>
    <linearGradient id="holDeerBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e9b877"/><stop offset=".55" stop-color="#d4955a"/><stop offset="1" stop-color="#b07440"/>
    </linearGradient>
    <linearGradient id="holDeerLeg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dfa86e"/><stop offset="1" stop-color="#b9783f"/>
    </linearGradient>
    <linearGradient id="holDeerLegFar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#bb8048"/><stop offset="1" stop-color="#93592a"/>
    </linearGradient>
    <radialGradient id="holNoseGlow">
      <stop offset="0" stop-color="#ff6b6b" stop-opacity=".9"/><stop offset="1" stop-color="#ff3b4a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="holSleigh" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff5a6a"/><stop offset="1" stop-color="#b3132b"/>
    </linearGradient>
  </defs>
  ${sparks}
  <path d="${reins}" fill="none" stroke="#f6d58e" stroke-width=".9" opacity=".85"/>
  <g>
    <!-- gifts piled in the back of the sleigh -->
    <rect x="10" y="10" width="13" height="13" rx="1.5" fill="#2fbf71" transform="rotate(-8 16 16)"/>
    <path d="M16.5,9.4 L15.6,23.4 M9.6,16.8 L23.4,15" stroke="#ffd166" stroke-width="1.6" transform="rotate(-8 16 16)"/>
    <rect x="22" y="13" width="12" height="10" rx="1.5" fill="#4cc9f0"/>
    <path d="M28,13 V23 M22,18 H34" stroke="#fff" stroke-width="1.4"/>
    <rect x="31" y="6" width="10" height="17" rx="1.5" fill="#ffd166" transform="rotate(7 36 14)"/>
    <path d="M36,6 V23" stroke="#e8414f" stroke-width="1.5" transform="rotate(7 36 14)"/>
    <path d="M33.4,6.2 C34,3.6 35.6,3.6 36,6 C36.6,3.6 38.4,3.8 38.6,6.4" stroke="#e8414f" stroke-width="1.2" fill="none" transform="rotate(7 36 14)"/>
    <!-- sleigh body -->
    <path fill="url(#holSleigh)" d="M3,9 C0.5,20 5,33 15,34.4 L52,34.4 C58.6,34.4 61.6,29.6 63.6,23.4 C57,25.6 50,25 43.6,24 L22,24 C13.6,24 8.6,16.6 3,9 Z"/>
    <path fill="none" stroke="#ffd98a" stroke-width="1.6" stroke-linecap="round" d="M3,9 C8.6,16.6 13.6,24 22,24 L43.6,24 C50,25 57,25.6 63.6,23.4"/>
    <path fill="none" stroke="#ffd98a" stroke-width="1" opacity=".7" d="M10,29 C20,31 40,31 55,29"/>
    <circle cx="33" cy="29.4" r="1.6" fill="#ffd98a"/>
    <!-- runner -->
    <path fill="none" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" d="M14,34.4 L14,40 M48,34.4 L48,40 M1,40 L60,40 C68,40 70.5,33.5 65.5,31.6 C63,30.8 61.5,33 63.4,34"/>
  </g>
  ${deer.map(([x, y, dl, sh], i) => deerSVG(x, y, dl, sh, i === deer.length - 1)).join('')}
</svg>`;
    }

    // ===================================================== New Year / Lunar
    function makeCanvas() {
        const c = document.createElement('canvas');
        c.style.cssText = 'position:absolute;left:0;top:0';
        layer.appendChild(c);
        return c;
    }

    function lanterns() {
        const lantern = (glyph) => `
<svg viewBox="-24 0 48 96">
  <defs>
    <radialGradient id="holLanternFill" cx="40%" cy="45%" r="65%">
      <stop offset="0" stop-color="#ff7b54"/><stop offset=".55" stop-color="#e3242b"/><stop offset="1" stop-color="#9e0f17"/>
    </radialGradient>
  </defs>
  <line x1="0" y1="0" x2="0" y2="22" stroke="#d9a441" stroke-width="1.4"/>
  <rect x="-9" y="20" width="18" height="6" rx="2" fill="#f2b632"/>
  <ellipse cx="0" cy="44" rx="20" ry="18.5" fill="url(#holLanternFill)"/>
  <g fill="none" stroke="#8c0b12" stroke-width="1" opacity=".55">
    <ellipse cx="0" cy="44" rx="13" ry="18.3"/><ellipse cx="0" cy="44" rx="6" ry="18.4"/><line x1="0" y1="25.6" x2="0" y2="62.4"/>
  </g>
  <ellipse cx="-7" cy="36" rx="4" ry="7" fill="#fff" opacity=".14"/>
  <text x="0" y="50.5" text-anchor="middle" font-size="16" font-weight="700" fill="#ffd66b" font-family="'Songti SC','STSong','SimSun','Noto Serif CJK SC',serif">${glyph}</text>
  <rect x="-9" y="61" width="18" height="6" rx="2" fill="#f2b632"/>
  <g stroke="#f2b632" stroke-width="1.3" stroke-linecap="round">
    <line x1="-3" y1="67" x2="-4" y2="88"/><line x1="0" y1="67" x2="0" y2="92"/><line x1="3" y1="67" x2="4" y2="88"/>
  </g>
  <circle cx="0" cy="69" r="2.2" fill="#e3242b"/>
</svg>`;
        const spots = [
            { left: '3%', top: -6, inner: false, glyph: '福', dur: 4.2, delay: 0 },
            { left: '11%', top: 8, inner: true, glyph: '春', dur: 3.6, delay: -1.2 },
            { left: 'calc(89% - 40px)', top: 8, inner: true, glyph: '喜', dur: 3.9, delay: -2.1 },
            { left: 'calc(97% - 40px)', top: -6, inner: false, glyph: '福', dur: 4.5, delay: -.6 }
        ];
        for (const s of spots) {
            const div = document.createElement('div');
            div.className = 'hol-lantern' + (s.inner ? ' inner' : '');
            div.style.cssText = `left:${s.left};top:${s.top}px;--dur:${s.dur}s;--delay:${s.delay}s`;
            div.innerHTML = lantern(s.glyph);
            layer.appendChild(div);
        }
    }

    function sky(withLanterns) {
        const fx = makeCanvas();       // fireworks, with fading trails
        const dc = makeCanvas();       // the dragon, redrawn every frame
        const fctx = fx.getContext('2d'), dctx = dc.getContext('2d');
        if (withLanterns) lanterns();

        let W = 0, H = 0, VH = 0, dpr = 1, S = 1;
        function resize() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = header.clientWidth; H = header.clientHeight; VH = visibleHeight();
            S = Math.max(.62, Math.min(1.1, W / 1100));
            for (const c of [fx, dc]) {
                c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
                c.style.width = W + 'px'; c.style.height = H + 'px';
            }
            fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (reduceMotion) drawStatic(); }).observe(header);
        else window.addEventListener('resize', resize);

        // ---------------- fireworks
        const palette = season === 'lunar'
            ? ['#ffd166', '#ff4d4d', '#ffb703', '#ff7b54', '#fff1c1']
            : ['#ffd166', '#ff6b6b', '#f72585', '#4cc9f0', '#b8f2e6', '#ffffff', '#c77dff'];
        const rockets = [], sparks = [];
        let nextLaunch = 600;
        function launch() {
            let x;
            if (W > 720) x = Math.random() < .5 ? rand(.05, .3) * W : rand(.7, .95) * W;
            else x = rand(.08, .92) * W;
            const targetY = rand(.14, .46) * VH;
            rockets.push({ x, y: VH + 6, vx: rand(-.25, .25), vy: -Math.sqrt(2 * .06 * (VH + 6 - targetY)) * 1.02, color: palette[(Math.random() * palette.length) | 0] });
        }
        function explode(r) {
            const n = W > 720 ? 64 : 44, kind = Math.random();
            const c2 = palette[(Math.random() * palette.length) | 0];
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + rand(-.05, .05);
                const sp = (kind < .35 ? 2.4 : rand(.7, 2.6)) * (0.8 + S * .4);
                sparks.push({
                    x: r.x, y: r.y, px: r.x, py: r.y,
                    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                    life: 1, decay: rand(.010, .017),
                    color: i % 3 === 0 && kind > .6 ? c2 : r.color,
                    glitter: kind > .8
                });
            }
            if (sparks.length > 700) sparks.splice(0, sparks.length - 700);
        }
        function stepFireworks(dt) {
            const k = dt / 16.67;
            fctx.globalCompositeOperation = 'destination-out';
            fctx.fillStyle = `rgba(0,0,0,${Math.min(.5, .2 * k)})`;
            fctx.fillRect(0, 0, W, H);
            fctx.globalCompositeOperation = 'lighter';
            nextLaunch -= dt;
            if (nextLaunch <= 0) {
                launch();
                nextLaunch = season === 'lunar' ? rand(1300, 2600) : rand(650, 1500);
            }
            for (let i = rockets.length - 1; i >= 0; i--) {
                const r = rockets[i];
                const ox = r.x, oy = r.y;
                r.x += r.vx * k; r.y += r.vy * k; r.vy += .06 * k;
                fctx.strokeStyle = 'rgba(255,230,180,.9)';
                fctx.lineWidth = 1.6;
                fctx.beginPath(); fctx.moveTo(ox, oy); fctx.lineTo(r.x, r.y); fctx.stroke();
                if (r.vy >= -.4) { explode(r); rockets.splice(i, 1); }
            }
            for (let i = sparks.length - 1; i >= 0; i--) {
                const p = sparks[i];
                p.px = p.x; p.py = p.y;
                p.vx *= Math.pow(.975, k); p.vy = p.vy * Math.pow(.975, k) + .028 * k;
                p.x += p.vx * k; p.y += p.vy * k;
                p.life -= p.decay * k;
                if (p.life <= 0) { sparks.splice(i, 1); continue; }
                const a = p.glitter ? p.life * (Math.random() < .5 ? 1 : .25) : p.life;
                fctx.globalAlpha = Math.max(0, a);
                fctx.strokeStyle = p.color;
                fctx.lineWidth = 1.8 * (0.6 + p.life * .6);
                fctx.beginPath(); fctx.moveTo(p.px, p.py); fctx.lineTo(p.x, p.y); fctx.stroke();
            }
            fctx.globalAlpha = 1;
        }

        // ---------------- the dragon
        const N = 66;
        const pts = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
        const top = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
        const bot = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
        const nrm = Array.from({ length: N }, () => ({ x: 0, y: 0, tx: 0, ty: 0 }));
        const radius = new Float32Array(N);
        function seg() { return 6.6 * S; }
        function dragonLength() { return seg() * N; }

        function buildBody(headX, t) {
            const sg = seg(), lambda = 330 * S;
            const A = Math.min(22 * S, VH * .13);
            const baseY = VH * .5 + Math.sin(t * .35) * VH * .05;
            for (let i = 0; i < N; i++) {
                const x = headX - i * sg;
                pts[i].x = x;
                pts[i].y = baseY + A * Math.sin((x / lambda) * Math.PI * 2) + 3.5 * S * Math.sin(i * .32 - t * 3.2) * Math.min(1, i / 8);
                const u = i / (N - 1);
                radius[i] = S * (1.4 + 10.2 * Math.pow(1 - u, .62)) * (u < .05 ? .78 + u * 4.4 : 1);
            }
            for (let i = 0; i < N; i++) {
                const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
                let tx = a.x - b.x, ty = a.y - b.y;
                const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
                nrm[i].tx = tx; nrm[i].ty = ty;
                nrm[i].x = ty; nrm[i].y = -tx;               // points "up" from the back
                top[i].x = pts[i].x + nrm[i].x * radius[i]; top[i].y = pts[i].y + nrm[i].y * radius[i];
                bot[i].x = pts[i].x - nrm[i].x * radius[i]; bot[i].y = pts[i].y - nrm[i].y * radius[i];
            }
        }

        // a smooth tapered limb through points {x, y, w}; returns its two edges
        function limb(ctx, P) {
            const n = P.length, L = [], R = [];
            for (let i = 0; i < n; i++) {
                const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
                let tx = b.x - a.x, ty = b.y - a.y;
                const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
                const h = P[i].w / 2;
                L.push({ x: P[i].x - ty * h, y: P[i].y + tx * h });
                R.push({ x: P[i].x + ty * h, y: P[i].y - tx * h });
            }
            const through = Q => {
                for (let i = 0; i < Q.length - 1; i++) {
                    const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)];
                    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
                }
            };
            const e = P[n - 1], q = P[n - 2];
            let ex = e.x - q.x, ey = e.y - q.y;
            const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
            // round both ends, so the shoulder reads as a muscle on the body
            const s0 = P[0], s1 = P[1];
            let sx = s0.x - s1.x, sy = s0.y - s1.y;
            const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
            ctx.beginPath();
            ctx.moveTo(L[0].x, L[0].y);
            through(L);
            ctx.quadraticCurveTo(e.x + ex * e.w * .7, e.y + ey * e.w * .7, R[n - 1].x, R[n - 1].y);
            through(R.slice().reverse());
            ctx.quadraticCurveTo(s0.x + sx * s0.w * .75, s0.y + sy * s0.w * .75, L[0].x, L[0].y);
            ctx.closePath();
            return { L, R };
        }

        function leg(ctx, i, t, far) {
            const p = pts[i], n = nrm[i], r = radius[i];
            const fwd = { x: n.tx, y: n.ty }, down = { x: -n.x, y: -n.y };
            const sw = Math.sin(t * 4.2 + i * .7 + (far ? 1.6 : 0)) * .45;
            const at = (o, f, d) => ({ x: o.x + fwd.x * f * S + down.x * d * S, y: o.y + fwd.y * f * S + down.y * d * S });
            const shift = far ? 3 : 0;
            const hip = { x: p.x + down.x * r * .1 + fwd.x * shift * S, y: p.y + down.y * r * .1 + fwd.y * shift * S };
            // upper leg swings about the hip; the forearm reaches forward to the paw
            const ux = Math.cos(sw), uy = Math.sin(sw);
            const elbow = at(hip, -4 - uy * 12, ux * 12);
            const wrist = at(elbow, 8.4 + uy * 2, 3.6);
            const paw = at(wrist, 2.8, 1.1);
            const thigh = at({ x: (hip.x + elbow.x) / 2, y: (hip.y + elbow.y) / 2 }, -1.3, 0);
            const fore = { x: (elbow.x + wrist.x) / 2, y: (elbow.y + wrist.y) / 2 };
            // red fur tuft at the elbow, streaming back
            const tuftAng = Math.atan2(-fwd.y + down.y * .35, -fwd.x + down.x * .35);
            for (let k = -1; k <= 1; k++) {
                flame(ctx, elbow.x, elbow.y, tuftAng + k * .32, (12 - Math.abs(k) * 3) * S, 2.4 * S, t * 5 + k + i, far ? '#b8141c' : '#e8262e', 'rgba(255,140,60,0)');
            }
            const P = [
                { ...hip, w: 8.6 * S }, { ...thigh, w: 7.4 * S }, { ...elbow, w: 4.8 * S },
                { ...fore, w: 3.7 * S }, { ...wrist, w: 3.1 * S }, { ...paw, w: 4.4 * S }
            ];
            const g = ctx.createLinearGradient(hip.x, hip.y, paw.x, paw.y);
            g.addColorStop(0, far ? '#c98a22' : '#ffd75a'); g.addColorStop(1, far ? '#a96d12' : '#e9a628');
            const { L, R } = limb(ctx, P);
            ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = far ? 'rgba(110,62,6,.8)' : 'rgba(130,70,5,.85)'; ctx.lineWidth = .9 * S; ctx.lineJoin = 'round'; ctx.stroke();
            // pale scutes down the front of the leg
            const side = ((L[2].x - elbow.x) * fwd.x + (L[2].y - elbow.y) * fwd.y) > 0 ? L : R;
            ctx.strokeStyle = far ? 'rgba(240,210,150,.45)' : 'rgba(255,246,214,.75)'; ctx.lineWidth = 1.3 * S; ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 1; k <= 4; k++) {
                const x = P[k].x + (side[k].x - P[k].x) * .5, y = P[k].y + (side[k].y - P[k].y) * .5;
                k === 1 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.strokeStyle = far ? 'rgba(110,62,6,.4)' : 'rgba(150,88,8,.5)'; ctx.lineWidth = .7 * S;
            ctx.beginPath();
            for (const u of [.25, .5, .75]) {
                const x = elbow.x + (wrist.x - elbow.x) * u, y = elbow.y + (wrist.y - elbow.y) * u;
                ctx.moveTo(x - down.x * 1.6 * S, y - down.y * 1.6 * S); ctx.lineTo(x + down.x * 1.6 * S, y + down.y * 1.6 * S);
            }
            ctx.stroke();
            // four hooked talons spread from the paw
            let bx = paw.x - wrist.x, by = paw.y - wrist.y;
            const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
            for (const a of [-.95, -.35, .25, .85]) {
                const cs = Math.cos(a), sn = Math.sin(a);
                const dx = bx * cs - by * sn, dy = bx * sn + by * cs;
                const px = -dy, py = dx;
                const base = { x: paw.x + dx * 1.7 * S, y: paw.y + dy * 1.7 * S };
                const tip = { x: paw.x + dx * 5.4 * S + down.x * 2.2 * S, y: paw.y + dy * 5.4 * S + down.y * 2.2 * S };
                const mid = { x: paw.x + dx * 4.6 * S - down.x * .4 * S, y: paw.y + dy * 4.6 * S - down.y * .4 * S };
                const tw = .95 * S;
                ctx.beginPath();
                ctx.moveTo(base.x + px * tw, base.y + py * tw);
                ctx.quadraticCurveTo(mid.x + px * tw * .6, mid.y + py * tw * .6, tip.x, tip.y);
                ctx.quadraticCurveTo(mid.x - px * tw * .6, mid.y - py * tw * .6, base.x - px * tw, base.y - py * tw);
                ctx.closePath();
                ctx.fillStyle = far ? '#e9d7ae' : '#fff4d6'; ctx.fill();
                ctx.strokeStyle = '#6b3d06'; ctx.lineWidth = .6 * S; ctx.stroke();
            }
            // knuckle pads over the talon roots
            ctx.fillStyle = far ? '#c98a22' : '#f6c444';
            ctx.beginPath(); ctx.arc(paw.x, paw.y, 2.1 * S, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = far ? 'rgba(110,62,6,.8)' : 'rgba(130,70,5,.85)'; ctx.lineWidth = .7 * S; ctx.stroke();
        }

        function flame(ctx, x, y, ang, len, wid, t, c1, c2) {
            ctx.save();
            ctx.translate(x, y); ctx.rotate(ang);
            const g = ctx.createLinearGradient(0, 0, len, 0);
            g.addColorStop(0, c1); g.addColorStop(1, c2);
            ctx.fillStyle = g;
            const w = Math.sin(t) * wid * .5;
            ctx.beginPath();
            ctx.moveTo(0, -wid);
            ctx.bezierCurveTo(len * .4, -wid * 1.1 + w, len * .7, -wid * .2 + w, len, w * 1.4);
            ctx.bezierCurveTo(len * .7, wid * .3 + w, len * .4, wid * .9 + w, 0, wid);
            ctx.closePath(); ctx.fill();
            ctx.restore();
        }

        // a small auspicious cloud (xiangyun) for the dragon to ride on
        function cloud(ctx, x, y, sc, flip) {
            ctx.save();
            ctx.translate(x, y); ctx.scale(flip ? -sc : sc, sc);
            ctx.beginPath();
            ctx.moveTo(-20, 4);
            ctx.bezierCurveTo(-22, -2, -14, -6, -10, -2);
            ctx.bezierCurveTo(-9, -10, 3, -11, 4, -3);
            ctx.bezierCurveTo(8, -8, 16, -6, 15, 0);
            ctx.bezierCurveTo(20, 0, 22, 6, 16, 6);
            ctx.lineTo(-18, 6);
            ctx.bezierCurveTo(-21, 6, -21, 4.6, -20, 4);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, -10, 0, 6);
            g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,232,190,.85)');
            ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = '#e8b03a'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.stroke();
            ctx.beginPath();
            ctx.arc(-2, -2.6, 3.2, Math.PI * .1, Math.PI * 1.75);
            ctx.moveTo(-1.2, -2.6); ctx.arc(-2, -2.6, 1.2, 0, Math.PI * 1.5);
            ctx.moveTo(8.4, 1.2); ctx.arc(10.6, 1.2, 2.2, Math.PI, Math.PI * 1.9);
            ctx.stroke();
            ctx.restore();
        }

        function drawDragon(ctx, headX, t) {
            buildBody(headX, t);
            const sg = seg();

            // pearl ahead of the dragon
            const h0 = pts[0], hn = nrm[0];
            const pearlX = h0.x + hn.tx * 58 * S, pearlY = Math.max(12 * S, h0.y + hn.ty * 58 * S - 8 * S + Math.sin(t * 2.2) * 4 * S);
            let g = ctx.createRadialGradient(pearlX, pearlY, 0, pearlX, pearlY, 22 * S);
            g.addColorStop(0, 'rgba(255,250,230,.95)'); g.addColorStop(.25, 'rgba(255,222,140,.75)');
            g.addColorStop(.6, 'rgba(255,150,60,.22)'); g.addColorStop(1, 'rgba(255,120,40,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pearlX, pearlY, 22 * S, 0, Math.PI * 2); ctx.fill();
            for (let k = 0; k < 6; k++) {
                const a = t * 1.6 + k * Math.PI / 3;
                flame(ctx, pearlX + Math.cos(a) * 6 * S, pearlY + Math.sin(a) * 6 * S, a, 9 * S, 2.2 * S, t * 5 + k, 'rgba(255,170,60,.7)', 'rgba(255,90,40,0)');
            }
            g = ctx.createRadialGradient(pearlX - 2 * S, pearlY - 2 * S, 0, pearlX, pearlY, 6.5 * S);
            g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#fff1c4'); g.addColorStop(1, '#f6c35b');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pearlX, pearlY, 6.5 * S, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1 * S;
            ctx.beginPath(); ctx.arc(pearlX, pearlY, 4.2 * S, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();

            // far legs, then the spines along the back
            leg(ctx, 10, t, true); leg(ctx, 36, t, true);
            for (let i = 3; i < N - 5; i += 3) {
                const a = top[i], b = top[i + 2], c = top[i + 3] || b;
                const h = (radius[i + 1] * .95 + 2.4 * S) * ((i / 3) % 2 ? .74 : 1.06);
                const n = nrm[i + 2];
                const sp = ctx.createLinearGradient(a.x, a.y, b.x + n.x * h, b.y + n.y * h);
                sp.addColorStop(0, '#b3101b'); sp.addColorStop(.6, '#ef3a2e'); sp.addColorStop(1, '#ff8a4c');
                ctx.fillStyle = sp;
                ctx.beginPath();
                ctx.moveTo(a.x - n.x * 1.2, a.y - n.y * 1.2);
                ctx.quadraticCurveTo(b.x + n.x * h * .4, b.y + n.y * h * .4, c.x + n.x * h - n.tx * 2 * S, c.y + n.y * h - n.ty * 2 * S);
                ctx.lineTo(c.x - n.x * 1.2, c.y - n.y * 1.2);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = 'rgba(120,8,14,.55)'; ctx.lineWidth = .8 * S; ctx.stroke();
            }

            // tail fin: a fan of red and orange fronds
            const tl = pts[N - 1], tn = nrm[N - 1];
            const tailAng = Math.atan2(-tn.ty, -tn.tx);
            for (let k = -3; k <= 3; k++) {
                flame(ctx, tl.x, tl.y, tailAng + k * .26, (24 - Math.abs(k) * 3.4) * S, 3.4 * S, t * 5 + k * .8,
                    k % 2 ? '#ff7a3d' : '#e8262e', 'rgba(255,200,90,0)');
            }
            for (let k = -1; k <= 1; k++) {
                flame(ctx, tl.x, tl.y, tailAng + k * .3, (13 - Math.abs(k) * 2) * S, 2 * S, t * 6 + k, '#ffd25a', 'rgba(255,230,140,0)');
            }

            // body
            const bodyGrad = ctx.createLinearGradient(0, pts[0].y - 30 * S, 0, pts[0].y + 30 * S);
            bodyGrad.addColorStop(0, '#d9951c'); bodyGrad.addColorStop(.45, '#ffd34d'); bodyGrad.addColorStop(1, '#e8a826');
            ctx.save();
            ctx.shadowColor = 'rgba(255,190,70,.55)'; ctx.shadowBlur = 14 * S;
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.moveTo(top[0].x, top[0].y);
            for (let i = 1; i < N; i++) ctx.lineTo(top[i].x, top[i].y);
            ctx.lineTo(pts[N - 1].x - nrm[N - 1].tx * 2 * S, pts[N - 1].y - nrm[N - 1].ty * 2 * S);
            for (let i = N - 1; i >= 0; i--) ctx.lineTo(bot[i].x, bot[i].y);
            ctx.closePath(); ctx.fill();
            ctx.restore();
            ctx.strokeStyle = 'rgba(130,70,5,.75)'; ctx.lineWidth = 1.2 * S;
            ctx.stroke();

            // scales: staggered rows of scallops, each with a soft highlight
            ctx.lineWidth = .9 * S;
            const shade = new Path2D(), shine = new Path2D();
            for (let row = 0; row < 3; row++) {
                const off = [.78, .5, .2][row];
                for (let i = 3 + (row % 2); i < N - 5; i += 2) {
                    const q = pts[i], n = nrm[i], r = radius[i];
                    if (r < 2.6 * S) continue;
                    const cx = q.x + n.x * r * off, cy = q.y + n.y * r * off;
                    const ang = Math.atan2(n.ty, n.tx);
                    const rr = Math.max(1.3, r * .3);
                    shade.moveTo(cx + Math.cos(ang + Math.PI / 2) * rr, cy + Math.sin(ang + Math.PI / 2) * rr);
                    shade.arc(cx, cy, rr, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
                    const hr = rr * .55;
                    shine.moveTo(cx + Math.cos(ang + Math.PI * .8) * hr, cy + Math.sin(ang + Math.PI * .8) * hr);
                    shine.arc(cx, cy, hr, ang + Math.PI * .8, ang + Math.PI * 1.2, false);
                }
            }
            ctx.strokeStyle = 'rgba(160,92,8,.55)'; ctx.stroke(shade);
            ctx.strokeStyle = 'rgba(255,250,215,.6)'; ctx.stroke(shine);

            // glossy highlight running along the back
            ctx.strokeStyle = 'rgba(255,250,225,.32)'; ctx.lineCap = 'round';
            for (let i = 2; i < N - 8; i++) {
                const a = pts[i], b = pts[i + 1], r = radius[i];
                ctx.lineWidth = r * .22;
                ctx.beginPath();
                ctx.moveTo(a.x + nrm[i].x * r * .62, a.y + nrm[i].y * r * .62);
                ctx.lineTo(b.x + nrm[i + 1].x * radius[i + 1] * .62, b.y + nrm[i + 1].y * radius[i + 1] * .62);
                ctx.stroke();
            }

            // pale belly with plates
            const belly = ctx.createLinearGradient(0, pts[0].y, 0, pts[0].y + 30 * S);
            belly.addColorStop(0, '#fff6d6'); belly.addColorStop(1, '#ffe39a');
            ctx.fillStyle = belly;
            ctx.beginPath();
            for (let i = 0; i < N - 2; i++) {
                const q = pts[i], n = nrm[i], r = radius[i];
                const x = q.x - n.x * r * .22, y = q.y - n.y * r * .22;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            for (let i = N - 3; i >= 0; i--) ctx.lineTo(bot[i].x + nrm[i].x * .8, bot[i].y + nrm[i].y * .8);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(205,140,40,.6)'; ctx.lineWidth = .9 * S;
            ctx.beginPath();
            for (let i = 3; i < N - 4; i += 2) {
                const q = pts[i], n = nrm[i], r = radius[i];
                const mx = q.x - n.x * r * .62 + n.tx * 1.2 * S, my = q.y - n.y * r * .62 + n.ty * 1.2 * S;
                ctx.moveTo(q.x - n.x * r * .24, q.y - n.y * r * .24);
                ctx.quadraticCurveTo(mx, my, bot[i].x + n.x * .8, bot[i].y + n.y * .8);
            }
            ctx.stroke();

            // near legs, and the clouds it rides on
            leg(ctx, 12, t, false); leg(ctx, 38, t, false);
            for (const [i, sc, flip, ph] of [[22, .95, false, 0], [50, .75, true, 1.7]]) {
                const q = bot[i];
                cloud(ctx, q.x, q.y + 5 * S + Math.sin(t * 1.4 + ph) * 2 * S, sc * S, flip);
            }

            // head
            const ang = Math.atan2(hn.ty, hn.tx);
            ctx.save();
            ctx.translate(h0.x, h0.y);
            ctx.rotate(ang);
            const s = S * 1.45;
            ctx.scale(s, s);
            // mane flowing back, three layers
            for (let k = 0; k < 8; k++) {
                const yy = -13 + k * 2.6;
                flame(ctx, 4 - k * .8, yy, Math.PI + .42 + (k - 3.5) * .12, 38 - Math.abs(k - 3.5) * 3.6, 4.6, t * 5 + k * .9, '#d91d27', 'rgba(255,150,60,.05)');
            }
            for (let k = 0; k < 6; k++) {
                const yy = -11.5 + k * 2.8;
                flame(ctx, 2 - k * .8, yy, Math.PI + .34 + (k - 2.5) * .14, 26 - Math.abs(k - 2.5) * 3, 3.2, t * 5.6 + k * 1.1, '#ff7a2e', 'rgba(255,210,110,0)');
            }
            for (let k = 0; k < 4; k++) {
                flame(ctx, 1 - k, -9 + k * 3, Math.PI + .3 + (k - 1.5) * .15, 15 - Math.abs(k - 1.5) * 2, 2, t * 6.2 + k, '#ffc53d', 'rgba(255,235,150,0)');
            }
            // horns, ringed
            const horns = [[3, -10, -5, -18, -17, -25], [8, -12, 2, -22, -8, -30]];
            ctx.lineCap = 'round';
            for (const [x0, y0, cx, cy, x1, y1] of horns) {
                ctx.strokeStyle = '#7a4c0e'; ctx.lineWidth = 4.4;
                ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
                const hg2 = ctx.createLinearGradient(x0, y0, x1, y1);
                hg2.addColorStop(0, '#f3c763'); hg2.addColorStop(1, '#fff3cc');
                ctx.strokeStyle = hg2; ctx.lineWidth = 2.8;
                ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
                ctx.strokeStyle = 'rgba(122,76,14,.7)'; ctx.lineWidth = .7;
                ctx.beginPath();
                for (const u of [.22, .42, .62]) {
                    const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1, py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
                    let tx = 2 * (1 - u) * (cx - x0) + 2 * u * (x1 - cx), ty = 2 * (1 - u) * (cy - y0) + 2 * u * (y1 - cy);
                    const l = Math.hypot(tx, ty); tx /= l; ty /= l;
                    ctx.moveTo(px - ty * 1.4, py + tx * 1.4); ctx.lineTo(px + ty * 1.4, py - tx * 1.4);
                }
                ctx.stroke();
                // a forward tine, like an antler
                const u = .5, px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1, py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
                for (const [w, c] of [[3.4, '#7a4c0e'], [2, '#fbe3a2']]) {
                    ctx.strokeStyle = c; ctx.lineWidth = w;
                    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 2, py - 4, px + 1, py - 7.5); ctx.stroke();
                }
            }
            // whiskers, tapering
            for (const [sx, sy, dir] of [[31, -4.2, -1], [27, 7, 1]]) {
                for (const [w, c] of [[1.6, 'rgba(200,120,20,.6)'], [1, 'rgba(255,240,180,.95)']]) {
                    ctx.strokeStyle = c; ctx.lineWidth = w;
                    ctx.beginPath(); ctx.moveTo(sx, sy);
                    for (let k = 1; k <= 14; k++) {
                        const x = sx + 3 - k * 4.2;
                        const y = sy + dir * k * (dir < 0 ? 1.9 : 1.1) + Math.sin(t * 3 + k * .55) * 2.6 * (k / 14);
                        ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                }
            }
            // cheek frill
            for (let k = 0; k < 4; k++) {
                flame(ctx, 1.5, 1 + k * 1.6, Math.PI * .78 + k * .16, 13 - k * 1.6, 2.4, t * 4.4 + k, '#e8262e', 'rgba(255,150,60,0)');
            }
            // beard
            for (let k = 0; k < 3; k++) {
                flame(ctx, 12 - k * 5, 7.5, Math.PI * .82 + k * .1, 14 - k * 2, 2.4, t * 4 + k, '#ff7a3d', 'rgba(255,190,80,0)');
            }
            const hg = ctx.createLinearGradient(0, -13, 0, 9);
            hg.addColorStop(0, '#e6a224'); hg.addColorStop(.5, '#ffd75a'); hg.addColorStop(1, '#f2bb3a');
            // mouth, open a little and breathing
            const jaw = .1 + Math.sin(t * 1.3) * .06;
            ctx.fillStyle = '#7d0a12';
            ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(30.5, -2); ctx.lineTo(28.4, 7.4); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
            ctx.save();
            ctx.translate(1, 3.5); ctx.rotate(jaw); ctx.translate(-1, -3.5);
            ctx.strokeStyle = '#ff6f7d'; ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(12, 3.4); ctx.quadraticCurveTo(22, 2.2, 26.6, 1); ctx.quadraticCurveTo(28.4, .4, 27.6, -1); ctx.stroke();
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.moveTo(0, 4);
            ctx.bezierCurveTo(6, 3, 14, 2.4, 20, 2.6);
            ctx.bezierCurveTo(24, 2.7, 27.2, 3.2, 27.6, 4.6);
            ctx.bezierCurveTo(27.8, 6.4, 25, 7.4, 21, 7.6);
            ctx.bezierCurveTo(14, 8.8, 5, 9.8, -3, 8.4);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(130,70,5,.75)'; ctx.lineWidth = .9; ctx.stroke();
            ctx.fillStyle = '#fffbea';
            ctx.beginPath();
            for (const x of [20.5, 23.5]) { ctx.moveTo(x - 1, 2.8); ctx.lineTo(x, .9); ctx.lineTo(x + 1, 2.9); }
            ctx.fill();
            ctx.restore();
            // upper head: a domed brow, a dip, then a raised snout to a round nose
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.moveTo(-8, -7);
            ctx.bezierCurveTo(-5, -13.5, 3, -16, 10, -14.4);
            ctx.bezierCurveTo(14.4, -13.4, 16.4, -11.2, 19.4, -10.6);
            ctx.bezierCurveTo(23, -10.8, 27, -11.6, 30.2, -10);
            ctx.bezierCurveTo(34.4, -8, 35, -3.6, 31.4, -2);
            ctx.bezierCurveTo(27, -1.2, 22, -.6, 17, .2);
            ctx.bezierCurveTo(10, 1.4, 3, 3.4, -1, 5.4);
            ctx.lineTo(-8, 6);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(130,70,5,.75)'; ctx.lineWidth = .9; ctx.stroke();
            // a curl on the cheek
            ctx.strokeStyle = 'rgba(160,92,8,.6)'; ctx.lineWidth = .8; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(2.6, -2.4, 3.4, Math.PI * .2, Math.PI * 1.6); ctx.stroke();
            ctx.beginPath(); ctx.arc(3.4, -2.6, 1.6, Math.PI * 1.1, Math.PI * 2.4); ctx.stroke();
            // ridges along the snout
            ctx.strokeStyle = 'rgba(160,92,8,.45)'; ctx.lineWidth = .7;
            ctx.beginPath();
            for (const x of [21, 23.6, 26.2]) { ctx.moveTo(x, -10.6); ctx.quadraticCurveTo(x + .8, -9.4, x + .4, -8.2); }
            ctx.stroke();
            // teeth and fang
            ctx.fillStyle = '#fffbea';
            ctx.beginPath();
            for (const x of [19, 22, 25]) { const y = x < 20 ? -.2 : x < 23 ? -.7 : -1.2; ctx.moveTo(x - 1, y); ctx.lineTo(x, y + 2); ctx.lineTo(x + 1, y - .2); }
            ctx.moveTo(27.6, -1.7); ctx.lineTo(28.6, 1.6); ctx.lineTo(29.6, -2); ctx.fill();
            // glossy forehead, snout and nostril
            ctx.fillStyle = 'rgba(255,252,230,.35)';
            ctx.beginPath(); ctx.ellipse(8, -9.6, 7, 1.6, -.05, 0, Math.PI * 2); ctx.fill();
            const ng = ctx.createRadialGradient(29.4, -7.6, .3, 30, -6.4, 4.4);
            ng.addColorStop(0, '#fff0b0'); ng.addColorStop(.5, '#ffcf4a'); ng.addColorStop(1, '#e39a1e');
            ctx.fillStyle = ng;
            ctx.beginPath(); ctx.ellipse(30, -6.6, 4.2, 3.7, -.2, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(130,70,5,.75)'; ctx.lineWidth = .8; ctx.stroke();
            ctx.strokeStyle = '#7a3c06'; ctx.lineWidth = .9;
            ctx.beginPath(); ctx.arc(31.2, -5.6, 1.5, Math.PI * .8, Math.PI * 2.5); ctx.stroke();
            ctx.fillStyle = '#5a2a04';
            ctx.beginPath(); ctx.ellipse(31.4, -5.4, .7, .5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(160,92,8,.45)';
            for (const [x, y] of [[4, -1], [6.6, .4], [2.6, 1.6]]) { ctx.beginPath(); ctx.arc(x, y, .7, 0, Math.PI * 2); ctx.fill(); }
            // eye: amber iris, slit pupil, a catch light
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.ellipse(11, -6, 4.3, 3.2, -.12, 0, Math.PI * 2); ctx.fill();
            const iris = ctx.createRadialGradient(11.6, -6.4, .2, 11.6, -6, 2.5);
            iris.addColorStop(0, '#ffe066'); iris.addColorStop(.6, '#ffa41b'); iris.addColorStop(1, '#c2410c');
            ctx.fillStyle = iris;
            ctx.beginPath(); ctx.arc(11.8, -6, 2.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1b1208';
            ctx.beginPath(); ctx.ellipse(11.9, -6, .75, 1.8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(12.7, -7.1, .75, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#6b3606'; ctx.lineWidth = .8;
            ctx.beginPath(); ctx.ellipse(11, -6, 4.3, 3.2, -.12, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
            // flame-shaped red brow sweeping back
            const bg = ctx.createLinearGradient(17, -9, 0, -16);
            bg.addColorStop(0, '#c8141f'); bg.addColorStop(1, '#ff7a3d');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.moveTo(17.6, -9.6);
            ctx.bezierCurveTo(13, -14.6, 6, -14.4, -1, -18.6);
            ctx.bezierCurveTo(4, -13.4, 9.4, -10.6, 17.6, -8.4);
            ctx.closePath(); ctx.fill();
            ctx.restore();
            return sg;
        }

        // ---------------- animation loop
        let running = !document.hidden, last = 0, rafId = 0;
        let passStart = -1, dir = 1, clock = 0;
        const PAUSE = 4.5;

        function frame(ts) {
            rafId = 0;
            if (!running) return;
            const dt = last ? Math.min(50, ts - last) : 16.67;
            last = ts;
            clock += dt / 1000;
            stepFireworks(dt);

            dctx.clearRect(0, 0, W, H);
            const len = dragonLength() + 90 * S;
            const speed = Math.max(80, W / 12);
            const travel = W + len + 80 * S;
            if (passStart < 0) passStart = clock;
            const elapsed = clock - passStart;
            const dur = travel / speed;
            if (elapsed < dur) {
                const headX = -40 * S + elapsed * speed + 30 * S;
                dctx.save();
                if (dir < 0) { dctx.translate(W, 0); dctx.scale(-1, 1); }
                drawDragon(dctx, headX, clock);
                dctx.restore();
                softenBehindTitle(dctx);
            } else if (elapsed > dur + PAUSE) {
                passStart = clock; dir = -dir;
            }
            rafId = requestAnimationFrame(frame);
        }
        function drawStatic() {
            fctx.clearRect(0, 0, W, H);
            dctx.clearRect(0, 0, W, H);
            const len = dragonLength();
            const headX = Math.max(len * .8, W - 110 * S);
            drawDragon(dctx, headX, 1.3);
            softenBehindTitle(dctx);
        }

        // Let the title read clearly: the dragon turns half see-through as
        // it passes behind the words.
        let titleBox = null, titleBoxAt = -1e9;
        function softenBehindTitle(ctx) {
            const nowMs = performance.now();
            if (nowMs - titleBoxAt > 1000) { titleBox = measureTitle(); titleBoxAt = nowMs; }
            if (!titleBox) return;
            const { cx, cy, rx, ry } = titleBox;
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.translate(cx, cy); ctx.scale(rx / ry, 1);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
            const k = W < 600 ? .7 : 1;
            g.addColorStop(0, `rgba(0,0,0,${.5 * k})`); g.addColorStop(.7, `rgba(0,0,0,${.42 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, ry, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        function measureTitle() {
            const hr = header.getBoundingClientRect();
            let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
            for (const el of header.querySelectorAll('h1, .subtitle')) {
                const q = el.getBoundingClientRect();
                if (!q.width) continue;
                // the text itself, not the full-width block
                const range = document.createRange(); range.selectNodeContents(el);
                const tr = range.getBoundingClientRect();
                l = Math.min(l, tr.left - hr.left); r = Math.max(r, tr.right - hr.left);
                t = Math.min(t, tr.top - hr.top); b = Math.max(b, tr.bottom - hr.top);
            }
            if (!isFinite(l)) return null;
            return { cx: (l + r) / 2, cy: (t + b) / 2, rx: (r - l) / 2 + 30, ry: (b - t) / 2 + 18 };
        }

        if (reduceMotion) { drawStatic(); return; }
        listeners.push(run => {
            running = run;
            if (run && !rafId) { last = 0; rafId = requestAnimationFrame(frame); }
        });
        rafId = requestAnimationFrame(frame);
    }

    if (season === 'christmas') christmas();
    else sky(season === 'lunar');
    updateRunning();
})();
