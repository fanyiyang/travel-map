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
@keyframes hol-front { from { transform: rotate(-16deg); } to { transform: rotate(14deg); } }
@keyframes hol-back { from { transform: rotate(14deg); } to { transform: rotate(-14deg); } }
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

    function deerSVG(x, y, delay, shade) {
        // a leaping reindeer facing right, about 70 x 50
        return `
<g transform="translate(${x} ${y})"><g class="hol-deer" style="--delay:${delay}s" opacity="${shade}">
  <g class="hol-bl" stroke="url(#holDeerFill)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M21,29 L13,34 L4.5,34.5"/><path d="M23,30.5 L16,36.5 L8,38"/>
  </g>
  <g class="hol-fl" stroke="url(#holDeerFill)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M45,29.5 L52,35.5 L60,36"/><path d="M43,31 L49,37.5 L55.5,40"/>
  </g>
  <path fill="url(#holDeerFill)" d="M14,26.5 C14,20 24,18 34,18.6 C42,19 47,18.6 50,21.5 C52.4,24.6 50.5,30.5 45,32.6 C38,35.2 24,34.8 18,32.8 C15,31.8 14,29.5 14,26.5 Z"/>
  <path fill="url(#holDeerFill)" d="M43.5,22.5 C45.5,16 49.5,11 53.6,7.8 C55.8,6.2 58.8,6.2 61,7.4 L67.4,10.6 C69,11.5 68.4,13.4 66.8,13.4 L61.2,13 C58,14.2 55,17.4 52.2,23.6 Z"/>
  <path fill="url(#holDeerFill)" d="M55.4,7.6 L51,4.2 L56.8,5.9 Z"/>
  <path fill="#fff4dc" d="M15.4,23.6 C12.4,21.8 10.4,21.6 9,20 C12.4,19.8 14.6,21 16.6,22.6 Z"/>
  <g stroke="#fbe3b6" stroke-width="1.5" stroke-linecap="round" fill="none">
    <path d="M56.2,7 C55.4,2 52.4,-2.2 48,-6.2"/><path d="M53.6,1 L57.4,-3.2"/><path d="M51.2,-2.6 L53,-7.6"/><path d="M49.6,-4.6 L45.6,-6.4"/>
    <path d="M58,7 C58.6,2 57.6,-3 55.4,-7.2"/><path d="M57.8,1.4 L61.6,-1.8"/><path d="M57,-3 L59.6,-6.4"/>
  </g>
  <circle cx="60.4" cy="9.4" r="1" fill="#3a2410"/>
  <path d="M40,21.5 C42.6,25 43.4,29 42.4,32.6" stroke="#c8333f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <circle cx="42.8" cy="27.2" r="1.5" fill="#ffd166"/>
</g></g>`;
    }

    function teamSVG() {
        const deer = [[118, 6, 0, .92], [186, 0, -.35, 1], [254, 5, -.7, .92], [322, -1, -1.05, 1]];
        const harness = deer.map(([x, y]) => [x + 42.4, y + 27.2]);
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
    <linearGradient id="holDeerFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff3d6"/><stop offset=".55" stop-color="#f2cd8a"/><stop offset="1" stop-color="#d99a4e"/>
    </linearGradient>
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
  ${deer.map(([x, y, dl, sh]) => deerSVG(x, y, dl, sh)).join('')}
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

        function leg(ctx, i, t, far) {
            const p = pts[i], n = nrm[i], r = radius[i];
            const fwd = { x: n.tx, y: n.ty }, down = { x: -n.x, y: -n.y };
            const sw = Math.sin(t * 4.2 + i * .7 + (far ? 1.6 : 0)) * .55;
            const hip = { x: p.x + down.x * r * .3 + fwd.x * (far ? 3 : 0) * S, y: p.y + down.y * r * .3 + fwd.y * (far ? 3 : 0) * S };
            const dirX = down.x * Math.cos(sw) - fwd.x * Math.sin(sw), dirY = down.y * Math.cos(sw) - fwd.y * Math.sin(sw);
            const knee = { x: hip.x + dirX * 11 * S - fwd.x * 3.5 * S, y: hip.y + dirY * 11 * S - fwd.y * 3.5 * S };
            const foot = { x: knee.x + fwd.x * 8.5 * S + down.x * 3 * S, y: knee.y + fwd.y * 8.5 * S + down.y * 3 * S };
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.strokeStyle = far ? '#9c6410' : '#b9791a';
            ctx.lineWidth = 6.4 * S;
            ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(knee.x, knee.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
            ctx.strokeStyle = far ? '#d79a2b' : '#ffd25a';
            ctx.lineWidth = 4.4 * S;
            ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(knee.x, knee.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
            ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 1.6 * S;
            for (const s of [-.55, 0, .55]) {
                const cx = Math.cos(s), sx = Math.sin(s);
                const dx = fwd.x * cx - down.x * sx, dy = fwd.y * cx - down.y * sx;
                ctx.beginPath(); ctx.moveTo(foot.x, foot.y);
                ctx.quadraticCurveTo(foot.x + dx * 3.4 * S, foot.y + dy * 3.4 * S, foot.x + dx * 3.6 * S + down.x * 2 * S, foot.y + dy * 3.6 * S + down.y * 2 * S);
                ctx.stroke();
            }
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

        function drawDragon(ctx, headX, t) {
            buildBody(headX, t);
            const sg = seg();

            // pearl ahead of the dragon
            const h0 = pts[0], hn = nrm[0];
            const pearlX = h0.x + hn.tx * 54 * S, pearlY = h0.y + hn.ty * 54 * S - 10 * S + Math.sin(t * 2.2) * 4 * S;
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

            // far legs, then the spines along the back
            leg(ctx, 10, t, true); leg(ctx, 36, t, true);
            for (let i = 3; i < N - 5; i += 3) {
                const a = top[i], b = top[i + 2], c = top[i + 3] || b;
                const h = radius[i + 1] * .95 + 2.4 * S;
                const n = nrm[i + 2];
                const sp = ctx.createLinearGradient(a.x, a.y, b.x + n.x * h, b.y + n.y * h);
                sp.addColorStop(0, '#c8141f'); sp.addColorStop(1, '#ff6a3d');
                ctx.fillStyle = sp;
                ctx.beginPath();
                ctx.moveTo(a.x - n.x * 1.2, a.y - n.y * 1.2);
                ctx.quadraticCurveTo(b.x + n.x * h * .4, b.y + n.y * h * .4, c.x + n.x * h - n.tx * 2 * S, c.y + n.y * h - n.ty * 2 * S);
                ctx.lineTo(c.x - n.x * 1.2, c.y - n.y * 1.2);
                ctx.closePath(); ctx.fill();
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
            ctx.strokeStyle = 'rgba(150,85,8,.55)'; ctx.lineWidth = 1 * S;
            ctx.stroke();

            // pale belly with plates
            ctx.fillStyle = '#fff0bf';
            ctx.beginPath();
            for (let i = 0; i < N - 2; i++) {
                const q = pts[i], n = nrm[i], r = radius[i];
                const x = q.x - n.x * r * .22, y = q.y - n.y * r * .22;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            for (let i = N - 3; i >= 0; i--) ctx.lineTo(bot[i].x + nrm[i].x * .8, bot[i].y + nrm[i].y * .8);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(205,140,40,.55)'; ctx.lineWidth = .9 * S;
            ctx.beginPath();
            for (let i = 3; i < N - 4; i += 2) {
                const q = pts[i], n = nrm[i], r = radius[i];
                ctx.moveTo(q.x - n.x * r * .24, q.y - n.y * r * .24);
                ctx.lineTo(bot[i].x + n.x * .8, bot[i].y + n.y * .8);
            }
            ctx.stroke();

            // scales
            ctx.strokeStyle = 'rgba(160,95,10,.5)'; ctx.lineWidth = .9 * S;
            ctx.beginPath();
            for (let row = 0; row < 2; row++) {
                for (let i = 4 + row; i < N - 6; i += 2) {
                    const q = pts[i], n = nrm[i], r = radius[i];
                    const off = row ? .62 : .25;
                    const cx = q.x + n.x * r * off, cy = q.y + n.y * r * off;
                    const ang = Math.atan2(n.ty, n.tx);
                    const rr = Math.max(1.2, r * .34);
                    ctx.moveTo(cx + Math.cos(ang + Math.PI / 2) * rr, cy + Math.sin(ang + Math.PI / 2) * rr);
                    ctx.arc(cx, cy, rr, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
                }
            }
            ctx.stroke();

            // near legs
            leg(ctx, 12, t, false); leg(ctx, 38, t, false);

            // tail tuft
            const tl = pts[N - 1], tn = nrm[N - 1];
            const tailAng = Math.atan2(-tn.ty, -tn.tx);
            for (let k = -2; k <= 2; k++) {
                flame(ctx, tl.x, tl.y, tailAng + k * .32, (16 - Math.abs(k) * 3) * S, 3 * S, t * 6 + k, '#ff5a36', 'rgba(255,190,70,0)');
            }

            // head
            const ang = Math.atan2(hn.ty, hn.tx);
            ctx.save();
            ctx.translate(h0.x, h0.y);
            ctx.rotate(ang);
            const s = S * 1.3;
            ctx.scale(s, s);
            // mane flowing back
            for (let k = 0; k < 6; k++) {
                const yy = -11 + k * 2.6;
                flame(ctx, 3 - k, yy, Math.PI + .38 + (k - 2.5) * .13, 32 - Math.abs(k - 2.5) * 3.5, 4.2, t * 5 + k * .9, '#ff3b2f', 'rgba(255,150,60,.05)');
            }
            // horns
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(4, -8); ctx.quadraticCurveTo(-4, -16, -16, -22); ctx.moveTo(-6, -15); ctx.lineTo(-6, -23);
            ctx.moveTo(8, -9); ctx.quadraticCurveTo(2, -19, -8, -27); ctx.moveTo(-1, -19); ctx.lineTo(2, -26);
            ctx.stroke();
            ctx.strokeStyle = '#ffe7a3'; ctx.lineWidth = 2.6;
            ctx.stroke();
            // beard
            for (let k = 0; k < 3; k++) {
                flame(ctx, 12 - k * 5, 7, Math.PI * .82 + k * .1, 14 - k * 2, 2.4, t * 4 + k, '#ff7a3d', 'rgba(255,190,80,0)');
            }
            // mouth
            ctx.fillStyle = '#8e0c14';
            ctx.beginPath(); ctx.moveTo(18, .2); ctx.lineTo(30.5, -1.8); ctx.lineTo(29, 4.2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.moveTo(26, -1.3); ctx.lineTo(27.3, 1); ctx.lineTo(28.4, -1.6); ctx.closePath(); ctx.fill();
            // head shape
            const hg = ctx.createLinearGradient(0, -12, 0, 9);
            hg.addColorStop(0, '#e6a224'); hg.addColorStop(.5, '#ffd75a'); hg.addColorStop(1, '#f2bb3a');
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.moveTo(-7, -8);
            ctx.bezierCurveTo(1, -13, 12, -13, 18, -9.5);
            ctx.lineTo(27.5, -7.6);
            ctx.bezierCurveTo(32.5, -6.8, 33.4, -3, 30.5, -1.8);
            ctx.lineTo(18, .2);
            ctx.lineTo(29, 4.2);
            ctx.bezierCurveTo(31, 5.2, 30.2, 7.6, 27.2, 7.6);
            ctx.lineTo(16, 7);
            ctx.bezierCurveTo(8, 9.4, 0, 9.4, -7, 7.2);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(140,80,8,.6)'; ctx.lineWidth = .9; ctx.stroke();
            // nose, brow, eye
            ctx.fillStyle = '#e6a224';
            ctx.beginPath(); ctx.arc(28.8, -6.4, 2.6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#7a3c06';
            ctx.beginPath(); ctx.arc(30, -6, .8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#d2232c'; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(4, -8.6); ctx.quadraticCurveTo(10, -12.4, 17, -9.6); ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.ellipse(11, -5.2, 3.4, 2.3, -.12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1b1b1b';
            ctx.beginPath(); ctx.arc(12, -5.3, 1.45, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(12.5, -5.9, .5, 0, Math.PI * 2); ctx.fill();
            // whiskers
            ctx.strokeStyle = 'rgba(255,236,170,.95)'; ctx.lineWidth = 1.15;
            for (const [sx, sy, dir] of [[29, -4.5, -1], [27, 6.5, 1]]) {
                ctx.beginPath(); ctx.moveTo(sx, sy);
                for (let k = 1; k <= 14; k++) {
                    const x = sx + 3 - k * 4.2;
                    const y = sy + dir * k * 1.1 + Math.sin(t * 3 + k * .55) * 2.6 * (k / 14) - (dir < 0 ? k * .6 : 0);
                    ctx.lineTo(x, y);
                }
                ctx.stroke();
            }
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
