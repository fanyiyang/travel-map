// Seasonal decorations for the header of the map page.
//
// The page dresses itself up by the visitor's own date:
//   Christmas        Dec 1 – Dec 26   aurora over snowy hills and pines, a lit
//                                     cabin, a full moon, string lights, a
//                                     reindeer sleigh, snow on the map's frame
//   New Year         Dec 27 – Jan 7   fireworks and a golden dragon over a
//                                     skyline of landmarks from the map
//   Lunar New Year   2 days before New Year's Day until the Lantern
//                    Festival (day 15)  crimson sky, plum blossom, lanterns,
//                                     gold clouds and the dragon
//
// Preview any season with ?holiday=christmas, ?holiday=newyear or
// ?holiday=lunar; ?holiday=off turns the decorations off, and adding &still
// shows the motionless version used for reduced motion.
//
// This small file runs in <head>, so the season's sky is there from the first
// paint and never flashes blue. The artwork is in holiday-scene.js, which is
// only downloaded while a season is on, and builds once the page is parsed.
// Everything sits behind the title, ignores the mouse, and pauses when the
// header is off screen or the tab is hidden.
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

    const params = new URLSearchParams(location.search);
    const asked = (params.get('holiday') || '').toLowerCase();
    const ALIASES = { christmas: 'christmas', xmas: 'christmas', newyear: 'newyear', 'new-year': 'newyear', lunar: 'lunar', cny: 'lunar', 'lunar-new-year': 'lunar', off: 'off', none: 'off' };
    const season = ALIASES[asked] || seasonFor(new Date());
    if (!season || season === 'off') return;

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('still');
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const now = new Date();

    // ---------------------------------------------------------------- styles
    const css = `
.hol header { position: relative; overflow: hidden; isolation: isolate; padding-bottom: 6rem; }
.hol-christmas header { background: linear-gradient(180deg, #06142c 0%, #0c2a52 38%, #1b4f80 72%, #5d8fb8 100%); }
.hol-newyear header { background: radial-gradient(70% 60% at 50% 104%, rgba(255,150,110,.55), rgba(255,120,140,0) 70%), linear-gradient(180deg, #0b0a26 0%, #1d1650 42%, #47276f 78%, #7a3f7c 100%); }
.hol-lunar header { background: radial-gradient(60% 90% at 50% 30%, rgba(255,120,70,.30), rgba(255,120,70,0) 70%), linear-gradient(180deg, #57060f 0%, #930f1b 46%, #bd2320 100%); }
.hol header h1, .hol header .subtitle { position: relative; z-index: 3; text-shadow: 0 2px 16px rgba(4,10,28,.6), 0 1px 2px rgba(4,10,28,.45); }
.hol-lunar header h1, .hol-lunar header .subtitle { text-shadow: 0 2px 16px rgba(60,0,6,.65), 0 1px 2px rgba(60,0,6,.5); }
.hol-layer { position: absolute; inset: 0; z-index: 1; pointer-events: none; animation: hol-in .7s ease both; }
.hol-layer > * { position: absolute; left: 0; top: 0; }
.hol-layer svg, .hol-layer canvas { display: block; }
@keyframes hol-in { from { opacity: 0; } }

.hol-greet {
    position: absolute; left: 0; right: 0; bottom: calc(3.4rem + .75rem); z-index: 3;
    display: flex; align-items: center; justify-content: center; gap: .7em;
    pointer-events: none; white-space: nowrap;
    font: italic 700 1rem 'Playfair Display', Georgia, 'Songti SC', 'STSong', 'Noto Serif CJK SC', serif;
    letter-spacing: .04em; animation: hol-in 1.2s ease .4s both;
}
.hol-greet b {
    font-weight: inherit; padding: .1em .08em;
    background: linear-gradient(100deg, #ffd98a 0 40%, #fffbe8 50%, #ffd98a 60% 100%) 100% 0 / 260% 100%;
    -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 1px 2px rgba(10,6,20,.65));
    animation: hol-shine 7s ease-in-out 1.5s infinite;
}
.hol-greet::before, .hol-greet::after { content: ''; width: 2.6em; height: 1px; background: linear-gradient(90deg, transparent, #ffd98a); }
.hol-greet::after { transform: scaleX(-1); }
@keyframes hol-shine { 0%, 35% { background-position: 100% 0; } 75%, 100% { background-position: 0 0; } }

/* Snow lying along the top of the map's frame (sits beside #map, so it is
   never part of the map itself or its full-screen view). */
.hol-snowcap { position: absolute; left: 0; right: 0; top: -13px; width: 100%; height: 40px; pointer-events: none; overflow: visible; animation: hol-in .9s ease .2s both; }
.hol-lunar #map { border-color: #f4d391; }

.hol-smoke { transform-box: fill-box; transform-origin: center; animation: hol-smoke 5s linear var(--delay) infinite; }
@keyframes hol-smoke { 0% { opacity: 0; transform: translate(0,4px) scale(.5); } 25% { opacity: .5; } 100% { opacity: 0; transform: translate(12px,-26px) scale(1.9); } }

.hol-lantern { transform-origin: 50% -20px; animation: hol-sway var(--dur) ease-in-out var(--delay) infinite alternate; }
.hol-lantern svg { width: 100%; height: auto; overflow: visible; }
.hol-lantern::before { content: ''; position: absolute; left: -75%; right: -75%; top: -5%; height: 105%; background: radial-gradient(closest-side, rgba(255,190,90,.50), rgba(255,130,50,.16) 55%, transparent); animation: hol-breathe 3.2s ease-in-out var(--delay) infinite alternate; }
@keyframes hol-sway { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }
@keyframes hol-breathe { from { opacity: .65; } to { opacity: 1; } }

.hol-paused, .hol-paused *, .hol-paused *::before { animation-play-state: paused !important; }
.hol-static, .hol-static *, .hol-static *::before, .hol-static ~ .hol-greet, .hol-static ~ .hol-greet b { animation: none !important; }

@media (max-width: 520px) {
    /* the words fill the width here, so the dragon and the sleigh get a lane above them */
    .hol header { padding-top: 3.1rem; padding-bottom: 4.9rem; }
    .hol-christmas header { padding-top: 4.3rem; }
    .hol-greet { bottom: calc(2.6rem + .55rem); font-size: .86rem; }
    .hol-greet::before, .hol-greet::after { width: 1.6em; }
}
@media print { .hol-layer, .hol-greet, .hol-snowcap { display: none; } }
`;
    const style = document.createElement('style');
    style.id = 'holiday-style';
    style.textContent = css;
    document.head.appendChild(style);
    document.documentElement.classList.add('hol', 'hol-' + season);

    window.holiday = { season, still, dark, now, lunarNewYear };
    const scene = document.createElement('script');
    scene.src = 'holiday-scene.js';
    scene.async = true;
    document.head.appendChild(scene);
})();
