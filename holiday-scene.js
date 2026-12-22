// The artwork behind the page title: the scenes for Christmas, New Year and
// Lunar New Year. Loaded by holiday.js, which decides the season and has the
// styles; see there for the dates and how to preview each one.
(function () {
    'use strict';
    const { season, still, dark, now, lunarNewYear } = window.holiday;
    const SVGNS = 'http://www.w3.org/2000/svg';
    const TAU = Math.PI * 2;
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = list => list[(Math.random() * list.length) | 0];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    // repeatable "random" numbers, so scenery doesn't reshuffle on resize
    const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorate);
    else decorate();

    function decorate() {
    const header = document.querySelector('header');
    if (!header) return;
    const layer = document.createElement('div');
    layer.className = 'hol-layer' + (still ? ' hol-static' : '');
    layer.setAttribute('aria-hidden', 'true');
    header.insertBefore(layer, header.firstChild);

    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    // the lunar year being welcomed (from July on, a preview means next year's)
    const lunarYear = now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);
    const zodiac = '鼠牛虎兔龙蛇马羊猴鸡狗猪'[(lunarYear - 4) % 12];
    const greet = document.createElement('div');
    greet.className = 'hol-greet';
    greet.setAttribute('aria-hidden', 'true');
    greet.innerHTML = '<b></b>';
    greet.firstChild.textContent = {
        christmas: 'Merry Christmas',
        newyear: `Happy New Year ${nextYear}`,
        lunar: `Happy Lunar New Year · ${zodiac}年大吉`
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

    // ------------------------------------------------------------ geometry
    // W, H: the header. VH: down to the map's top edge, which overlaps the
    // header's lower part. mapLeft: the margin beside the map. S: overall scale. title: the box around the words.
    let W = 0, H = 0, VH = 0, S = 1, dpr = 1, title = null, mapLeft = 0;
    const laneAbove = () => W < 600 && title ? title.cy - title.ry : 0;    // phones: where the title begins
    const builders = [];           // scenery that is redrawn when the size changes
    const canvases = [];
    function measure() {
        const hr = header.getBoundingClientRect();
        W = Math.round(hr.width); H = Math.round(hr.height);
        const wrap = document.querySelector('.map-wrap');
        VH = wrap ? clamp(Math.round(wrap.getBoundingClientRect().top - hr.top), 110, H) : H;
        mapLeft = wrap ? Math.max(0, wrap.getBoundingClientRect().left - hr.left) : 0;
        S = clamp(W / 1100, .62, 1.1);
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const el of header.querySelectorAll('h1, .subtitle, .hol-greet b')) {
            const range = document.createRange(); range.selectNodeContents(el);
            const q = range.getBoundingClientRect();
            if (!q.width) continue;
            l = Math.min(l, q.left - hr.left); r = Math.max(r, q.right - hr.left);
            t = Math.min(t, q.top - hr.top); b = Math.max(b, q.bottom - hr.top);
        }
        title = isFinite(l) ? { cx: (l + r) / 2, cy: (t + b) / 2, rx: (r - l) / 2, ry: (b - t) / 2 } : null;
        for (const { c, tall, res } of canvases) {
            const h = Math.min(H, Math.round(tall())), z = Math.min(dpr, res);
            // setting the size wipes a canvas, and some are only painted once
            if (c.width === Math.round(W * z) && c.height === Math.round(h * z)) continue;
            c.width = Math.round(W * z); c.height = Math.round(h * z);
            c.style.width = W + 'px'; c.style.height = h + 'px';
            c.getContext('2d').setTransform(z, 0, 0, z, 0, 0);
        }
        // Whatever moves behind the words fades to a hint there, so the title
        // stays easy to read.
        if (title) {
            const t = Math.round(title.cy - title.ry), e = Math.round(title.cy + title.ry), small = W < 600;
            const rx = Math.round(title.rx * 1.16 + 34), ry = Math.round(title.ry * 1.25 + 26);
            const m = small
                ? `linear-gradient(#000 0 ${t}px, rgba(0,0,0,.2) ${t + 12}px ${e}px, #000 ${e + 14}px)`
                : `radial-gradient(${rx}px ${ry}px at ${Math.round(title.cx)}px ${Math.round(title.cy)}px, rgba(0,0,0,.20) 0 62%, #000 100%)`;
            layer.querySelectorAll('.hol-soft').forEach(el => { el.style.webkitMaskImage = m; el.style.maskImage = m; });
            const g = small ? brush.createLinearGradient(0, t, 0, e + 14) : brush.createRadialGradient(0, 0, 0, 0, 0, 1);
            const stops = small ? [[0, 0], [12 / (e + 14 - t), .8], [(e - t) / (e + 14 - t), .8], [1, 0]] : [[0, .8], [.62, .8], [1, 0]];
            stops.forEach(([at, a]) => g.addColorStop(at, `rgba(0,0,0,${a})`));
            const ramp = u => 1 - .8 * clamp(u, 0, 1);
            dim = small
                ? (x, y) => y < e ? ramp((y - t) / 12) : ramp((e + 14 - y) / 14)
                : (x, y) => ramp((1 - Math.hypot((x - title.cx) / rx, (y - title.cy) / ry)) / .38);
            veil = (c, x0, y0, x1, y1) => {
                c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; c.fillStyle = g;
                if (small) { y0 = Math.max(y0, t); y1 = Math.min(y1, e + 14); }
                else {
                    c.translate(title.cx, title.cy); c.scale(rx, ry);
                    x0 = Math.max(-1, (x0 - title.cx) / rx); x1 = Math.min(1, (x1 - title.cx) / rx); y0 = Math.max(-1, (y0 - title.cy) / ry); y1 = Math.min(1, (y1 - title.cy) / ry);
                }
                if (x1 > x0 && y1 > y0) c.fillRect(x0, y0, x1 - x0, y1 - y0);
                c.restore();
            };
        }
    }
    // The same fade without a masked layer for the browser to work out again on
    // every frame. dim(x, y): how much of a snowflake or petal there is left.
    // veil(canvas, x0, y0, x1, y1): wipes it out of what was drawn in that box.
    // (The fireworks need the mask: their trails stay on the canvas from one
    // frame to the next.)
    let dim = () => 1, veil = () => {};
    const brush = document.createElement('canvas').getContext('2d');

    // Canvases are only as big as what they show, because all of their pixels
    // are handed to the screen again each time they change. tall: how far down
    // they reach; res: the most pixels per CSS pixel they need.
    function addCanvas({ tall = deep, res = 2, masked = false } = {}) {
        const c = document.createElement('canvas');
        if (masked) c.className = 'hol-soft';
        layer.appendChild(c);
        canvases.push({ c, tall, res });
        return c.getContext('2d');
    }
    // The map covers the header's last part, apart from the margins beside it.
    const deep = () => mapLeft > 30 ? H : VH + 16;
    // On phones the sleigh and the dragon keep to a lane above the title.
    const lanes = () => laneAbove() ? laneAbove() + 46 : VH + 16;
    function addScenery(draw, parent) {
        const el = document.createElementNS(SVGNS, 'svg');
        (parent || layer).appendChild(el);
        builders.push(() => {
            el.setAttribute('width', W); el.setAttribute('height', H);
            el.setAttribute('viewBox', `0 0 ${W} ${H}`);
            el.innerHTML = draw();
        });
        return el;
    }
    // a soft round sprite, reused for glows, snow and sparks
    function glowSprite(color, size, core) {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d'), r = size / 2;
        const gr = g.createRadialGradient(r, r, 0, r, r, r);
        gr.addColorStop(0, color); gr.addColorStop(core, color);
        gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
        g.fillStyle = gr; g.fillRect(0, 0, size, size);
        return c;
    }
    const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    const f1 = v => v.toFixed(1);

    // One loop for whatever the season animates; step(ms since last, seconds).
    function animate(step) {
        let running = !document.hidden, last = 0, clock = 0, id = 0;
        // While the map is loading or moving it needs the time more, and gets
        // every other frame to itself.
        let loading = true, turn = false;
        const mapBusy = () => {
            if (loading) loading = !!document.querySelector('.map-wrap:not(.map-ready)');
            return loading || !!(window._map && window._map.isMoving());
        };
        const frame = ts => {
            id = 0;
            if (!running) return;
            id = requestAnimationFrame(frame);
            turn = !turn;
            if (turn && mapBusy()) return;
            const dt = last ? Math.min(70, ts - last) : 16.67;
            last = ts; clock += dt / 1000;
            step(dt, clock);
        };
        listeners.push(run => {
            running = run;
            if (run && !id) { last = 0; id = requestAnimationFrame(frame); }
        });
        id = requestAnimationFrame(frame);
    }

    // ---------------------------------------------------------------- brushes
    // A smooth tapered shape through points [x, y, width]: legs, antlers, horns.
    function taper(c, P, round = .6, start = 0) {
        const n = P.length, L = [], R = [];
        for (let i = 0; i < n; i++) {
            const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
            let tx = b[0] - a[0], ty = b[1] - a[1];
            const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
            const h = P[i][2] / 2;
            L.push([P[i][0] - ty * h, P[i][1] + tx * h]); R.push([P[i][0] + ty * h, P[i][1] - tx * h]);
        }
        const through = Q => {      // Catmull-Rom, as cubic Béziers
            for (let i = 0; i < Q.length - 1; i++) {
                const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)];
                c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
            }
        };
        const e = P[n - 1], q = P[n - 2], el = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1;
        c.beginPath(); c.moveTo(L[0][0], L[0][1]);
        through(L);
        c.quadraticCurveTo(e[0] + (e[0] - q[0]) / el * e[2] * round, e[1] + (e[1] - q[1]) / el * e[2] * round, R[n - 1][0], R[n - 1][1]);
        through(R.slice().reverse());
        const s0 = P[0], s1 = P[1], sl = Math.hypot(s0[0] - s1[0], s0[1] - s1[1]) || 1;
        c.quadraticCurveTo(s0[0] + (s0[0] - s1[0]) / sl * s0[2] * start, s0[1] + (s0[1] - s1[1]) / sl * s0[2] * start, L[0][0], L[0][1]);
        c.closePath();
    }
    // A lock of hair or a lick of flame: x, y, direction, length, width, bend.
    function lock(c, x, y, ang, len, wid, bend, fill) {
        c.save(); c.translate(x, y); c.rotate(ang);
        c.fillStyle = fill;
        c.beginPath(); c.moveTo(0, -wid);
        c.bezierCurveTo(len * .35, -wid * 1.25 - bend * .5, len * .68, -wid * .5 + bend * .7, len, bend);
        c.bezierCurveTo(len * .66, wid * .75 + bend * .8, len * .34, wid * 1.1 - bend * .35, 0, wid);
        c.closePath(); c.fill(); c.restore();
    }
    const ramp = (c, x0, y0, x1, y1, stops) => {
        const g = c.createLinearGradient(x0, y0, x1, y1);
        stops.forEach(([o, col]) => g.addColorStop(o, col));
        return g;
    };

    // --------------------------------------------------------------- reindeer
    // Drawn about 150 units long, facing right, at any moment of its gallop
    // (phase 0–1). Each leg is posed from joint angles, so knees and hocks bend
    // the way they do in a real one. 0: full stretch, .5: gathered under.
    const cycle = (keys, ph) => {
        const n = keys.length, x = (((ph % 1) + 1) % 1) * n, i = Math.floor(x), u = x - i;
        const k = j => keys[(i + j + n) % n];
        return .5 * (2 * k(0) + (k(1) - k(-1)) * u + (2 * k(-1) - 5 * k(0) + 4 * k(1) - k(2)) * u * u + (3 * k(0) - k(-1) - 3 * k(1) + k(2)) * u * u * u);
    };
    function drawDeer(c, phase, lead) {
        // body, neck and head in one line: haunch, tucked waist, deep chest
        const body = new Path2D('M17,55 C15,44 25,38.5 36,39.5 C46,40.4 54,43.5 64,42 C73,40.6 80,35 85.5,26 C88.5,21 90,14 94,9.5 C98,5.4 104,6.2 108,10.4 C112,14.6 117,17.4 122,20 C126,22 126.4,27 122.6,28.6 C117,30.6 110,31.4 105,30.4 C102.6,34 101.6,40 99.4,47 C97.6,52.6 97,58 94.6,63.6 C91,72 82,76.4 73,75 C62,73.4 54,68.6 44,68 C36,67.6 31,74 24.6,71.4 C18.6,69 18,62 17,55Z');
        const step = (p, deg, len) => { const a = deg * Math.PI / 180; return [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * len]; };
        const leg = (front, ph, far) => {
            let P, toe;
            if (front) {
                const s = [far ? 82 : 77, 62], a = cycle([74, 22, -26, 34], ph), b = cycle([64, 12, -58, -78], ph);
                const el = step(s, a * .55, 13), kn = step(el, a, 19), fe = step(kn, b, 17);
                toe = step(fe, b + 16, 5.5);
                P = [[...s, 18], [...el, 11.5], [...kn, 5.8], [...step(kn, b, 8), 4.1], [...fe, 4.2], [...toe, 4.4]];
            } else {
                const h = [far ? 35 : 30, 57], a = cycle([-24, 14, 34, 6], ph), b = cycle([-80, -58, -30, -62], ph), d = cycle([-70, -4, 38, -20], ph);
                const st = step(h, a, 14), ho = step(st, b, 21), fe = step(ho, d, 20);
                toe = step(fe, d + 14, 5.5);
                P = [[...h, 25], [...st, 17], [...step(st, b, 12), 9], [...ho, 5.8], [...step(ho, d, 9), 4.2], [...fe, 4.2], [...toe, 4.4]];
            }
            const n = P.length, a = P[0], z = P[n - 1];
            taper(c, P);
            c.fillStyle = far ? ramp(c, a[0], a[1], z[0], z[1], [[0, '#8a5530'], [1, '#5c341b']]) : ramp(c, a[0], a[1], z[0], z[1], [[0, '#b97a45'], [.55, '#a4683a'], [1, '#7a4828']]);
            c.fill();
            if (!far) {      // outlined only where it leaves the body
                c.save(); const line = new Path2D(body); line.rect(-60, -60, 300, 300); c.clip(line, 'evenodd');
                c.strokeStyle = 'rgba(70,36,14,.6)'; c.lineWidth = 1.1; c.stroke(); c.restore();
            }
            // a white sock, then a dark cloven hoof
            const f = P[n - 2], ang = Math.atan2(z[1] - f[1], z[0] - f[0]);
            c.save(); c.translate(f[0], f[1]); c.rotate(ang);
            c.fillStyle = far ? '#cdb393' : '#fff3dd';
            c.beginPath(); c.ellipse(.6, 0, 4, 2.9, 0, 0, TAU); c.fill();
            c.fillStyle = far ? '#24140b' : '#33200f';
            c.beginPath(); c.moveTo(3.2, -2.7); c.quadraticCurveTo(8.6, -3.2, 10.6, 1.2); c.quadraticCurveTo(8.4, 3.4, 3.2, 2.9); c.closePath(); c.fill();
            c.restore();
        };
        const antler = far => {
            c.save();
            if (far) c.translate(7.5, 1);
            const beam = [[96, 9, 4.6], [91, -3, 4], [82, -13, 3.7], [75, -25, 3.1], [77, -38, 2.2], [85, -46, 1]];
            const tines = [[[92, -1, 3.2], [98, -9, 2.6], [106, -12, .9]], [[84, -11, 3], [75, -11, 2.3], [66, -7.5, .8]], [[76.5, -21, 3], [84, -26, 2.4], [93, -27, .8]], [[75.5, -30, 2.6], [69, -35, 2], [66, -43, .7]], [[78, -39, 2], [77, -45, 1.4], [74, -50, .6]]];
            for (const [grow, fill] of [[1.7, far ? '#4a2c14' : '#5b3413'], [0, far ? '#b78a55' : ramp(c, 92, 6, 78, -44, [[0, '#c98f50'], [.5, '#ecc88d'], [1, '#fff2d2']])]]) {
                c.fillStyle = fill;
                for (const P of [beam, ...tines]) { taper(c, P.map(([x, y, w]) => [x, y, w + grow]), .5); c.fill(); }
            }
            c.restore();
        };

        c.save();
        c.lineJoin = c.lineCap = 'round';
        const pitch = -.05 + Math.sin(phase * TAU + .6) * .055;       // rocking over the forelegs
        c.translate(56, 58); c.rotate(pitch); c.translate(-56, -58);
        leg(false, phase + .1, true); leg(true, phase + .13, true);
        antler(true);
        // tail
        lock(c, 25, 47, Math.PI + .62, 25, 6, -4, '#fff6e6');
        lock(c, 26, 45, Math.PI + .72, 21, 3.6, -4, '#a4683a');
        // far ear
        c.fillStyle = '#87522d'; c.beginPath(); c.moveTo(98, 9); c.quadraticCurveTo(95, 1, 88, -2); c.quadraticCurveTo(88, 7, 95, 12); c.fill();

        c.fillStyle = ramp(c, 50, 8, 46, 78, [[0, '#d79a5e'], [.42, '#bd7d47'], [.75, '#a0653a'], [1, '#7f4b2a']]);
        c.fill(body);
        c.save(); c.clip(body);
        const blob = (x, y, r, col, sy = 1) => { c.save(); c.translate(x, y); c.scale(1, sy); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); };
        blob(30, 48, 19, 'rgba(255,214,158,.55)'); blob(76, 52, 17, 'rgba(255,210,152,.42)');      // haunch, shoulder
        blob(52, 66, 24, 'rgba(70,34,12,.42)', .6); blob(44, 56, 10, 'rgba(80,40,16,.30)'); blob(90, 40, 13, 'rgba(90,46,18,.28)');
        c.fillStyle = 'rgba(255,240,214,.92)';                                                      // pale belly
        c.beginPath(); c.moveTo(34, 72); c.bezierCurveTo(46, 64.5, 62, 71, 78, 71.5); c.lineTo(80, 82); c.lineTo(30, 82); c.fill();
        c.strokeStyle = 'rgba(255,232,190,.85)'; c.lineWidth = 2.2;                                 // moonlight along the back
        c.stroke(new Path2D('M18,52 C17,44 26,39.6 36,40.4 C46,41.2 54,44.4 64,42.9 C73,41.5 80.6,36 86.2,26.8 C89,21.8 90.6,14.6 94.6,10.4'));
        c.restore();
        c.strokeStyle = 'rgba(70,36,14,.7)'; c.lineWidth = 1.1; c.stroke(body);

        // blanket with a gold hem, and the girth
        const cloth = new Path2D('M46,41.4 C54,43.4 60,43.2 67.5,41 C69.6,48 70,55 69,62.4 C61,65.4 53,64.4 45.4,61 C44.4,54 44.6,47 46,41.4Z');
        c.fillStyle = ramp(c, 56, 40, 57, 65, [[0, '#ff5361'], [.6, '#d3202f'], [1, '#9c1020']]); c.fill(cloth);
        c.strokeStyle = '#ffd77e'; c.lineWidth = 1.8; c.stroke(new Path2D('M45.8,59 C53.4,62.4 61,63.2 68.9,60.4'));
        c.strokeStyle = 'rgba(255,225,150,.85)'; c.lineWidth = .9; c.stroke(cloth);
        c.fillStyle = '#ffd77e';
        for (let i = 0; i < 6; i++) { const x = 47 + i * 4.2; c.beginPath(); c.arc(x, 63.4 + Math.sin((i + .6) / 5.6 * Math.PI) * 2.3, 1.25, 0, TAU); c.fill(); }
        c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 1.7 : 4.2; c.lineTo(57 + Math.cos(a) * r, 52 + Math.sin(a) * r); } c.fill();

        leg(false, phase, false); leg(true, phase, false);
        // blend the near legs into shoulder and haunch
        c.save(); c.clip(body); blob(29, 53, 21, 'rgba(206,143,88,1)'); blob(77, 57, 15, 'rgba(192,129,75,1)'); c.restore();

        // shaggy cream ruff down the throat and chest
        const ruff = [[103, 30, 1.75, 13], [100.5, 35, 1.8, 15], [99, 40, 1.8, 16], [97.5, 45, 1.75, 17], [96, 50, 1.75, 17], [94.5, 55, 1.8, 16], [93, 60, 1.95, 14], [90, 64, 2.15, 12]];
        for (const [dx, w, col] of [[-3.4, 4.6, '#d9b98c'], [-1.2, 4.2, '#f1ddba'], [1, 3.2, '#fffaf0']]) {
            ruff.forEach(([x, y, a, l], i) => lock(c, x + dx - 2, y - 2, a + (i % 2 ? .14 : -.06), l * (w > 4 ? 1 : .82), w, i % 2 ? 1.6 : -1.2, col));
        }
        // collar with bells
        c.strokeStyle = '#c51d2d'; c.lineWidth = 4.4; c.stroke(new Path2D('M82.6,33.4 C87,40.6 93,44.6 101.4,45'));
        c.strokeStyle = '#ffd77e'; c.lineWidth = 1; c.stroke(new Path2D('M83.8,32 C88,38.8 94,42.6 101.8,43'));
        for (const [x, y] of [[87, 40.6], [92.6, 44.4], [98.8, 46.4]]) {
            const g = c.createRadialGradient(x - .8, y - .8, .2, x, y, 2.9); g.addColorStop(0, '#fffbe0'); g.addColorStop(.5, '#ffd257'); g.addColorStop(1, '#b57a12');
            c.fillStyle = g; c.beginPath(); c.arc(x, y, 2.7, 0, TAU); c.fill();
            c.strokeStyle = '#7d500a'; c.lineWidth = .7; c.beginPath(); c.moveTo(x - 1.6, y + .7); c.lineTo(x + 1.6, y + .7); c.stroke();
        }

        // face: pale muzzle and eye ring, dark kind eye, soft smile
        c.fillStyle = '#ffedd0'; c.fill(new Path2D('M110.6,16.8 C115,18.6 119,19 122.4,21 C126,23.2 126,27 122.4,28.4 C117.4,30.2 111,30.8 106.4,30 C109.6,27.4 109.8,22 110.6,16.8Z'));
        c.fillStyle = 'rgba(255,240,214,.9)'; c.beginPath(); c.ellipse(105.4, 15.4, 4.5, 4, .3, 0, TAU); c.fill();
        c.fillStyle = '#1d0f06'; c.beginPath(); c.ellipse(105.8, 15.4, 2.7, 3.1, .15, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(106.7, 14.1, 1.05, 0, TAU); c.arc(105, 17, .5, 0, TAU); c.fill();
        c.strokeStyle = '#2b1507'; c.lineWidth = .9; c.stroke(new Path2D('M102.4,14.4 C103,11.6 106.8,10.8 109,13.4'));
        c.strokeStyle = 'rgba(80,40,16,.8)'; c.lineWidth = 1; c.stroke(new Path2D('M122,27 C119,28 116,27.8 113.6,26'));
        c.fillStyle = 'rgba(255,140,130,.4)'; c.beginPath(); c.ellipse(108.6, 22.4, 3, 1.9, .2, 0, TAU); c.fill();
        if (lead) {
            const g = c.createRadialGradient(123.6, 21.6, 0, 123.6, 21.6, 15); g.addColorStop(0, 'rgba(255,90,90,.95)'); g.addColorStop(.35, 'rgba(255,60,70,.4)'); g.addColorStop(1, 'rgba(255,60,70,0)');
            c.fillStyle = g; c.fillRect(108, 6, 32, 32);
        }
        c.fillStyle = lead ? '#ff2f42' : '#2a160b'; c.beginPath(); c.ellipse(123.6, 21.6, lead ? 3.9 : 2.9, lead ? 3.7 : 2.4, .3, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(122.8, 20.2, 1.1, .7, -.3, 0, TAU); c.fill();
        // near ear and antler, forelock over their roots
        c.fillStyle = '#a4683a'; c.strokeStyle = 'rgba(70,36,14,.7)'; c.lineWidth = 1;
        const ear = new Path2D('M95.6,12.6 C90,12.4 83,9.6 78.6,3.8 C86,2.2 93,4.6 97.4,9.6Z'); c.fill(ear); c.stroke(ear);
        c.fillStyle = '#ffd9c4'; c.fill(new Path2D('M93.8,11 C89.6,10.4 85.4,8.4 82.2,5 C87,4.6 91.4,6.4 94.6,9.6Z'));
        antler(false);
        for (const [x, a, l] of [[92.6, 1.3, 8], [95.4, .95, 8.5], [98, .7, 7]]) lock(c, x, 7, a, l, 2.2, .8, '#d79a5e');
        c.restore();
    }

    // The sleigh with its driver, on the same scale; the reins leave from (31, -9).
    function drawSleigh(c) {
        c.save(); c.lineCap = c.lineJoin = 'round';
        const gold = ramp(c, 0, -24, 0, 46, [[0, '#fff0b8'], [.5, '#ffcb55'], [1, '#c98a1c']]);
        // sack and gifts
        const box = (x, y, w, h, r, col, dark, rib) => { c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = ramp(c, 0, -h, 0, 0, [[0, col], [1, dark]]); c.fillRect(-w / 2, -h, w, h); c.fillStyle = rib; c.fillRect(-w * .1, -h, w * .2, h); c.fillRect(-w / 2, -h * .62, w, h * .16); c.strokeStyle = rib; c.lineWidth = 1.7; c.beginPath(); c.ellipse(-3.2, -h - 2, 3.2, 1.9, .5, 0, TAU); c.moveTo(6.4, -h - 2); c.ellipse(3.2, -h - 2, 3.2, 1.9, -.5, 0, TAU); c.stroke(); c.restore(); };
        box(-40, -20, 18, 18, -.22, '#46d58d', '#168a55', '#ffe08a'); box(-16, -23, 14, 14, .16, '#5cc6ff', '#1f7fc4', '#ffffff'); box(-27, -28, 15, 15, .03, '#ffd257', '#d9962a', '#e2303f');
        c.fillStyle = ramp(c, 0, -34, 0, 10, [[0, '#a9764a'], [1, '#6d4426']]);
        const sack = new Path2D('M-52,8 C-58,-10 -48,-25 -36,-27 C-27,-31 -18,-29 -13,-24 C-4,-18 -4,-4 -6,8Z'); c.fill(sack);
        c.strokeStyle = 'rgba(60,32,12,.55)'; c.lineWidth = 1; c.stroke(sack);
        c.strokeStyle = 'rgba(255,226,180,.35)'; c.lineWidth = 1.6; c.stroke(new Path2D('M-46,-4 C-46,-14 -40,-21 -32,-23 M-24,-24 C-18,-20 -14,-12 -14,-4'));
        // driver
        c.fillStyle = ramp(c, 0, -22, 0, 12, [[0, '#ff4d5c'], [1, '#a81325']]);
        c.beginPath(); c.ellipse(9, -3, 16, 19, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(90,6,16,.6)'; c.lineWidth = 1; c.stroke();
        taper(c, [[7, -13, 11], [16, -6, 9], [27, -9, 6.5]]); c.fillStyle = '#e3293a'; c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(25.6, -8.8, 2.7, 4.3, -.2, 0, TAU); c.fill();
        c.fillStyle = '#2c6b45'; c.beginPath(); c.arc(30.4, -9.4, 3.7, 0, TAU); c.fill();
        c.fillStyle = '#ffd0ab'; c.beginPath(); c.arc(13, -28, 8, 0, TAU); c.fill();
        for (const [x, y, a, l] of [[7, -26, 1.9, 13], [9, -24, 1.65, 17], [13, -23, 1.45, 18], [17, -23, 1.2, 15], [19.5, -25, .95, 10]]) lock(c, x, y, a, l, 5, 1.4, '#ffffff');
        lock(c, 15, -25, .35, 8, 2.2, 1.4, '#eef4fb'); lock(c, 16, -25, 2.5, 8, 2.2, -1.4, '#eef4fb');
        c.fillStyle = '#ff9f87'; c.beginPath(); c.arc(20.4, -27.6, 2.2, 0, TAU); c.fill();
        c.fillStyle = '#23140c'; c.beginPath(); c.arc(16.8, -30.4, 1.1, 0, TAU); c.fill();
        c.fillStyle = ramp(c, 0, -48, 0, -32, [[0, '#ff5a68'], [1, '#bb1629']]);
        c.fill(new Path2D('M4,-33 C4,-44 11,-49 16,-46 C22,-42 22,-37 21.6,-34Z M10,-46 C2,-50 -7,-46 -11,-38 C-5,-41 1,-41 6,-38Z'));
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-11.4, -37, 3.8, 0, TAU); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(new Path2D('M4.6,-32.6 C10,-36 17,-36.4 21.6,-34.4'));
        // body of the sleigh
        const hull = new Path2D('M-61,-19 C-70,2 -64,25 -44,28 L30,28 C50,28 63,14 63,-4 C63,-15 52,-19 47,-13 C43.6,-8.4 47.6,-3 51.6,-5.6 C50,5 40,9.6 27,8.6 L-14,8.6 C-31,8.6 -43,-4 -47,-19 C-50,-26 -58,-26 -61,-19Z');
        c.fillStyle = ramp(c, 0, -22, 0, 30, [[0, '#ff5b67'], [.45, '#d92336'], [1, '#850d20']]); c.fill(hull);
        c.save(); c.clip(hull); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(-8, 11, 58, 6, 0, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = gold; c.lineWidth = 2.8; c.stroke(new Path2D('M-61,-19 C-58,-26 -50,-26 -47,-19 C-43,-4 -31,8.6 -14,8.6 L27,8.6 C40,9.6 50,5 51.6,-5.6 C47.6,-3 43.6,-8.4 47,-13 C52,-19 63,-15 63,-4'));
        c.lineWidth = 1.5; c.stroke(new Path2D('M-55,8 C-50,20 -42,23 -34,20 C-28,17.4 -31,11.6 -35.6,14 M-26,22 C-10,25 14,25 28,22 M45,8 C42,18 34,22 28,18.6 C24,16 28,11.6 31.4,14.6'));
        c.fillStyle = gold; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.4 : 5.6; c.lineTo(-2 + Math.cos(a) * r, 17 + Math.sin(a) * r); } c.fill();
        // runner
        c.strokeStyle = '#8a5a10'; c.lineWidth = 5; const run = new Path2D('M-34,28 L-36,41 M20,28 L22,41 M-66,41 L42,41 C64,41 76,28 68,18 C63,12.6 56,18 61,23'); c.stroke(run);
        c.strokeStyle = gold; c.lineWidth = 3.2; c.stroke(run);
        c.restore();
    }

    // ============================================================ Christmas
    // A snowy pine: drooping tiers with snow on the boughs, optionally trimmed.
    function pine(x, base, h, o = {}) {
        const tiers = 5, w0 = h * .30;
        let far = '', out = `<rect x="${f1(-h * .028)}" y="${f1(-h * .1)}" width="${f1(h * .056)}" height="${f1(h * .12)}" fill="#3a2418"/>`;
        const spots = [];
        for (let i = 0; i < tiers; i++) {
            const k = i / (tiers - 1);
            const yB = -h * (.07 + .17 * i), w = w0 * (1 - k * .74), th = h * (.30 - k * .05), yT = yB - th;
            const droop = th * .13;
            // boughs: down one side, a ragged hem, back up the other
            let hem = '';
            const n = 6;
            for (let j = 0; j < n; j++) {
                const xa = w - (2 * w * (j + 1)) / n, xm = xa + w / n;
                const lift = droop * (1 - Math.abs(xa) / w) * .9;
                hem += ` Q${f1(xm)},${f1(yB + droop * .75)} ${f1(xa)},${f1(yB - lift * .2 + (j === n - 1 ? 0 : -droop * .15))}`;
            }
            const edge = `M0,${f1(yT)} C${f1(w * .16)},${f1(yT + th * .5)} ${f1(w * .55)},${f1(yT + th * .82)} ${f1(w)},${f1(yB)}`;
            const back = ` C${f1(-w * .55)},${f1(yT + th * .82)} ${f1(-w * .16)},${f1(yT + th * .5)} 0,${f1(yT)}Z`;
            out += `<path d="${edge}${hem}${back}" fill="url(#holPine${o.far ? 'Far' : ''})"/>`;
            if (!o.far) out += `<path d="M0,${f1(yT + th * .2)} C${f1(-w * .1)},${f1(yT + th * .6)} ${f1(-w * .4)},${f1(yB - droop * .6)} ${f1(-w * .8)},${f1(yB)} L${f1(-w * .2)},${f1(yB)} Z" fill="#04180f" opacity=".22"/>`;
            // snow lying on the boughs
            const s = o.far ? .5 : .95;
            out += `<path d="${edge} Q${f1(w * .8)},${f1(yB - th * .2)} ${f1(w * .56)},${f1(yB - th * .1)} Q${f1(w * .42)},${f1(yB - th * .34)} ${f1(w * .24)},${f1(yB - th * .24)} Q${f1(w * .06)},${f1(yB - th * .46)} ${f1(-w * .14)},${f1(yB - th * .26)} Q${f1(-w * .34)},${f1(yB - th * .38)} ${f1(-w * .52)},${f1(yB - th * .12)} Q${f1(-w * .8)},${f1(yB - th * .2)} ${f1(-w)},${f1(yB)}${back}" fill="url(#holSnowOn)" opacity="${s}"/>`;
            if (o.trim) for (let j = 0; j < 4 - Math.floor(k * 2.5); j++) {
                const m = 4 - Math.floor(k * 2.5);
                spots.push([(-.72 + (1.44 * (j + .5)) / m) * w, yB - th * (.03 + .1 * ((i + j) % 2))]);
            }
        }
        if (o.trim) {
            const cols = ['#ff5964', '#ffd166', '#5ad1ff', '#ff8fcf', '#7dffb0'];
            out += spots.map(([a, b], i) => `<circle cx="${f1(a)}" cy="${f1(b)}" r="${f1(h * .05)}" fill="${cols[i % 5]}" opacity=".28"/><circle cx="${f1(a)}" cy="${f1(b)}" r="${f1(h * .019)}" fill="${cols[i % 5]}"/><circle cx="${f1(a - h * .006)}" cy="${f1(b - h * .006)}" r="${f1(h * .006)}" fill="#fff"/>`).join('');
            const r = h * .055, y = -h * .985;
            let d = '';
            for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .44 : r, a = -Math.PI / 2 + i * Math.PI / 5; d += `${i ? 'L' : 'M'}${f1(Math.cos(a) * q)},${f1(y + Math.sin(a) * q)}`; }
            out += `<circle cx="0" cy="${f1(y)}" r="${f1(h * .2)}" fill="url(#holStarGlow)"/><path d="${d}Z" fill="#fff3b8" stroke="#ffc94a" stroke-width="${f1(h * .008)}"/>`;
        }
        return `<g transform="translate(${f1(x)} ${f1(base)})">${out}</g>`;
    }

    function cabin(x, base, s) {
        return `<g transform="translate(${f1(x)} ${f1(base)}) scale(${s})">
  <ellipse cx="0" cy="-4" rx="58" ry="24" fill="url(#holWarm)"/>
  <rect x="13" y="-53" width="8" height="17" fill="#5b3324"/><path d="M11.6,-52 q5.4,-4.6 10.8,0 v2.4 h-10.8z" fill="#fff"/>
  <path d="M-25,-26 h50 v27 h-50z" fill="#70432a"/>
  <path d="M-25,-20.6 h50 M-25,-15.2 h50 M-25,-9.8 h50 M-25,-4.4 h50" stroke="#4a2917" stroke-width="1.1"/>
  <path d="M-25,-26 L0,-47 L25,-26Z" fill="#5f3722"/>
  <circle cx="0" cy="-34" r="3.6" fill="#ffdc8a" stroke="#3b2012" stroke-width="1.1"/>
  ${[-16.5, 16.5].map(a => `<rect x="${a - 5}" y="-20" width="10" height="10.4" rx=".8" fill="#ffd97a" stroke="#3b2012" stroke-width="1.3"/><path d="M${a},-20 v10.4 M${a - 5},-14.8 h10" stroke="#3b2012" stroke-width=".9"/><path d="M${a - 6},-9.4 q6,-2.6 12,0z" fill="#fff"/>`).join('')}
  <path d="M-5.6,1 v-14.5 a5.6,5.6 0 0 1 11.2,0 v14.5z" fill="#9c2a2a" stroke="#3b2012" stroke-width="1.1"/><circle cx="3" cy="-6" r=".8" fill="#ffd97a"/>
  <circle cx="0" cy="-12.4" r="2.9" fill="none" stroke="#2f8f5b" stroke-width="1.7"/><circle cx="0" cy="-9.6" r="1" fill="#ff5964"/>
  <path d="M0,-52 L33,-24.6 Q31,-20.6 27,-23.2 Q23,-21 19,-26.4 Q12,-29 9,-34 Q4,-36 0,-40.6 Q-4,-36 -9,-34 Q-12,-29 -19,-26.4 Q-23,-21 -27,-23.2 Q-31,-20.6 -33,-24.6Z" fill="url(#holSnowOn)"/>
</g>`;
    }

    function christmas() {
        const bg = dark ? '#0e141b' : '#eef2f6';       // the page colour: the snow runs into it
        // the aurora is only light, so a tiny picture stretched wide will do
        const glow = document.createElement('canvas'), gc = glow.getContext('2d');
        glow.width = 192; glow.height = 72;
        layer.appendChild(glow);
        const sky = addCanvas({ tall: () => VH, res: 1.5 });            // stars
        const moonEl = document.createElement('canvas');
        layer.appendChild(moonEl);
        const far = addCanvas({ tall: () => VH + 16, res: 1 });         // far snow
        const fx = addCanvas({ tall: lanes });                          // the sleigh and its stardust
        let chimney = null;
        // hills that rise towards the edges, so the words keep a clear sky
        addScenery(() => {
            const half = W / 2, small = W < 600, rnd = seeded(41);
            const hill = (rise, reach, off, wob) => {
                const y = x => { const u = Math.abs(x - half) / half; const k = clamp((u - reach) / (1 - reach), 0, 1); return VH + off - rise * k * k * (3 - 2 * k) - Math.sin(x / 61 + wob) * 2.6 * k - Math.sin(x / 23 + wob * 2) * 1.1 * k; };
                let d = `M0,${H + 2}`;
                for (let x = 0; x <= W + 8; x += 8) d += ` L${x},${f1(y(x))}`;
                return { y, d: d + ` L${W + 8},${H + 2}Z` };
            };
            const k = small ? .5 : clamp(W / 1366, .74, 1.12);
            const A = hill(58 * k, .28, 8, 1.2), B = hill(38 * k, .40, 10, 3.6), C = hill(19 * k, .50, 13, 5.1);
            let back = '', mid = '', front = '';
            for (const side of [-1, 1]) {
                const at = u => half + side * u * half;
                const n = small ? 4 : 9;
                for (let i = 0; i < n; i++) { const x = at(.52 + .46 * (i + rnd() * .7) / n); back += pine(x, A.y(x) + 3, (17 + rnd() * 13) * (small ? .8 : 1.1), { far: true }); }
                if (small) {
                    mid += pine(at(.97), B.y(at(.97)) + 5, side < 0 ? 62 : 50, { trim: side < 0 });
                    mid += pine(at(.84), B.y(at(.84)) + 5, 33);
                } else {
                    mid += pine(at(.985), B.y(at(.985)) + 7, 96 * k);
                    mid += pine(at(.905), B.y(at(.905)) + 7, 66 * k);
                    mid += pine(at(.68), B.y(at(.68)) + 5, 40 * k);
                    if (side < 0) mid += pine(at(.81), B.y(at(.81)) + 8, 104 * k, { trim: true });
                }
            }
            chimney = small ? null : { x: half + .80 * half + 17 * .98 * k, y: B.y(half + .80 * half) + 5 - 56 * .98 * k, k: .98 * k };
            if (!small) mid += cabin(half + .80 * half, B.y(half + .80 * half) + 5, .98 * k);
            const snow = dark ? ['#7f9fc4', '#33475f'] : ['#ffffff', '#d5e5f4'];
            return `<defs>
<linearGradient id="holPine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7a5c"/><stop offset="1" stop-color="#0e3a2c"/></linearGradient>
<linearGradient id="holPineFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b7f97"/><stop offset="1" stop-color="#2d5d7a"/></linearGradient>
<linearGradient id="holSnowOn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe2f5"/></linearGradient>
<radialGradient id="holStarGlow"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd05a" stop-opacity=".4"/><stop offset="1" stop-color="#ffd05a" stop-opacity="0"/></radialGradient>
<radialGradient id="holWarm"><stop offset="0" stop-color="#ffca6a" stop-opacity=".75"/><stop offset="1" stop-color="#ffca6a" stop-opacity="0"/></radialGradient>
<linearGradient id="holHillA" gradientUnits="userSpaceOnUse" x1="0" y1="${VH - 60}" x2="0" y2="${H}"><stop offset="0" stop-color="${dark ? '#4a6c93' : '#a9c8e4'}"/><stop offset="1" stop-color="${dark ? '#24384f' : '#cfe0f0'}"/></linearGradient>
<linearGradient id="holHillB" gradientUnits="userSpaceOnUse" x1="0" y1="${VH - 40}" x2="0" y2="${H}"><stop offset="0" stop-color="${dark ? '#6687ad' : '#e3effa'}"/><stop offset="1" stop-color="${dark ? '#24364b' : '#d3e3f2'}"/></linearGradient>
<linearGradient id="holHillC" gradientUnits="userSpaceOnUse" x1="0" y1="${VH - 14}" x2="0" y2="${H}"><stop offset="0" stop-color="${snow[0]}"/><stop offset=".45" stop-color="${snow[1]}"/><stop offset="1" stop-color="${bg}"/></linearGradient></defs>
<path d="${A.d}" fill="url(#holHillA)"/>${back}<path d="${B.d}" fill="url(#holHillB)"/>${mid}<path d="${C.d}" fill="url(#holHillC)"/>${front}`;
        });
        const near = addCanvas({ res: 1 });                             // near snow and chimney smoke, over the trees
        // the string of lights, on top: their glow twinkles, the bulbs stay
        const shine = addCanvas({ tall: () => 70, res: 1 }), lights = addCanvas({ tall: () => 70 });

        // Snow settled along the top of the map's frame, with a few icicles.
        const wrap = document.querySelector('.map-wrap');
        if (wrap) {
            const cap = document.createElementNS(SVGNS, 'svg');
            cap.setAttribute('class', 'hol-snowcap'); cap.setAttribute('aria-hidden', 'true');
            wrap.appendChild(cap);
            builders.push(() => {
                const w = wrap.clientWidth, rnd = seeded(7);
                const topY = [], n = Math.max(6, Math.round(w / 74));
                for (let i = 0; i <= n; i++) topY.push(i === 0 || i === n ? 15 : 2 + rnd() * 6.5);
                const step = (w - 18) / n;
                let d = `M9,17`, prev = [9, 17];
                topY.forEach((y, i) => { const x = 9 + i * step; if (i) d += ` C${f1(prev[0] + step * .5)},${f1(prev[1])} ${f1(x - step * .5)},${f1(y)} ${f1(x)},${f1(y)}`; else d = `M${x},${f1(y)}`; prev = [x, y]; });
                // the lower lip: shallow drips over the frame
                let x = w - 9, lip = ` Q${w - 4},19 ${w - 12},21`; x = w - 12;
                while (x > 34) { const s = 16 + rnd() * 34, dip = 2 + rnd() * 6; lip += ` Q${f1(x - s / 2)},${f1(19 + dip)} ${f1(Math.max(12, x - s))},${f1(17.5 + rnd() * 1.6)}`; x -= s; }
                lip += ` Q5,20 9,15Z`;
                let ice = '';
                for (let i = 0; i < Math.round(w / 118); i++) { const ix = 30 + rnd() * (w - 110), l = 7 + rnd() * 11; ice += `<path d="M${f1(ix - 2.1)},18 L${f1(ix)},${f1(19 + l)} L${f1(ix + 2.1)},18Z" fill="url(#holIce)"/>`; }
                cap.setAttribute('viewBox', `0 0 ${w} 40`); cap.setAttribute('preserveAspectRatio', 'none');
                cap.innerHTML = `<defs><linearGradient id="holCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark ? '#dbe8f6' : '#ffffff'}"/><stop offset=".6" stop-color="${dark ? '#b3c9e2' : '#f4f9fe'}"/><stop offset="1" stop-color="${dark ? '#86a3c4' : '#c3d9ee'}"/></linearGradient><linearGradient id="holIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#a9d4f5" stop-opacity=".55"/></linearGradient></defs>
<path d="${d}${lip}" transform="translate(0 3)" fill="#0b2a4a" opacity=".20"/>${ice}<path d="${d}${lip}" fill="url(#holCap)"/>`;
            });
        }

        // ---- sky: stars, moon, aurora (curtains of light)
        const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * .85, r: rand(.5, 1.5), p: rand(0, TAU), s: rand(.6, 2.2) }));
        const aur = document.createElement('canvas'); aur.width = 192; aur.height = 48;
        const ac = aur.getContext('2d'), soft = document.createElement('canvas'), sc = soft.getContext('2d');
        soft.width = 64; soft.height = 24;          // shrunk once more, so no column shows
        function drawAurora(t) {
            ac.clearRect(0, 0, 192, 48);
            ac.globalCompositeOperation = 'lighter';
            for (const [hue, y0, amp, sp, al] of [[158, 25, 6, .11, .55], [186, 18, 7, -.08, .36], [282, 13, 5, .06, .24]]) {
                for (let x = 0; x < 192; x += 4) {
                    const u = x / 192;
                    const y = y0 + Math.sin(u * 7 + t * sp * 5) * amp + Math.sin(u * 17 - t * sp * 7) * amp * .35;
                    const a = al * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(u * 23 + t * sp * 9 + Math.sin(u * 5 + t * .1) * 3), 1.6)) * Math.sin(Math.PI * u);
                    const h = 15 + 7 * Math.sin(u * 11 + t * sp * 4);
                    const g = ac.createLinearGradient(0, y - h, 0, y + 5);
                    g.addColorStop(0, `hsla(${hue + 30},90%,65%,0)`); g.addColorStop(.72, `hsla(${hue},85%,62%,${a})`); g.addColorStop(1, `hsla(${hue},85%,70%,0)`);
                    ac.fillStyle = g; ac.fillRect(x, y - h, 4, h + 5);
                }
            }
            ac.globalCompositeOperation = 'source-over';
        }
        const halo = glowSprite('rgba(255,240,205,.55)', 256, .12), moonC = document.createElement('canvas');
        moonC.width = moonC.height = 256;
        {
            const m = moonC.getContext('2d'), g = m.createRadialGradient(100, 92, 10, 128, 128, 126);
            g.addColorStop(0, '#fffdf3'); g.addColorStop(.62, '#fdf0cc'); g.addColorStop(1, '#e8cd95');
            m.fillStyle = g; m.beginPath(); m.arc(128, 128, 124, 0, TAU); m.fill(); m.clip();
            for (const [x, y, r, a] of [[88, 88, 40, .13], [128, 66, 26, .10], [160, 104, 34, .10], [112, 128, 24, .08], [150, 178, 30, .09], [66, 140, 20, .07], [196, 138, 12, .08]]) {
                // soft-edged seas rather than hard craters
                const sea = m.createRadialGradient(x, y, r * .25, x, y, r);
                sea.addColorStop(0, `rgba(168,136,88,${a * 1.7})`); sea.addColorStop(.7, `rgba(168,136,88,${a})`); sea.addColorStop(1, 'rgba(168,136,88,0)');
                m.fillStyle = sea; m.beginPath(); m.ellipse(x, y, r, r * .82, .4, 0, TAU); m.fill();
            }
        }
        const moonAt = () => W < 600 ? { x: W - 30, y: VH - 72, r: 15 } : { x: W * .885 - 10, y: VH * .37, r: clamp(W * .03, 28, 42) };
        builders.push(() => {
            glow.style.cssText = `width:${W}px;height:${Math.round(VH * .98)}px;top:${Math.round(-VH * .06)}px`;
            const m = moonAt(), R = m.r * 3.2, c = moonEl.getContext('2d');
            moonEl.width = moonEl.height = Math.round(R * 2 * dpr);
            moonEl.style.cssText = `width:${R * 2}px;height:${R * 2}px;left:${m.x - R}px;top:${m.y - R}px`;
            c.scale(dpr, dpr); c.imageSmoothingQuality = 'high'; c.drawImage(halo, 0, 0, R * 2, R * 2); c.drawImage(moonC, R - m.r, R - m.r, m.r * 2, m.r * 2);
        });
        function drawGlow(t) {
            drawAurora(t);
            sc.clearRect(0, 0, 64, 24); sc.imageSmoothingQuality = 'high'; sc.drawImage(aur, 0, 0, 64, 24);
            gc.clearRect(0, 0, 192, 72); gc.imageSmoothingQuality = 'high'; gc.drawImage(soft, 0, 0, 192, 72);
        }
        function drawStars(t) {
            sky.clearRect(0, 0, W, H);
            sky.fillStyle = '#fff';
            for (const s of stars) {
                sky.globalAlpha = .25 + .7 * Math.pow(.5 + .5 * Math.sin(s.p + t * s.s), 2);
                const x = s.x * W, y = 26 + s.y * (VH - 40);
                // none among the words, where they read as punctuation
                if (title && Math.abs(x - title.cx) < title.rx + 14 && Math.abs(y - title.cy) < title.ry + 6) continue;
                sky.beginPath(); sky.arc(x, y, s.r * .8, 0, TAU); sky.fill();
            }
        }

        // ---- string lights: a warm back strand and a coloured front one
        const COLORS = ['#ff4d5e', '#ffc94d', '#37dd92', '#45c8ff', '#ff86c8'];
        const glows = COLORS.map(c => glowSprite(rgba(c, .9), 64, 0)), warm = glowSprite('rgba(255,206,120,.95)', 48, .06);
        let bulbs = [], minis = [], wires = [];
        builders.push(() => {
            bulbs = []; minis = []; wires = [];
            const strand = (n, y, sag, each, out) => {
                const sw = W / n; let p = '';
                for (let k = 0; k < n; k++) {
                    const s = sag * (k % 2 ? 1 : .82), x0 = k * sw;
                    p += `M${x0},${y} Q${x0 + sw / 2},${y + s * 2} ${x0 + sw},${y} `;
                    for (let j = 0; j < each; j++) {
                        const t = (j + .5) / each;
                        const tan = Math.atan2(s * 4 * (1 - 2 * t), sw);
                        out.push({ x: x0 + sw * t, y: y + 4 * t * (1 - t) * s, a: tan * .7, p: rand(0, TAU), s: rand(.9, 2.2) });
                    }
                }
                wires.push(new Path2D(p));
            };
            const n = Math.max(3, Math.round(W / 170));
            strand(Math.max(2, n - 1), -3, 8, Math.round(W / (n - 1) / 17), minis);
            strand(n, 0, 15, W < 600 ? 4 : 5, bulbs);
        });
        builders.push(() => {
            const c = lights;
            c.clearRect(0, 0, W, 70);
            c.strokeStyle = 'rgba(9,34,30,.55)'; c.lineWidth = 1; c.stroke(wires[0]);
            c.strokeStyle = '#0c3327'; c.lineWidth = 2; c.stroke(wires[1]);
            bulbs.forEach((b, i) => {
                c.save(); c.translate(b.x, b.y); c.rotate(b.a);
                c.fillStyle = '#1c5a43'; c.fillRect(-2.3, -.5, 4.6, 4.6);
                c.fillStyle = COLORS[i % COLORS.length];
                c.beginPath(); c.moveTo(-2, 3.4); c.bezierCurveTo(-6, 6.4, -5.2, 12.6, 0, 17.2); c.bezierCurveTo(5.2, 12.6, 6, 6.4, 2, 3.4); c.closePath(); c.fill();
                c.globalAlpha = .55; c.fillStyle = '#fff';
                c.beginPath(); c.ellipse(-.4, 9, 2.1, 3.6, 0, 0, TAU); c.fill();
                c.globalAlpha = .8; c.beginPath(); c.ellipse(-2.1, 7.4, .8, 1.9, .3, 0, TAU); c.fill();
                c.restore();
            });
        });
        function drawLights(t) {
            const c = shine;
            c.clearRect(0, 0, W, 70);
            for (const b of minis) { c.globalAlpha = .45 + .5 * Math.pow(.5 + .5 * Math.sin(b.p + t * b.s), 2); c.drawImage(warm, b.x - 6, b.y - 4, 12, 12); }
            bulbs.forEach((b, i) => {
                c.globalAlpha = .28 + .72 * (.5 + .5 * Math.sin(b.p + t * b.s));
                c.drawImage(glows[i % COLORS.length], b.x - Math.sin(b.a) * 11 - 20, b.y + Math.cos(b.a) * 11 - 20, 40, 40);
            });
        }

        // ---- snow in three depths, drifting on a slow gusty wind
        const flake = glowSprite('rgba(255,255,255,.95)', 32, .35), blur = glowSprite('rgba(255,255,255,.55)', 64, .15);
        let flakes = [];
        builders.push(() => {
            const n = Math.round(clamp(W / 7.5, 48, 210));
            flakes = Array.from({ length: n }, (_, i) => {
                const z = i % 14 === 0 ? 2 : i % 4 === 0 ? 1 : 0;
                return { z, x: rand(0, W), y: rand(0, H), r: [rand(.8, 1.6), rand(1.7, 2.7), rand(4, 7)][z], v: [rand(11, 20), rand(24, 36), rand(40, 54)][z], p: rand(0, TAU), w: rand(.5, 1.3), a: [rand(.5, .85), rand(.8, 1), rand(.28, .45)][z] };
            });
        });
        function drawSnow(dt, t) {
            const wind = 9 * Math.sin(t * .13) + 7 * Math.sin(t * .37 + 1);
            near.clearRect(0, 0, W, H); far.clearRect(0, 0, W, H);
            if (chimney && !still) for (let i = 0; i < 4; i++) {
                const u = (t / 5 + i / 4) % 1, r = 6 * (.5 + 1.4 * u) * chimney.k;
                near.globalAlpha = .75 * Math.min(u * 4, (1 - u) / .75);
                near.drawImage(blur, chimney.x + 12 * u * chimney.k - r, chimney.y + (4 - 30 * u) * chimney.k - r, r * 2, r * 2);
            }
            for (const f of flakes) {
                const c = f.z ? near : far, k = [.6, 1, 1.5][f.z];
                f.y += f.v * dt / 1000; f.x += (wind * k + Math.sin(t * f.w + f.p) * 9 * k) * dt / 1000;
                if (f.y > H + 8) { f.y = -8; f.x = rand(0, W); }
                if (f.x > W + 9) f.x = -8; else if (f.x < -9) f.x = W + 8;
                c.globalAlpha = f.a * dim(f.x, f.y);
                c.drawImage(f.z === 2 ? blur : flake, f.x - f.r * 1.4, f.y - f.r * 1.4, f.r * 2.8, f.r * 2.8);
            }
        }

        // ---- the sleigh's flight: a long shallow arc past the moon. The gallop
        // is painted once, frame by frame, at the size it is shown.
        const FRAMES = 24, BOX = [-27, -54, 168, 178];          // left, top, width, height in drawing units
        let K = .66, sprites = {}, sleigh = null;
        builders.push(() => { K = W < 600 ? .38 : clamp(W / 2000, .56, .72); sprites = {}; sleigh = null; });
        const paint = (w, h, draw) => { const s = document.createElement('canvas'); s.width = Math.ceil(w * K * dpr); s.height = Math.ceil(h * K * dpr); const c = s.getContext('2d'); c.scale(K * dpr, K * dpr); draw(c); return s; };
        const deerSprite = (kind, i) => {
            const set = sprites[kind] = sprites[kind] || [];
            return set[i] = set[i] || paint(BOX[2], BOX[3], c => {
                c.translate(-BOX[0], -BOX[1]); drawDeer(c, i / FRAMES, kind === 'lead');
                if (kind === 'far') { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(12,34,70,.34)'; c.fillRect(-80, -80, 300, 300); }
            });
        };
        // [ahead of the sleigh, raised by, which, step offset]
        const TEAM = [[184, -11, 'far', .30], [168, 0, 'near', .20], [308, -11, 'far', .62], [292, 0, 'near', .52], [418, -4, 'lead', .85]];
        const teamLength = () => 640 * K;
        const lane = x => { const u = clamp(x / W, -.4, 1.4) - .62; return laneAbove() ? laneAbove() - 13 + 14 * u * u : VH * .57 + VH * .34 * u * u + 2; };
        const spot = (x, up = 0) => { const a = Math.atan2(lane(x + 6) - lane(x - 6), 12); return { x, y: lane(x) + up * K, a }; };
        const on = (p, x, y) => [p.x + (x * Math.cos(p.a) - y * Math.sin(p.a)) * K, p.y + (x * Math.sin(p.a) + y * Math.cos(p.a)) * K];
        // The leap runs through the team, leaders first. d: ahead of the sleigh.
        let leap = -9, team = null;
        const airborne = (p, d, t) => {
            const u = (t - leap - (418 - d) / 418 * .34) / .8;
            if (u > 0 && u < 1) { p.y -= 34 * K * Math.sin(Math.PI * u); p.a -= .3 * Math.cos(Math.PI * u) * Math.sin(Math.PI * u); }
            return p;
        };
        function placeTeam(x, t) {
            const seat = airborne(spot(x, Math.sin(t * 2.2) * 2.4), 0, t);
            const deer = TEAM.map(([d, up, kind, off]) => { const ph = (t / .92 + off) % 1; return { ...airborne(spot(x + d * K, up - Math.cos((ph - .05) * TAU) * 3), d, t), kind, ph }; });
            team = { seat, end: x + 520 * K };
            const put = (p, img, left, top, w, h) => { fx.save(); fx.translate(p.x, p.y); fx.rotate(p.a); fx.drawImage(img, left * K, top * K, w * K, h * K); fx.restore(); };
            const runner = deer.filter(d => d.kind !== 'far');
            deer.forEach(d => put(d, deerSprite(d.kind, Math.floor(d.ph * FRAMES) % FRAMES), BOX[0] - 56, BOX[1] - 58, BOX[2], BOX[3]));
            sleigh = sleigh || paint(146, 97, c => { c.translate(71, 51); drawSleigh(c); });
            put(seat, sleigh, -71, -51, 146, 97);
            // reins from the driver's hands to every collar
            fx.strokeStyle = 'rgba(255,221,150,.95)'; fx.lineWidth = Math.max(.8, 1.5 * K); fx.beginPath();
            let from = on(seat, 31, -9); fx.moveTo(...from);
            for (const d of runner) { const to = on(d, 32, -20), mid = on(d, -24, -13); fx.quadraticCurveTo((from[0] + mid[0]) / 2, Math.max(from[1], mid[1]) + 5 * K, ...mid); fx.quadraticCurveTo((mid[0] + to[0]) / 2, Math.max(mid[1], to[1]) + 3 * K, ...to); from = to; }
            fx.stroke();
            veil(fx, seat.x - 90 * K, 0, x + 560 * K, VH);
            return on(seat, -66, 34);
        }
        const dust = [], gold = glowSprite('rgba(255,226,150,.95)', 32, .12);
        let flight = -1.2;                               // seconds into the flight; negative: waiting
        const GAP = 6;
        function drawTeam(dt, t) {
            const travel = W + teamLength() + 60, secs = clamp(travel / 92, 8, 21);
            flight += dt / 1000;
            if (flight > secs) flight = -GAP;
            for (let i = dust.length - 1; i >= 0; i--) {
                const p = dust[i]; p.l -= p.d * dt / 1000;
                if (p.l <= 0) { dust.splice(i, 1); continue; }
                p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000;
                const s = p.r * (.7 + .6 * Math.abs(Math.sin(p.p + p.l * 9)));
                fx.globalAlpha = p.l * dim(p.x, p.y); fx.drawImage(gold, p.x - s * 1.6, p.y - s * 1.6, s * 3.2, s * 3.2);
            }
            fx.globalAlpha = 1;
            if (flight < 0) { team = null; return; }
            const [sx, sy] = placeTeam(-teamLength() + 60 * K + travel * flight / secs, t);
            for (let i = 0; i < 2; i++) if (Math.random() < dt / 13) dust.push({ x: sx + rand(-6, 40 * K), y: sy + rand(-8, 5), vx: rand(-16, 4), vy: rand(-5, 12), l: 1, d: rand(.35, .8), r: rand(1.4, 4.2) * (W < 600 ? .6 : 1), p: rand(0, TAU) });
        }

        let skyAge = 1e9, lightAge = 1e9, clock = 0, dusk = false;
        return {
            // clicking Santa: see "a small secret"
            hit: (x, y, near) => !!team && x > team.seat.x - 82 * K - near && x < team.end + near && Math.abs(y + 8 * K - lane(x)) < 56 * K + near,
            poke() {
                leap = clock;
                const [x, y] = on(team.seat, -20, 10);
                for (let i = 0; i < 46; i++) { const a = rand(0, TAU), v = rand(20, 120) * (W < 600 ? .6 : 1); dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, l: 1, d: rand(.6, 1.3), r: rand(1.6, 4.4) * (W < 600 ? .6 : 1), p: rand(0, TAU) }); }
            },
            head: () => team && on(team.seat, 14, -50),
            from: () => [on(team.seat, -30, -6), on(team.seat, -44, 0), on(team.seat, -16, -4)],
            step(dt, t) {
                // The snow and sleigh move every frame. The aurora and the
                // twinkling change slowly, so a few redraws a second are plenty.
                skyAge += dt; if (skyAge > 80) { skyAge = 0; (dusk = !dusk) ? drawGlow(t) : drawStars(t); }
                lightAge += dt; if (lightAge > 70) { drawLights(t); lightAge = 0; }
                clock = t;
                // nothing to clear or show between two flights
                if (team || dust.length || flight > -.1) fx.clearRect(0, 0, W, H);
                drawTeam(dt, t); drawSnow(dt, t);
            },
            still() {
                drawGlow(0); drawStars(0); fx.clearRect(0, 0, W, H);
                placeTeam(W < 600 ? W * .06 : W * .07, .2);
                drawSnow(0, 0); drawLights(1);
            }
        };
    }

    // ----------------------------------------------------------------- dragon
    // `hair` is the colour of the mane, fins and beard: deep, middle, tip.
    function makeDragon(hair) {
        const N = 190, STEP = 3.25;                       // body points and their spacing (× S)
        const pts = Array.from({ length: N }, () => ({ x: 0, y: 0, tx: 1, ty: 0, r: 0 }));
        const dragonLength = () => N * STEP * S;

        // The path it flies: long waves, plus a full loop on either side of the
        // title when there is room. Sampled at even steps of `gap` pixels.
        const gap = 2;
        let track = [];
        function layTrack() {
            art = null;
            const top = laneAbove();
            const raw = [], A = top ? 6 : Math.min(20 * S, VH * .12), mid = top ? top * .56 : VH * .55, lambda = W > 900 ? W * .333 : 300 * S, pad = 160 * S;
            const wave = x => mid + A * Math.cos((x - W / 2) / lambda * TAU);      // low behind the title's middle
            const loops = W > 900 ? [W / 2 - lambda, W / 2 + lambda] : [];         // where the wave is at its lowest
            const R = Math.min(VH * .235, 44 * S);
            for (let x = -pad - dragonLength(); x < W + pad + dragonLength(); x += 2) {
                raw.push([x, wave(x)]);
                if (loops.length && x >= loops[0]) {
                    const at = loops.shift(), y = wave(at);
                    for (let a = 0; a <= TAU; a += .03) raw.push([at + Math.sin(a) * R, y - R + Math.cos(a) * R]);
                }
            }
            track = [];
            let carry = 0;
            for (let i = 1; i < raw.length; i++) {
                const [ax, ay] = raw[i - 1], dx = raw[i][0] - ax, dy = raw[i][1] - ay, l = Math.hypot(dx, dy);
                while (carry < l) { track.push([ax + dx * carry / l, ay + dy * carry / l]); carry += gap; }
                carry -= l;
            }
        }
        let roar = 0;                                     // 0…1: how wide the mouth is open
        const along = d => { const i = clamp(d / gap, 0, track.length - 1.001), k = i | 0, u = i - k; return [track[k][0] + (track[k + 1][0] - track[k][0]) * u, track[k][1] + (track[k + 1][1] - track[k][1]) * u]; };

        function pose(d, t) {
            for (let i = 0; i < N; i++) {
                const p = pts[i], u = i / (N - 1);
                [p.x, p.y] = along(d - i * STEP * S);
                p.r = S * (u < .16 ? 9.2 + 3.6 * Math.sin(u / .16 * Math.PI / 2) : 1.3 + 11.5 * Math.pow(1 - (u - .16) / .84, .72));
            }
            for (let i = 0; i < N; i++) {
                const a = pts[Math.max(0, i - 2)], b = pts[Math.min(N - 1, i + 2)], l = Math.hypot(a.x - b.x, a.y - b.y) || 1;
                pts[i].tx = (a.x - b.x) / l; pts[i].ty = (a.y - b.y) / l;
            }
            // a ripple running down the body
            for (let i = 0; i < N; i++) {
                const p = pts[i], w = 3 * S * Math.sin(i * .105 - t * 3) * Math.min(1, i / 26);
                p.x += p.ty * w; p.y -= p.tx * w;
            }
        }

        // The skin, painted once as a strip and then wrapped along the body in
        // thin slices: that way thousands of shaded scales cost next to nothing.
        const PER = 68, SKIN = document.createElement('canvas');
        SKIN.width = PER * 3; SKIN.height = 132;
        {
            const c = SKIN.getContext('2d'); c.translate(0, 2);
            c.fillStyle = ramp(c, 0, 0, 0, 128, [[0, '#9a5209'], [.3, '#eaa92c'], [.62, '#d58d1c'], [1, '#a8620e']]); c.fillRect(0, 0, PER * 3, 128);
            // rows of overlapping scales, foreshortened towards the spine
            const rows = [[4, 15], [15, 21], [31, 25], [49, 26], [66, 25], [82, 22]];
            rows.forEach(([y, h], r) => {
                for (let x = PER * 3 + 34; x > -40; x -= PER / 3) {
                    const px = x + (r % 2 ? PER / 6 : 0), l = 27;
                    c.beginPath(); c.moveTo(px, y - h * .56);
                    c.bezierCurveTo(px + l * .62, y - h * .58, px + l, y - h * .24, px + l * 1.04, y);
                    c.bezierCurveTo(px + l, y + h * .24, px + l * .62, y + h * .58, px, y + h * .56); c.closePath();
                    c.fillStyle = ramp(c, px, 0, px + l, 0, [[0, '#a9630c'], [.45, '#eeb037'], [.82, '#ffe07a'], [1, '#fff3b8']]); c.fill();
                    c.strokeStyle = 'rgba(112,54,2,.72)'; c.lineWidth = 1.7; c.stroke();
                    c.strokeStyle = 'rgba(255,252,220,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + l * .56, y - h * .3); c.quadraticCurveTo(px + l * .84, y - h * .2, px + l * .88, y); c.stroke();
                }
            });
            // belly plates
            c.fillStyle = ramp(c, 0, 88, 0, 128, [[0, '#fff8dc'], [.5, '#ffe6a6'], [1, '#d79a45']]);
            c.fillRect(0, 90, PER * 3, 40);
            for (let x = -PER / 2; x < PER * 4; x += PER / 4) {
                c.strokeStyle = 'rgba(160,92,20,.75)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 90); c.quadraticCurveTo(x + 10, 110, x - 2, 130); c.stroke();
                c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 3, 92); c.quadraticCurveTo(x + 12.5, 110, x + 1.5, 126); c.stroke();
            }
            c.fillStyle = 'rgba(126,62,4,.55)'; c.fillRect(0, 88.5, PER * 3, 2.6);
            // round it off: shadow at both edges, light along the flank
            c.fillStyle = ramp(c, 0, 0, 0, 128, [[0, 'rgba(80,26,0,.72)'], [.12, 'rgba(90,34,0,.26)'], [.24, 'rgba(255,250,214,.16)'], [.36, 'rgba(255,253,228,.42)'], [.5, 'rgba(255,240,180,0)'], [.72, 'rgba(110,50,0,.12)'], [.88, 'rgba(110,50,0,.08)'], [1, 'rgba(84,30,0,.62)']]); c.fillRect(0, 0, PER * 3, 128);
            c.fillStyle = '#6a2f02'; c.fillRect(0, -2, PER * 3, 3.4); c.fillRect(0, 126.4, PER * 3, 4);
        }
        // one blade of the fin along its back
        const FIN = document.createElement('canvas'); FIN.width = 96; FIN.height = 80;
        {
            const c = FIN.getContext('2d');
            const blade = new Path2D('M94,80 C84,58 62,30 4,5 C22,28 30,52 34,80Z');
            c.fillStyle = ramp(c, 70, 80, 14, 8, [[0, hair[0]], [.5, hair[1]], [1, hair[2]]]); c.fill(blade);
            c.save(); c.clip(blade); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 2.4;
            for (const x of [48, 62, 76]) { c.beginPath(); c.moveTo(x, 80); c.quadraticCurveTo(x - 10, 44, 8, 6); c.stroke(); }
            c.restore(); c.strokeStyle = 'rgba(40,6,6,.5)'; c.lineWidth = 2.4; c.stroke(blade);
        }

        // Both, shrunk once to the size they are worn at, instead of again for
        // each of the 190 slices of every frame.
        const fit = (src, z) => {
            if (z >= 1) return src;
            const s = document.createElement('canvas'), c = s.getContext('2d');
            s.width = Math.ceil(src.width * z); s.height = Math.ceil(src.height * z);
            c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, s.width, s.height);
            return s;
        };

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

        // The mane, the face, the legs and so on sway too slowly to need painting
        // afresh every frame. Each is kept on a small canvas of its own that is
        // put in its exact place every frame and repainted in turn.
        const TURNS = [['mane'], ['face'], ['leg', 'tuft', 'pearl']];
        let turn = 0, due = [];
        // k: how big one unit of the drawing is. box: left, top, width, height.
        function kept(name, k, box, draw) {
            let s = art[name];
            if (s && !due.includes(name.replace(/\d/g, ''))) return s;
            const z = k * Math.min(dpr, 2) * 1.2;
            if (!s) { s = art[name] = document.createElement('canvas'); s.width = Math.ceil(box[2] * z); s.height = Math.ceil(box[3] * z); }
            const c = s.getContext('2d');
            c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s.width, s.height);
            c.setTransform(s.width / box[2], 0, 0, s.height / box[3], -box[0] * s.width / box[2], -box[1] * s.height / box[3]);
            c.lineJoin = c.lineCap = 'round'; draw(c);
            return s;
        }

        // a small auspicious cloud (xiangyun) for the dragon to ride on
        const CLOUDY = [-24, -13, 46, 21];
        function cloud(ctx, x, y, sc, flip) {
            ctx.save();
            ctx.translate(x, y); ctx.scale(flip ? -sc : sc, sc);
            ctx.drawImage(kept('cloud', S, CLOUDY, paintCloud), ...CLOUDY);
            ctx.restore();
        }
        function paintCloud(ctx) {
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
        }


        const place = (c, p, flipY = 1) => { c.translate(p.x, p.y); c.transform(p.tx, p.ty, -p.ty * flipY, p.tx * flipY, 0, 0); };

        // Drawn beside the body in its own axes: x forward, y towards the belly.
        const LEG = [-34, -8, 55, 44], FARLEG = [-27, -8, 55, 44];
        function leg(c, p, t, far, seed) {
            c.save(); place(c, p); const k = p.r / 11.5; c.scale(k, k);
            const box = far ? FARLEG : LEG;
            c.drawImage(kept('leg' + seed, k, box, c => paintLeg(c, t, far, seed)), ...box);
            c.restore();
        }
        function paintLeg(c, t, far, seed) {
            const sw = Math.sin(t * 2.6 + seed) * .22, x0 = far ? 7 : 0;
            const elbow = [x0 - 11 - sw * 12, 16 + sw * 4], wrist = [elbow[0] + 13 + sw * 5, elbow[1] + 7.5 - sw * 4], paw = [wrist[0] + 4.6, wrist[1] + 1.2];
            for (let i = 0; i < 4; i++) lock(c, elbow[0] + 1, elbow[1] - 2 + i, Math.PI - .5 + i * .3, 20 - Math.abs(i - 1.2) * 4, 3, Math.sin(t * 4 + i + seed) * 3, i % 2 ? hair[1] : hair[0]);
            taper(c, [[x0 + 1, 1.5, 15], [x0 - 5.6, 9.5, 13], [...elbow, 8], [elbow[0] + 7, elbow[1] + 4.6, 6], [...wrist, 5], [...paw, 6]], .6, .95);
            c.fillStyle = far ? '#a8660f' : ramp(c, x0, -8, x0, 28, [[0, '#ffe382'], [.4, '#f5b93a'], [1, '#d58d1c']]); c.fill();
            c.strokeStyle = '#6a2f02'; c.lineWidth = 1.1; c.stroke();
            if (!far) {
                c.strokeStyle = 'rgba(130,66,4,.6)'; c.lineWidth = .9; c.beginPath();
                for (const [x, y] of [[-1, 6], [-5.6, 7.4], [-3, 11.4], [-8, 13.4]]) { c.moveTo(x - 2.4, y - 1.6); c.quadraticCurveTo(x - 2.6, y + 1.8, x + 1.4, y + 1.8); }
                c.stroke();
                c.strokeStyle = 'rgba(255,248,214,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(elbow[0] + 4, elbow[1] + 1.4); c.lineTo(wrist[0] - 1, wrist[1] - 1.2); c.stroke();
            }
            for (const a of [-1.05, -.45, .15, .8]) {        // talons
                const dx = Math.cos(a), dy = Math.sin(a), bx = paw[0] + dx * 2.4, by = paw[1] + dy * 2.4;
                taper(c, [[bx, by, 3.6], [bx + dx * 3.6, by + dy * 3.6 - .6, 3], [bx + dx * 6.6 + 1, by + dy * 6.6 + 1.6, .6]], .2);
                c.fillStyle = far ? '#d9c48e' : '#fffbe8'; c.fill(); c.strokeStyle = '#5a2a04'; c.lineWidth = .8; c.stroke();
            }
            c.fillStyle = far ? '#a8660f' : '#f6bf42'; c.beginPath(); c.arc(paw[0], paw[1], 3.1, 0, TAU); c.fill(); c.strokeStyle = '#6a2f02'; c.lineWidth = .9; c.stroke();
        }

        const horn = far => {
            const main = [[1, -15, 5.6], [-8, -24, 5], [-20, -30, 4], [-33, -31, 2.8], [-43, -37, .9]], tines = [[[-13, -27, 4], [-17, -36, 3], [-15, -44, .8]], [[-25, -31, 3.2], [-31, -24, 2.2], [-39, -22.5, .7]]];
            return c => {
                c.save(); if (far) c.translate(8, -1.5);
                for (const [grow, fill] of [[1.9, '#5b2a04'], [0, far ? '#c39a58' : ramp(c, 0, -14, -42, -36, [[0, '#c4822a'], [.4, '#f2cf86'], [1, '#fffbe6']])]]) {
                    c.fillStyle = fill; for (const P of [main, ...tines]) { taper(c, P.map(([x, y, w]) => [x, y, w + grow]), .5); c.fill(); }
                }
                c.strokeStyle = 'rgba(120,66,10,.55)'; c.lineWidth = .9; c.beginPath();
                for (const [x, y, a] of [[-4, -20, .9], [-7.6, -23, .85], [-11.4, -26, .7]]) { const dx = Math.sin(a) * 2.6, dy = Math.cos(a) * 2.6; c.moveTo(x - dx, y + dy); c.quadraticCurveTo(x - 1.4, y - 1, x + dx, y - dy); }
                c.stroke(); c.restore();
            };
        };
        const farHorn = horn(true), nearHorn = horn(false);
        const UPPER = new Path2D('M-6,8 C-12,0 -11,-12 -3,-17 C3,-21 12,-21.4 18,-18 C22,-15.6 23,-12.4 27,-11.8 C32,-11 36,-13.4 41,-17 C47,-21 56,-18.6 57.4,-11.4 C58.4,-6.4 55.6,-3.6 51.6,-3.4 C48.4,-3.2 47.4,-.6 44,-.2 C37,.8 32,-1.8 25,.8 C18,3.4 13,8.8 6,10 C1.4,11 -3,10.6 -6,8Z');
        const LOWER = new Path2D('M-1,6 C8,8.6 17,5.6 25,5.4 C32,5.2 37.6,7 42,5 C45.6,3.6 47.4,7 45.4,10 C41,15.6 30,16.4 20,16.8 C11,17.2 2,15.6 -3,11Z');

        // The parts of the head that never change are painted once per size.
        const ART = [-62, -56, 132, 78];
        let art = null;
        const bake = draw => {
            const s = document.createElement('canvas'), z = S * 1.12 * dpr * 1.3;
            s.width = Math.ceil(ART[2] * z); s.height = Math.ceil(ART[3] * z);
            const c = s.getContext('2d'); c.scale(z, z); c.translate(-ART[0], -ART[1]);
            c.lineJoin = c.lineCap = 'round'; draw(c);
            return s;
        };
        function paintSkull(c) {
            // skull
            c.fillStyle = ramp(c, 10, -21, 14, 11, [[0, '#ffe37e'], [.38, '#f7bd3c'], [.72, '#dd941f'], [1, '#a8620e']]); c.fill(UPPER);
            c.save(); c.clip(UPPER);
            const blob = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
            blob(10, -19, 13, 'rgba(255,253,225,.75)'); blob(47, -17, 10, 'rgba(255,253,225,.8)'); blob(30, -4, 11, 'rgba(120,56,2,.28)'); blob(-6, 2, 14, 'rgba(96,40,0,.42)'); blob(20, -7, 9, 'rgba(120,56,2,.4)');
            c.strokeStyle = 'rgba(130,66,4,.5)'; c.lineWidth = .9; c.beginPath();       // small scales on cheek, folds on the snout
            for (const [x, y] of [[-3, -8], [2, -5], [-4, -2], [1.6, 1], [-2.4, 4.4], [5.6, 4.6], [6.4, -1]]) { c.moveTo(x + 2.4, y - 2.6); c.quadraticCurveTo(x - 2.4, y, x + 2.4, y + 2.6); }
            for (const x of [31, 34.6, 38.2]) { c.moveTo(x, -15); c.quadraticCurveTo(x + 2.4, -10.6, x + .6, -6.6); }
            c.stroke();
            c.strokeStyle = '#fff0b8'; c.lineWidth = 3; c.stroke(new Path2D('M8,9.4 C15,8 19,2.6 26,-.2 C33,-2.8 38,-.4 44,-1.4 C47.4,-1.8 48.6,-4.4 52,-4.6'));      // pale lip
            c.restore();
            c.strokeStyle = '#6a2f02'; c.lineWidth = 1.4; c.stroke(UPPER);
            // nostril with its curl
            c.fillStyle = '#5a1604'; c.beginPath(); c.ellipse(51.8, -10.4, 2.7, 1.9, -.5, 0, TAU); c.fill();
            c.strokeStyle = '#7d3d05'; c.lineWidth = 1.3; c.stroke(new Path2D('M46.4,-6.6 C43.4,-10.6 46.4,-16 51,-15.4 C55,-15 56.4,-11 54.4,-8.2'));
            // eye under a heavy brow
            c.fillStyle = '#3a0f04'; c.beginPath(); c.ellipse(17.6, -8.6, 6.6, 5.2, -.1, 0, TAU); c.fill();
            c.fillStyle = '#fffdf2'; c.beginPath(); c.ellipse(17.9, -8.5, 5.6, 4.3, -.1, 0, TAU); c.fill();
            { const g = c.createRadialGradient(19, -9, .3, 19, -8.6, 3.9); g.addColorStop(0, '#ffef8a'); g.addColorStop(.55, '#ff9d1c'); g.addColorStop(1, '#b32706'); c.fillStyle = g; c.beginPath(); c.arc(19, -8.6, 3.8, 0, TAU); c.fill(); }
            c.fillStyle = '#160a04'; c.beginPath(); c.ellipse(19.4, -8.6, 1.35, 3.1, 0, 0, TAU); c.fill();
            c.fillStyle = '#fff'; c.beginPath(); c.arc(20.7, -10.3, 1.15, 0, TAU); c.arc(17.8, -6.8, .6, 0, TAU); c.fill();
        }
        function paintHorn(c) {
            // ear, near horn
            c.fillStyle = '#e09a24'; const ear = new Path2D('M-2,-13 C-9,-14.4 -17,-13 -22,-8 C-15,-5.6 -8,-6 -2.4,-8.6Z'); c.fill(ear); c.strokeStyle = '#6a2f02'; c.lineWidth = 1.1; c.stroke(ear);
            c.fillStyle = '#ff9d7a'; c.fill(new Path2D('M-5,-11.6 C-10,-12 -14.6,-11 -18,-8.4 C-13,-7.4 -8,-7.6 -5,-9.2Z'));
            nearHorn(c);
        }

        const MANE = [-55, -49, 69, 85], FACE = [-46, -47, 122, 93];
        function head(c, p, t) {
            c.save(); place(c, p); const k = S * 1.12; c.scale(k, k); c.translate(3, 2);
            const sway = i => Math.sin(t * 2.5 - i * .75);
            c.drawImage(kept('mane', k, MANE, c => paintMane(c, sway)), ...MANE);
            c.drawImage(kept('face', k, FACE, c => paintFace(c, t, sway)), ...FACE);
            c.restore();
        }
        function paintMane(c, sway) {
            // mane: three layers streaming back over the neck
            [[13, 50, 6.6, hair[0], 0], [11, 40, 5.2, hair[1], .5], [8, 27, 3.6, hair[2], 1]].forEach(([n, len, wid, col, o]) => {
                for (let i = 0; i < n; i++) {
                    const u = i / (n - 1), y = -17 + u * 27, a = Math.PI + .5 - u * .98 + sway(i + o) * .05;
                    lock(c, 2 - Math.sin(u * Math.PI) * 5, y, a, len * (.72 + .28 * Math.sin(u * Math.PI)) * (i % 2 ? .86 : 1), wid * (1 - .25 * Math.abs(u - .5)), sway(i + o) * 6, col);
                }
            });
            c.drawImage(art.far, ...ART);
        }
        function paintFace(c, t, sway) {
            // lower jaw, opening and closing slowly
            const open = .20 + Math.sin(t * 1.15) * .07 + roar * .3;
            c.fillStyle = '#5e0610'; c.beginPath(); c.moveTo(0, 6); c.lineTo(44, -2); c.lineTo(41, 13); c.lineTo(2, 13); c.fill();
            c.save(); c.translate(3, 7); c.rotate(open); c.translate(-3, -7);
            for (let i = 0; i < 5; i++) lock(c, 34 - i * 6.4, 14.4, 2.3 + i * .12, 17 - i * 1.2, 3.1, sway(i) * 4, i % 2 ? hair[2] : hair[1]);      // beard
            const tip = Math.sin(t * 2.3) * 2.4;
            taper(c, [[8, 6.6, 6], [22, 3.6, 5.4], [34, 3, 4.2], [43, .6 + tip * .4, 3], [49, -3 + tip, .8]]); c.fillStyle = '#ff5d74'; c.fill(); c.strokeStyle = '#a3142a'; c.lineWidth = .8; c.stroke();
            c.fillStyle = '#fffdf0'; c.strokeStyle = 'rgba(90,42,4,.7)'; c.lineWidth = .7;
            for (const [x, h] of [[18, 3], [23, 3.2], [28, 3.4], [33.4, 3.8], [40, 7.6]]) { c.beginPath(); c.moveTo(x - 2, 6.6); c.quadraticCurveTo(x - .6, 6 - h * .5, x + .4, 6 - h); c.quadraticCurveTo(x + 1.6, 6 - h * .3, x + 2, 6.6); c.fill(); c.stroke(); }
            c.fillStyle = ramp(c, 0, 3, 0, 17, [[0, '#ffdc6e'], [.5, '#f0ae30'], [1, '#a8620e']]); c.fill(LOWER); c.strokeStyle = '#6a2f02'; c.lineWidth = 1.3; c.stroke(LOWER);
            c.strokeStyle = 'rgba(255,248,214,.8)'; c.lineWidth = 1.4; c.stroke(new Path2D('M12,9 C22,7.6 34,9.4 42,7.4'));
            c.restore();
            // upper teeth behind the lip, fangs in front
            c.fillStyle = '#fffdf0'; c.strokeStyle = 'rgba(90,42,4,.7)'; c.lineWidth = .7;
            for (const [x, y, h] of [[22, 1, 3.6], [27, -.4, 3.8], [32, -1, 4], [37, -1, 4.2], [45.4, -2.4, 10]]) { c.beginPath(); c.moveTo(x - 2.1, y); c.quadraticCurveTo(x - 1.2, y + h * .6, x - .4, y + h); c.quadraticCurveTo(x + 1.8, y + h * .4, x + 2.1, y - .4); c.fill(); c.stroke(); }
            // fan of fins behind the cheek
            for (let i = 0; i < 6; i++) { const a = Math.PI + .62 - i * .3 + sway(i) * .03; taper(c, [[-1, 1.5, 6], [-1 + Math.cos(a) * 10, 1.5 - Math.sin(a) * -10, 5], [-1 + Math.cos(a) * (23 - Math.abs(i - 2.5) * 2), 1.5 + Math.sin(a) * (23 - Math.abs(i - 2.5) * 2), .8]]); c.fillStyle = i % 2 ? hair[1] : hair[2]; c.fill(); c.strokeStyle = 'rgba(60,10,6,.45)'; c.lineWidth = .8; c.stroke(); }
            c.drawImage(art.skull, ...ART);
            for (const [a, l, w, col] of [[2.62, 25, 4.2, hair[0]], [2.86, 22, 3.6, hair[1]], [3.1, 17, 2.6, hair[2]]]) lock(c, 24, -12.4, -a, l, w, -3 + sway(a) * 1.2, col);
            c.drawImage(art.horn, ...ART);
            // whiskers: one curls up ahead of the nose, the other trails under the jaw
            const whisker = (P, sw) => {
                const Q = [], n = 16;
                for (let i = 0; i <= n; i++) {
                    const u = i / n, x = u * (P.length - 1), j = Math.min(P.length - 2, x | 0), v = x - j;
                    const at = d => { const p0 = P[Math.max(0, j - 1)][d], p1 = P[j][d], p2 = P[j + 1][d], p3 = P[Math.min(P.length - 1, j + 2)][d]; return .5 * (2 * p1 + (p2 - p0) * v + (2 * p0 - 5 * p1 + 4 * p2 - p3) * v * v + (3 * p1 - p0 - 3 * p2 + p3) * v * v * v); };
                    Q.push([at(0) + Math.sin(t * 2.4 - u * 5) * sw[0] * u, at(1) + Math.sin(t * 2.4 - u * 5 + 1) * sw[1] * u, 2.7 * (1 - u) + .5]);
                }
                taper(c, Q.map(([x, y, w]) => [x, y, w + 1.5])); c.fillStyle = 'rgba(106,47,2,.75)'; c.fill();
                taper(c, Q); c.fillStyle = '#ffeaa0'; c.fill();
            };
            whisker([[54.6, -9], [63, -9.6], [70, -17], [69, -27], [60, -32], [55, -27]], [2.4, 2]);
            whisker([[49, -3], [54, 6], [48, 19], [32, 26], [14, 27], [-4, 34], [-24, 32], [-40, 38]], [2.4, 4.6]);
        }

        function pearl(c, p, t) {
            const x = p.x + p.tx * 88 * S, y = clamp(p.y + p.ty * 88 * S + Math.sin(t * 2.2) * 5 * S, 14 * S, VH);
            c.drawImage(kept('pearl', S, PEARL, c => paintPearl(c, t)), x - 30 * S, y - 30 * S, 60 * S, 60 * S);
        }
        const PEARL = [-30, -30, 60, 60];
        function paintPearl(c, t) {
            const R = 7.4, g = c.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(255,250,230,.95)'); g.addColorStop(.25, 'rgba(255,222,140,.7)'); g.addColorStop(.6, 'rgba(255,160,70,.2)'); g.addColorStop(1, 'rgba(255,120,40,0)');
            c.fillStyle = g; c.fillRect(...PEARL);
            for (let i = 0; i < 7; i++) { const a = t * 1.5 + i * TAU / 7; flame(c, Math.cos(a) * R * .8, Math.sin(a) * R * .8, a + .7, 13, 2.8, t * 5 + i, 'rgba(255,184,70,.85)', 'rgba(255,90,40,0)'); }
            const o = c.createRadialGradient(-R * .35, -R * .4, 0, 0, 0, R); o.addColorStop(0, '#ffffff'); o.addColorStop(.55, '#ffefc2'); o.addColorStop(1, '#f0b04a');
            c.fillStyle = o; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        }

        const TUFT = [-5, -20, 41, 40];
        // d: how far the head has travelled along the track
        function drawDragon(c, d, t) {
            pose(d, t);
            due = TURNS[turn++ % 3];
            const seen = p => p.x > -90 * S && p.x < W + 90 * S;
            const girth = Math.max(...pts.map(p => p.r)), z = Math.min(dpr, 2) * 1.15;
            art = art || { far: bake(farHorn), skull: bake(paintSkull), horn: bake(paintHorn), skin: fit(SKIN, girth * 2.06 * z / 132), fin: fit(FIN, (girth * 1.05 + 3.6 * S) * 1.12 * z / 80) };
            // tail tuft
            const e = pts[N - 1];
            if (seen(e)) {
                c.save(); c.translate(e.x + e.tx * 3 * S, e.y + e.ty * 3 * S); c.rotate(Math.atan2(-e.ty, -e.tx)); c.scale(S, S);
                c.drawImage(kept('tuft', S, TUFT, c => { for (let i = 0; i < 9; i++) { const u = i / 8 - .5; lock(c, 0, 0, u * 1.5, 34 - Math.abs(u) * 30, 3.5, Math.sin(t * 3 + i * .8) * 6, hair[i % 3]); } }), ...TUFT);
                c.restore();
            }
            // from tail to head, so nearer coils cover farther ones
            const FAR = [150, 62], NEAR = [140, 52], CLOUD = [[126, .92, false], [38, .74, true]];
            let skin = 0;
            const q = art.skin.width / SKIN.width, tallest = art.skin.height;
            // one slice of skin, n points long
            const slice = (i, skin, n) => {
                const p = pts[i], wide = STEP * S * (n + .9);
                c.save(); place(c, p);
                // the strip runs from head to tail, the slice's x axis the other way
                c.scale(-1, 1);
                c.drawImage(art.skin, (PER - skin + PER * .5) * q, 0, Math.min(PER, wide / p.r * 64) * q, tallest, -wide / 2, -p.r * 1.03, wide, p.r * 2.06);
                c.restore();
            };
            const skins = [0, 0, 0];
            for (let i = N - 1; i >= 0; i--) {
                const p = pts[i];
                skins[i % 3] = skin = (skin + STEP * S / p.r * 64) % PER;
                if (seen(p)) {
                    if (FAR.includes(i)) leg(c, p, t, true, i);
                    if (i % 6 === 0 && i > 5 && i < N - 6) {
                        const h = (p.r * 1.05 + 3.6 * S) * (i % 12 ? .8 : 1.12), w = h * 1.25;
                        c.save(); place(c, p); c.drawImage(art.fin, -w * .62, -p.r * .82 - h, w, h * 1.06); c.restore();
                    }
                }
                // three points at a time; where the body runs straight and even,
                // one slice covers all three
                if (i % 3 === 0) {
                    const e = pts[Math.min(N - 1, i + 2)];
                    if (i + 2 < N && p.tx * e.tx + p.ty * e.ty > .997 && Math.abs(p.r - e.r) < .5) { if (seen(pts[i + 1])) slice(i + 1, skins[1], 3); }
                    else for (let j = 2; j >= 0; j--) if (i + j < N && seen(pts[i + j])) slice(i + j, skins[j], 1);
                }
                if (!seen(p)) continue;
                const k = NEAR.indexOf(i + 6); if (k >= 0) leg(c, pts[NEAR[k]], t, false, i);
                for (const [j, z, f] of CLOUD) if (i === j) cloud(c, p.x - p.ty * p.r * 1.1, p.y + p.tx * p.r * 1.1 + 5 * S + Math.sin(t * 1.4 + j) * 2 * S, z * S, f);
            }
            if (seen(pts[0])) { pearl(c, pts[0], t); head(c, pts[0], t); }
        }
        // where along the track the head is when it last passes x
        const headAt = x => { let i = track.length - 1; while (i > 0 && track[i][0] > x) i--; return i * gap; };
        // is (x, y) on the dragon, its head or the pearl?
        const hit = (x, y, near) => {
            const h = pts[0];
            for (let i = 0; i < N; i += 3) if (Math.hypot(pts[i].x - x, pts[i].y - y) < pts[i].r + near) return true;
            return [26, 88].some(d => Math.hypot(h.x + h.tx * d * S - x, h.y + h.ty * d * S - y) < 30 * S + near);
        };
        return { layTrack, drawDragon, dragonLength, headAt, trackLength: () => track.length * gap, hit, pts, setRoar: v => { roar = v; } };
    }

    // ------------------------------------------------------------ a small secret
    // Click Santa and his team leaps, and presents float down to the snow on
    // the map. The dragon breathes fire and dashes off, dropping boarding passes
    // (New Year) or red envelopes (Lunar New Year). What lands can be opened:
    // inside is a place from the map, and clicking that flies there.
    //
    // scene.hit(x, y, near)  is this point on Santa or the dragon?
    // scene.poke()           react to being clicked
    // scene.head()           where the speech bubble goes, or a falsy value
    // scene.from()           three points things fall from
    function smallSecret(scene) {
        const { cry, note, art, chute } = {
            christmas: { cry: 'Ho ho ho!', note: 'From Santa', art: present, chute: true },
            newyear: { cry: 'Roar!', note: 'Next stop?', art: boardingPass },
            lunar: { cry: '恭喜发财！', note: 'Lucky stop', art: redEnvelope }
        }[season];
        const EASE = 'cubic-bezier(.22,.8,.26,1)', SPRING = 'cubic-bezier(.3,1.5,.5,1)';
        const landed = [], spots = [];          // on the ground, oldest first, and where
        let box = null, bubble = null, card = null, last = -1e4, seed = 0, deck = [];

        // drawn standing on (0, 0)
        function present(i) {
            const [a, b, r] = [['#ff5b67', '#b3172b', '#ffe08a'], ['#46d58d', '#168a55', '#fff'], ['#5cc6ff', '#1f7fc4', '#ffe08a']][i % 3], id = 'holGift' + i;
            return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<g class="chute"><path d="M-10,-19 L-21,-46 M10,-19 L21,-46 M-4,-20 L-7,-47 M4,-20 L7,-47" stroke="#fff" stroke-width=".9" opacity=".8" fill="none"/><path d="M-22,-45 C-23,-70 23,-70 22,-45 Q14.6,-50 7.4,-46 Q0,-50 -7.4,-46 Q-14.6,-50 -22,-45Z" fill="#fff"/><path d="M-7.4,-46 C-9,-58 -4,-64 0,-64 C4,-64 9,-58 7.4,-46 Q0,-50 -7.4,-46Z" fill="${a}"/><path d="M-22,-45 C-23,-70 23,-70 22,-45" fill="none" stroke="${b}" stroke-opacity=".35" stroke-width=".8"/></g>
<rect x="-11" y="-16" width="22" height="16" rx="1.6" fill="url(#${id})"/><rect x="-12.6" y="-20" width="25.2" height="6" rx="1.4" fill="${a}" stroke="${b}" stroke-width=".5"/><path d="M-2.2,-20 h4.4 V0 h-4.4z" fill="${r}"/><path d="M0,-20 C-3,-29 -12,-27 -9,-22.4 C-7.4,-20 -3,-20 0,-20 C3,-20 7.4,-20 9,-22.4 C12,-27 3,-29 0,-20Z" fill="none" stroke="${r}" stroke-width="2.2" stroke-linejoin="round"/>`;
        }
        function boardingPass() {
            return `<g transform="rotate(-8)"><path d="M-20,-23 h40 v7.6 a3,3 0 0 0 0,6 V-2 h-40 V-9.4 a3,3 0 0 0 0,-6z" fill="#fff8e6" stroke="#d9b35c" stroke-width=".9"/><path d="M-20,-23 h40 v5 h-40z" fill="#6b3fa0"/><path d="M9,-16.6 V-3" stroke="#c9a75a" stroke-width=".9" stroke-dasharray="1.6 1.6"/><path d="M-9.6,-14.4 l2.2,0 l3.4,4 h4 a1.3,1.3 0 0 1 0,2.6 h-4 l-3.4,4 h-2.2 l1.7,-4 h-3 l-1.3,1.7 h-1.5 l.9,-3 l-.9,-3 h1.5 l1.3,1.7 h3z" fill="#6b3fa0"/><path d="M12,-14 v9 M14,-14 v9 M15.4,-14 v9 M17.4,-14 v9" stroke="#3d2466" stroke-width=".9"/></g>`;
        }
        function redEnvelope() {
            return `<g transform="rotate(-7)"><rect x="-11.5" y="-33" width="23" height="33" rx="2" fill="#e2242c"/><path d="M-11.5,-31 a2,2 0 0 1 2,-2 h19 a2,2 0 0 1 2,2 v4 Q0,-15 -11.5,-27z" fill="#f4474a"/><path d="M-11.5,-27 Q0,-15 11.5,-27" fill="none" stroke="#ffd76f" stroke-width="1"/><rect x="-11.5" y="-33" width="23" height="33" rx="2" fill="none" stroke="#ffd76f" stroke-width="1"/><circle cx="0" cy="-14" r="6.2" fill="#ffd76f"/><text x="0" y="-10.8" text-anchor="middle" font-size="9" font-weight="700" fill="#c2141f" font-family="'Songti SC','STSong','SimSun','Noto Serif CJK SC',serif">福</text></g>`;
        }

        const make = (tag, cls, html = '') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; box.appendChild(n); return n; };
        const play = (el, frames, ms, o = {}) => el.animate(frames, { duration: still ? 0 : ms, easing: EASE, fill: 'both', ...o }).finished.catch(() => {});
        // Where to land: on the map, near `want`, clear of the greeting's words
        // and of whatever is already lying there.
        function landing(want) {
            const m = mapLeft + (W < 600 ? 22 : 30), words = Math.min(greet.firstChild.offsetWidth / 2 + 20, W / 2 - m - 24);
            let best = W / 2, top = -1e9;
            for (let i = 0; i < 40; i++) {
                const x = rand(m, W - m);
                if (Math.abs(x - W / 2) < words) continue;
                const free = Math.min(W < 600 ? 44 : 150, ...spots.map(s => Math.abs(s - x)));
                const score = free * 6 - Math.abs(x - want);
                if (score > top) { top = score; best = x; }
            }
            spots.push(best);
            return best;
        }

        // a puff of dots: snow where something lands, gold where it opens
        function puff(x, y, colors, n, far) {
            if (still) return;
            for (let i = 0; i < n; i++) {
                const p = make('i', 'hol-dot'), a = Math.PI * (1.08 + .84 * (i + rand(0, .8)) / n), l = far * rand(.55, 1), z = rand(3, 6);
                p.style.cssText = `width:${z}px;height:${z}px;background:${pick(colors)}`;
                const at = (k, dy, s) => `translate(${x + Math.cos(a) * l * k - z / 2}px, ${y + Math.sin(a) * l * k + dy - z / 2}px) scale(${s})`;
                play(p, [{ transform: at(.1, 0, 1), opacity: 1 }, { transform: at(1, 0, 1), opacity: 1, offset: .55 }, { transform: at(1.12, 12, .3), opacity: 0 }], rand(480, 820)).then(() => p.remove());
            }
        }

        async function drop([x0, y0], x1, wait) {
            const el = make('button', 'hol-treat', `<svg width="50" height="70" viewBox="-25 -70 50 70" aria-hidden="true">${art(seed++)}</svg>`);
            el.type = 'button';
            el.setAttribute('aria-label', 'Open it');
            const y1 = VH - (season === 'christmas' ? 10 : 2), k = W < 600 ? .85 : 1, ph = rand(0, TAU), side = pick([-1, 1]);
            const at = (x, y, r, sx = k, sy = k) => `translate(${f1(x)}px, ${f1(y)}px) rotate(${f1(r)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
            const frames = [];
            for (let i = 0; i <= 28; i++) {
                const u = i / 28, away = 1 - u * u * u, grow = Math.min(1, .3 + u * 5) * k;
                // under a parachute it swings; paper flutters from side to side
                const swing = Math.sin(ph + u * (chute ? 9 : 13)) * away;
                frames.push({ transform: at(x0 + (x1 - x0) * (1 - (1 - u) * (1 - u)) + swing * (chute ? 7 : 24) * k * Math.min(1, u * 4), y0 + (y1 - y0) * (chute ? .25 * u * u + .75 * u : u), swing * (chute ? 11 : 38) * side, grow * (chute ? 1 : .55 + .45 * Math.abs(Math.cos(ph + u * 11)) * away + .45 * (1 - away)), grow) });
            }
            await play(el, frames, clamp((y1 - y0) * (chute ? 15 : 13), 900, 2600), { easing: 'linear', delay: still ? 0 : wait });
            if (!el.isConnected) return;
            el.classList.add('landed');
            const rest = rand(-7, 7);
            el.getAnimations().forEach(a => a.cancel());
            el.style.transform = at(x1, y1, rest);
            play(el, [{ transform: at(x1, y1, 0, k * 1.16, k * .76) }, { transform: at(x1, y1, rest) }], 380, { easing: SPRING, fill: 'none' });
            puff(x1, y1 + 2, season === 'christmas' ? ['#fff', '#e4f0fb'] : ['#ffe9ae', '#ffd76f'], 6, 16);
            el.addEventListener('click', e => { e.stopPropagation(); open(el, x1, y1); });
            el.spot = x1;
            landed.push(el);
            if (landed.length > 9) { const old = landed.shift(); spots.splice(spots.indexOf(old.spot), 1); leave(old); }
            return () => open(el, x1, y1);
        }
        const leave = (el, ms = 260) => { el.style.pointerEvents = 'none'; return play(el, [{ opacity: 1 }, { opacity: 0 }], ms).then(() => el.remove()); };

        async function open(el, x, y) {
            if (!landed.includes(el) || typeof goToPlace !== 'function' || !places.length) return;
            landed.splice(landed.indexOf(el), 1);
            spots.splice(spots.indexOf(x), 1);
            el.style.pointerEvents = 'none';
            const from = el.style.transform;
            play(el, [{ transform: from, opacity: 1 }, { transform: from + ' scale(1.12, .8)', opacity: 1, offset: .35 }, { transform: from + ' translateY(-8px) scale(1.25)', opacity: 0 }], 340).then(() => el.remove());
            await new Promise(r => setTimeout(r, still ? 0 : 150));
            puff(x, y - 14, ['#ffd76f', '#fff3c4', '#ff7a86', '#7fd6ff'], 14, 46);
            // every place comes up once before any comes up again
            if (!deck.length) deck = places.map((_, i) => i).sort(() => Math.random() - .5);
            postcard(deck.pop(), x, y);
        }

        function postcard(index, x, y) {
            if (card) leave(card);
            const place = places[index], me = card = make('button', 'hol-card', '<img alt="" width="46" height="46"><span><small></small><b></b></span>');
            me.type = 'button';
            const img = me.querySelector('img');
            img.onerror = () => { img.onerror = null; img.src = place.images[0]; };
            img.src = 'thumbs/' + place.images[0];
            me.querySelector('small').textContent = note;
            me.querySelector('b').textContent = place.name;
            const w = me.offsetWidth, h = me.offsetHeight, left = clamp(x - w / 2, 8, W - w - 8);
            Object.assign(me.style, { left: left + 'px', top: y - h - 3 + 'px', transformOrigin: `${x - left}px 100%` });
            play(me, [{ transform: 'translateY(6px) scale(.2) rotate(-14deg)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], 520, { easing: SPRING, fill: 'none' });
            const close = () => { clearTimeout(timer); if (card === me) card = null; leave(me); };
            const later = () => { clearTimeout(timer); timer = setTimeout(close, 7500); };
            let timer = 0;
            later();
            me.addEventListener('pointerenter', () => clearTimeout(timer));
            me.addEventListener('pointerleave', later);
            me.addEventListener('click', e => { e.stopPropagation(); close(); goToPlace(index); });
        }

        function shout() {
            if (bubble) bubble.remove();
            const me = bubble = make('span', 'hol-cry');
            me.textContent = cry;
            me.half = me.offsetWidth / 2;
            follow();
            const done = () => { me.remove(); if (bubble === me) bubble = null; };
            if (still) setTimeout(done, 2200);
            else play(me, [{ scale: .3, opacity: 0, easing: SPRING }, { scale: 1, opacity: 1, offset: .17 }, { scale: 1, opacity: 1, offset: .88 }, { scale: .9, opacity: 0 }], 2100, { easing: 'linear' }).then(done);
        }
        // the bubble keeps up with whoever is talking
        function follow() {
            const p = bubble && scene.head();
            if (!p) return;
            const x = clamp(p[0], bubble.half + 6, W - bubble.half - 6);
            // over the title rather than on it
            const y = title && Math.abs(x - title.cx) < title.rx + bubble.half ? Math.min(p[1], title.cy - title.ry - 4) : p[1];
            bubble.style.translate = `${f1(x - bubble.half)}px ${f1(Math.max(34, y))}px`;
        }

        function start() {
            if (!box) {
                const style = document.createElement('style');
                style.textContent = `
.hol-egg { position: absolute; inset: 0; pointer-events: none; }
.hol-egg > * { position: absolute; left: 0; top: 0; }
.hol-treat { z-index: 2; width: 34px; height: 34px; margin: -34px 0 0 -17px; padding: 0; border: 0; background: none; transform-origin: 50% 100%; will-change: transform; -webkit-tap-highlight-color: transparent; }
.hol-treat svg { position: absolute; left: 50%; bottom: 0; margin-left: -25px; overflow: visible; filter: drop-shadow(0 2px 3px rgba(5,14,34,.35)); }
.hol-treat.landed { pointer-events: auto; cursor: pointer; will-change: auto; }
.hol-treat.landed:hover { filter: brightness(1.12); }
.hol-treat .chute { transform-origin: 0 -20px; transition: transform .3s ease-in, opacity .3s ease-in; }
.hol-treat.landed .chute { transform: scale(1.1, .05); opacity: 0; }
.hol-dot { z-index: 2; border-radius: 50%; }
.hol-cry { z-index: 4; width: max-content; margin: -30px 0 0; padding: .28em .75em .32em; border-radius: 1em; transform-origin: 50% 100%; background: #fff; color: #a3172a; font: 700 .88rem/1.2 'Playfair Display', Georgia, 'Songti SC', serif; box-shadow: 0 4px 14px rgba(5,14,34,.35); }
.hol-cry::after { content: ''; position: absolute; left: 50%; top: 100%; margin: -1px 0 0 -5px; border: 5px solid transparent; border-top-color: #fff; border-bottom: 0; }
.hol-card { z-index: 4; display: flex; align-items: center; gap: .6rem; max-width: calc(100% - 16px); padding: 5px 13px 5px 5px; border: 0; border-radius: 13px; pointer-events: auto; cursor: pointer; text-align: left; background: var(--card); color: var(--ink); font: inherit; box-shadow: 0 3px 8px rgba(5,14,34,.28), 0 12px 30px rgba(5,14,34,.3); transition: translate .25s ease; -webkit-tap-highlight-color: transparent; }
.hol-card:hover { translate: 0 -2px; }
.hol-card img { display: block; border-radius: 9px; object-fit: cover; background: var(--line); }
.hol-card small { display: block; font-size: .7rem; color: var(--muted); }
.hol-card b { font-size: .9rem; white-space: nowrap; }`;
                document.head.appendChild(style);
                box = document.createElement('div');
                box.className = 'hol-egg';
                header.appendChild(box);
            }
            scene.poke();
            shout();
            // the first to land opens by itself, the others wait to be clicked
            // (far enough away for its postcard not to cover them)
            const points = scene.from(), x0 = points[0][0], side = x0 < W / 2 ? 0 : W;
            const to = i => W >= 600 ? x0 + (i - 1) * W * .13 : Math.abs(side - (i ? W - 30 - i * 24 : 50));
            for (let i = 0; i < (still ? 1 : 3); i++) {
                const p = points[i % points.length];
                drop(p, landing(to(i)), 120 + i * 230).then(o => { if (o && !i) setTimeout(o, still ? 0 : 420); });
            }
        }

        const at = e => { const r = header.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        header.style.webkitTapHighlightColor = 'transparent';
        header.addEventListener('click', e => {
            // easy to catch with a finger, and one at a time
            if (e.timeStamp - last < 700 || !scene.hit(...at(e), e.pointerType === 'mouse' ? 5 : 16)) return;
            last = e.timeStamp;
            start();
        });
        header.addEventListener('pointermove', e => {
            if (e.pointerType === 'mouse') header.style.cursor = scene.hit(...at(e), 5) ? 'pointer' : '';
        });
        return {
            follow,
            // the ground has moved: start afresh
            reset() { if (box) box.textContent = ''; landed.length = spots.length = 0; bubble = card = null; }
        };
    }

    // ===================================================== New Year / Lunar
    // Fireworks: shells are thrown out as spheres (so they read as round, with
    // a bright rim), slow in the air, cool from white-hot to their colour, and
    // leave trails on a canvas that fades a little every frame.
    function fireworks(ctx, palette, everyMs) {
        const rockets = [], sparks = [], flashes = [];
        const glow = {}; palette.forEach(c => { glow[c] = glowSprite(rgba(c, .9), 32, .05); });
        const white = glowSprite('rgba(255,248,225,.95)', 32, .1), flashS = glowSprite('rgba(255,236,200,.5)', 128, 0);
        let next = 300, extra = 0, pause = 0, strokes = {};
        function launch() {
            const side = Math.random() < .5;
            const x = W > 720 ? (side ? rand(.06, .29) : rand(.71, .94)) * W : (side ? rand(.05, .24) : rand(.76, .95)) * W;
            const ty = rand(.20, .46) * VH, g = 150;
            rockets.push({ x, y: VH + 4, vx: rand(-9, 9), vy: -Math.sqrt(2 * g * (VH + 4 - ty)), g });
        }
        function burst(x, y) {
            const c = pick(palette), c2 = pick(palette), kind = Math.random();
            const size = VH * (W > 720 ? rand(.34, .52) : rand(.20, .30));     // finished radius
            const willow = kind > .74, ring = kind < .16, two = kind > .5 && !willow;
            const n = ring ? 40 : W > 720 ? 118 : 70;
            for (let i = 0; i < n; i++) {
                let dx, dy;
                if (ring) { const a = i / n * TAU; dx = Math.cos(a); dy = Math.sin(a) * .55; }
                else { const z = rand(-1, 1), a = rand(0, TAU), q = Math.sqrt(1 - z * z); dx = q * Math.cos(a); dy = q * Math.sin(a); }
                const inner = two && i % 3 === 0, sp = size * 2.6 * (inner ? .48 : rand(.93, 1.05));
                sparks.push({ x, y, vx: dx * sp, vy: dy * sp, drag: willow ? 2.1 : 2.6, g: willow ? 46 : 24, l: 1, d: 1 / (willow ? rand(2, 2.9) : rand(1.15, 1.75)), c: willow ? palette[0] : inner ? c2 : c, tw: willow || kind > .62 });
            }
            flashes.push({ x, y, r: size * 2.4, l: 1 });
            if (sparks.length > 900) sparks.splice(0, sparks.length - 900);
        }
        return {
            salvo(n) { extra = n; pause = 0; },
            step(dt) {
                const s = dt / 1000;
                ctx.globalCompositeOperation = 'destination-out';
                ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(.006, s)})`;
                ctx.fillRect(0, 0, W, H);
                ctx.globalCompositeOperation = 'lighter';
                pause -= dt;
                if (extra && pause <= 0) { launch(); extra--; pause = 150; }
                next -= dt;
                if (next <= 0) {
                    launch(); if (Math.random() < .3) launch();
                    next = rand(everyMs * .6, everyMs * 1.4);
                }
                for (let i = flashes.length - 1; i >= 0; i--) {
                    const f = flashes[i]; f.l -= s * 5;
                    if (f.l <= 0) { flashes.splice(i, 1); continue; }
                    ctx.globalAlpha = f.l * (W < 600 ? .14 : .28); ctx.drawImage(flashS, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
                }
                for (let i = rockets.length - 1; i >= 0; i--) {
                    const r = rockets[i], ox = r.x, oy = r.y;
                    r.vy += r.g * s; r.x += (r.vx + Math.sin(r.y * .3) * 8) * s; r.y += r.vy * s;
                    ctx.globalAlpha = .8; ctx.strokeStyle = '#ffdf9e'; ctx.lineWidth = 1.4;
                    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(r.x, r.y); ctx.stroke();
                    ctx.drawImage(white, r.x - 4, r.y - 4, 8, 8);
                    if (r.vy >= -14) { burst(r.x, r.y); rockets.splice(i, 1); }
                }
                // sparks of one colour and brightness are drawn in one go
                ctx.lineCap = 'round'; ctx.lineWidth = 1.1;
                for (let i = sparks.length - 1; i >= 0; i--) {
                    const p = sparks[i]; p.l -= p.d * s;
                    if (p.l <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
                    const k = Math.exp(-p.drag * s), ox = p.x, oy = p.y;
                    p.vx *= k; p.vy = p.vy * k + p.g * s;
                    p.x += p.vx * s; p.y += p.vy * s;
                    const a = Math.min(1, p.l * 1.7) * (p.tw && p.l < .55 ? (Math.random() < .5 ? 1 : .18) : 1), hot = p.l > .88;
                    const c = hot ? '#fffaf0' : p.c, key = c + Math.ceil(a * 8);
                    const g = strokes[key] = strokes[key] || { c, a: Math.ceil(a * 8) / 8, path: new Path2D() };
                    g.path.moveTo(ox, oy); g.path.lineTo(p.x, p.y);
                    ctx.globalAlpha = a * .42; ctx.drawImage(hot ? white : glow[p.c], p.x - 2.6, p.y - 2.6, 5.2, 5.2);
                }
                for (const key in strokes) { const g = strokes[key]; ctx.globalAlpha = g.a; ctx.strokeStyle = g.c; ctx.stroke(g.path); }
                strokes = {};
                ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
            },
            // a few finished shells, for the motionless version
            still() {
                ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
                const rnd = seeded(23), spots = W > 720 ? [[.12, .36, .40], [.25, .52, .26], [.79, .34, .38], [.92, .5, .28]] : [[.1, .22, .22], [.9, .2, .2]];
                spots.forEach(([fx, fy, fr], j) => {
                    const x = fx * W, y = fy * VH, R = fr * VH, c = palette[j % palette.length];
                    for (let i = 0; i < 110; i++) {
                        const z = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - z * z), dx = q * Math.cos(a), dy = q * Math.sin(a);
                        ctx.globalAlpha = .85; ctx.strokeStyle = c; ctx.lineWidth = 1.3; ctx.beginPath();
                        ctx.moveTo(x + dx * R * .72, y + dy * R * .72); ctx.lineTo(x + dx * R, y + dy * R + 2); ctx.stroke();
                        ctx.globalAlpha = .5; ctx.drawImage(glow[c], x + dx * R - 4, y + dy * R - 2, 8, 8);
                    }
                });
                ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
            }
        };
    }

    // The dragon crosses, rests, then comes back the other way.
    function dragon(ctx, hair) {
        const d = makeDragon(hair);
        builders.push(d.layTrack);
        let gone = -1, dir = 1, poked = 9, seen = false;        // seconds into the flight, seconds since the click
        const REST = 5;
        const embers = [], fire = [glowSprite('rgba(255,250,225,.95)', 32, .2), glowSprite('rgba(255,205,90,.9)', 32, .1), glowSprite('rgba(255,110,40,.8)', 32, .05)];
        const paint = (far, t) => {
            ctx.save();
            if (dir < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
            d.drawDragon(ctx, far, t);
            // the words are in the middle, so mirroring doesn't matter here
            const xs = d.pts.map(p => p.x);
            veil(ctx, Math.min(...xs) - 60 * S, 0, Math.max(...xs) + 130 * S, laneAbove() ? laneAbove() + 46 : VH + 16);
            ctx.globalCompositeOperation = 'lighter';
            for (const e of embers) { ctx.globalAlpha = Math.min(.8, e.l * 1.2) * dim(dir < 0 ? W - e.x : e.x, e.y); ctx.drawImage(fire[e.l > .85 ? 0 : e.l > .5 ? 1 : 2], e.x - e.r, e.y - e.r, e.r * 2, e.r * 2); }
            ctx.restore();
            seen = true;
        };
        // a breath of fire from the mouth, which the pearl flies through
        const breathe = (dt, speed) => {
            const h = d.pts[0], s = dt / 1000, x = h.x + (h.tx * 50 - h.ty * 6) * S, y = h.y + (h.ty * 50 + h.tx * 6) * S;
            if (poked > .12 && poked < 1.1) for (let n = dt / 9; n > 0; n--) if (n > 1 || Math.random() < n) {
                const a = Math.atan2(h.ty, h.tx) + rand(-.24, .24), v = speed + rand(150, 330) * S;
                embers.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: rand(1.1, 2), r: rand(3.5, 8) * S });
            }
            for (let i = embers.length - 1; i >= 0; i--) {
                const e = embers[i], k = Math.exp(-1.5 * s);
                if ((e.l -= e.d * s) <= 0) { embers.splice(i, 1); continue; }
                e.vx *= k; e.vy = e.vy * k - 34 * S * s; e.x += e.vx * s; e.y += e.vy * s; e.r += 9 * S * s;
            }
        };
        const flip = ([x, y]) => [dir < 0 ? W - x : x, y];
        return {
            hit: (x, y, near) => seen && d.hit(...flip([x, y]), near),
            poke() { poked = 0; },
            head: () => seen && flip([d.pts[0].x + d.pts[0].tx * 18 * S, d.pts[0].y - 40 * S]),
            from() { const on = d.pts.filter((p, i) => i % 12 === 0 && p.x > 30 && p.x < W - 30).map(p => flip([p.x, p.y])); return on.length ? [0, 1, 2].map(i => on[Math.floor((i + .5) * on.length / 3)]) : [flip([clamp(d.pts[0].x, 30, W - 30), d.pts[0].y])]; },
            step(dt, t) {
                ctx.clearRect(0, 0, W, H);
                poked += dt / 1000; seen = false;
                // startled into a dash: three times as fast, then easing off
                const dash = poked < 2.6 ? Math.sin(Math.PI * Math.pow(poked / 2.6, .6)) : 0;
                gone += dt / 1000 * (1 + 2 * dash);
                d.setRoar(poked < 1.4 ? Math.min(1, poked * 7, (1.4 - poked) * 3) : 0);
                const first = d.dragonLength(), pace = clamp(W / 10, 82, 150), secs = (d.trackLength() - first) / pace;
                breathe(dt, pace * (1 + 2 * dash));
                if (gone >= 0 && gone < secs) paint(first + (d.trackLength() - first) * gone / secs, t);
                else if (gone > secs + REST) { gone = 0; dir = -dir; embers.length = 0; }
            },
            still() { ctx.clearRect(0, 0, W, H); paint(d.headAt(W < 600 || !title ? W - 60 : title.cx - title.rx - 100 * S), 1.3); }
        };
    }

    // ---------------------------------------------------------------- New Year
    // Landmarks, drawn from their base line up, about 100 units tall.
    const LANDMARKS = {
        empire: `<path d="M-15,0 V-40 H-12 V-60 H-9 V-75 H-6 V-82 H-3.2 V-88 L-1,-90 V-104 H1 V-90 L3.2,-88 V-82 H6 V-75 H9 V-60 H12 V-40 H15 V0Z"/><path class="g" d="M-5.4,-75.5 h10.8 M-8.4,-60.5 h16.8"/><g class="w">${grid(-11, -37, 8, 11, 3.2, 3.3, 5)}</g>`,
        bigben: `<path d="M-9,0 V-62 H-10.5 V-80 H-8.5 L-7,-84 H-5.5 L-2.4,-97 V-101 H-.6 V-107 H.6 V-101 H2.4 V-97 L5.5,-84 H7 L8.5,-80 H10.5 V-62 H9 V0Z"/><circle class="l" cx="0" cy="-71" r="6.4"/><path class="k" d="M0,-71 V-75.6 M0,-71 L3,-69.4"/><path class="g" d="M-5.4,-4 V-58 M0,-4 V-58 M5.4,-4 V-58"/>`,
        tokyo: `<path class="r" d="M0,-108 V-84" /><path class="rf" d="M-1.2,-84 L-3.6,-60 L-7,-36 C-9.4,-22 -13,-9 -18,0 H-12 C-9.6,-5.6 -7,-13 0,-13 C7,-13 9.6,-5.6 12,0 H18 C13,-9 9.4,-22 7,-36 L3.6,-60 L1.2,-84Z"/><path class="k2" d="M-4.8,-52 L5.6,-43 M4.8,-52 L-5.6,-43 M-7,-34 L8.4,-24 M7,-34 L-8.4,-24 M-3.4,-66 L3.4,-60 M3.4,-66 L-3.4,-60"/><path class="lf" d="M-9,-40.5 h18 v5.4 h-18z M-5,-67.6 h10 v3.6 h-10z"/>`,
        sagrada: `<path d="M-27,0 V-24 L-23,-30 V-40 C-22.6,-56 -20.6,-66 -18.6,-74 C-16.6,-66 -14.6,-56 -14.2,-40 V-36 H-12.6 V-46 C-12.2,-66 -9.6,-80 -7.4,-90 C-5.2,-80 -2.8,-66 -2.4,-46 V-40 H2.4 V-46 C2.8,-66 5.2,-80 7.4,-90 C9.6,-80 12.2,-66 12.6,-46 V-36 H14.2 V-40 C14.6,-56 16.6,-66 18.6,-74 C20.6,-66 22.6,-56 23,-40 V-30 L27,-24 V0Z"/><path class="g" d="M-18.6,-60 v18 M-7.4,-72 v24 M7.4,-72 v24 M18.6,-60 v18"/><path class="lf" d="M-4,0 V-14 Q0,-22 4,-14 V0Z M-18,0 V-10 Q-15,-16 -12,-10 V0Z M12,0 V-10 Q15,-16 18,-10 V0Z"/><circle class="l" cx="0" cy="-30" r="3.4"/>`,
        hallgrim: `<path d="M-34,0 V-8 H-30 V-14 H-26 V-21 H-22 V-29 H-18 V-38 H-14.4 V-49 H-10.8 V-62 H-7.6 V-76 L0,-94 L7.6,-76 V-62 H10.8 V-49 H14.4 V-38 H18 V-29 H22 V-21 H26 V-14 H30 V-8 H34 V0Z"/><path class="g" d="M0,-90 v-9 M-2.6,-96 h5.2"/><path class="lf" d="M-3.2,-58 V-72 Q0,-77 3.2,-72 V-58Z M-3.6,0 V-12 Q0,-17 3.6,-12 V0Z"/>`,
        colosseum: `<path d="M-46,0 V-30 C-42,-33 -36,-35 -30,-36 V-45 C-14,-49 6,-49 16,-46 L20,-40 L25,-39 L28,-32 C36,-30.6 42,-28.6 46,-26 V0Z"/><path class="lf" d="${[0, 1, 2].map(r => Array.from({ length: 11 - (r === 2 ? 4 : 0) }, (_, i) => { const x = (r === 2 ? -27 : -42) + i * (r === 2 ? 7 : 8), y = -2.4 - r * 14.4 + (r ? Math.abs(x) * .05 : 0); return `M${x},${y.toFixed(1)} v-6 q2,-3.6 4,0 v6z`; }).join('')).join('')}"/>`,
        sands: `<path d="M-40,0 L-34,-62 H-24 L-22,0Z M-12,0 L-7,-62 H4 L8,0Z M18,0 L22,-62 H32 L38,0Z"/><path d="M-47,-62 C-30,-60 30,-60 50,-66 C48,-70 40,-70.6 30,-70.4 H-38 C-43,-69.6 -46,-66 -47,-62Z"/><path class="g" d="M-44,-63.4 C-28,-61.6 30,-61.6 47,-66.4"/><g class="w">${grid(-32, -58, 3, 14, 3.2, 4, 3)}${grid(-7, -58, 3, 14, 3.4, 4, 8)}${grid(22, -58, 3, 14, 3.4, 4, 6)}</g>`,
        gate: `<path class="rf" d="M-52,0 V-78 H-46 V0Z M46,0 V-78 H52 V0Z M-52,-66 h6 v-4 h-6z"/><path class="r2" d="M-120,-22 Q-84,-28 -49,-77 Q0,8 49,-77 Q84,-28 120,-22"/><path class="r3" d="${Array.from({ length: 25 }, (_, i) => { const x = -44 + i * 3.67, u = x / 49; return `M${x.toFixed(1)},-17 V${(-34.5 - 42.5 * u * u).toFixed(1)}`; }).join('')}"/><path class="rf" d="M-122,-18 H122 V-14.6 H-122Z"/><path class="g2" d="M-120,-19.4 H120"/>`
    };
    function grid(x, y, cols, rows, dx, dy, seed) {
        const r = seeded(seed * 977); let d = '';
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (r() < .56) d += `M${(x + i * dx).toFixed(1)},${(y + j * dy).toFixed(1)}h1.5v1.8h-1.5z`;
        return `<path d="${d}"/>`;
    }

    function newyear() {
        const fxc = addCanvas({ res: 1.5, masked: true });
        addScenery(() => {
            const base = VH + 9, k = clamp(W / 1366, .72, 1.25), rnd = seeded(77), small = W < 600;
            const put = (name, x, h) => `<g transform="translate(${f1(x)} ${base}) scale(${(h / 100).toFixed(3)})" class="lm">${LANDMARKS[name]}</g>`;
            // ordinary buildings behind, taller towards the edges, none behind the words
            const reach = small ? .27 : .335;
            const row = (cls, hi, lo, win) => {
                let out = '', w = '';
                // a low roofline carries on under the words, so the city never stops short
                for (let x = W * reach * .9; x < W * (1 - reach * .9);) { const bw = 12 + rnd() * 22; out += `M${f1(x)},${H + 2}V${f1(VH - (win ? 1 : 4) - rnd() * 4.5)}h${f1(bw)}V${H + 2}Z`; x += bw; }
                for (const side of [0, 1]) for (let x = -6; x < W * reach;) {
                    const bw = 13 + rnd() * 20, u = x / (W * reach), bh = (lo + (hi - lo) * rnd()) * (1 - u * u * .72) + 9;
                    const bx = side ? W - x - bw : x;
                    out += `M${f1(bx)},${H + 2}V${f1(VH + 8 - bh)}${rnd() < .3 ? `l${f1(bw / 2)},-6l${f1(bw / 2)},6` : `h${f1(bw)}`}V${H + 2}Z`;
                    if (win) for (let a = bx + 3; a < bx + bw - 3; a += 4.4) for (let b = VH + 13 - bh; b < H - 6; b += 6) if (rnd() < .3) w += `M${f1(a)},${f1(b)}h1.8v2.2h-1.8z`;
                    x += bw + rnd() * 3;
                }
                return `<path d="${out}" class="${cls}"/>${w ? `<path d="${w}" fill="#ffd488" opacity=".5"/>` : ''}`;
            };
            const left = small ? [['empire', .065, 64], ['bigben', .185, 46]] : [['gate', .058, 66], ['empire', .148, 92], ['hallgrim', .215, 62], ['bigben', .272, 68]];
            const right = small ? [['tokyo', .935, 62], ['sagrada', .81, 40]] : [['sands', .955, 62], ['tokyo', .872, 92], ['sagrada', .797, 74], ['colosseum', .722, 58]];
            return `<defs><linearGradient id="holTown" gradientUnits="userSpaceOnUse" x1="0" y1="${VH - 80}" x2="0" y2="${H}"><stop offset="0" stop-color="#24164f"/><stop offset="1" stop-color="#0d0828"/></linearGradient>
<linearGradient id="holGate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="#a3293a"/></linearGradient></defs>
<style>.tb{fill:#4a2f7c;opacity:.75}.tf{fill:url(#holTown)}.lm{fill:#190f3f;stroke:#7a56b8;stroke-width:.7;stroke-linejoin:round}.lm .w,.lm .l,.lm .lf,.lm .rf{stroke:none}.lm .l,.lm .lf{fill:#ffe2a0}.lm .w{fill:#ffd488;opacity:.8}.lm .g{fill:none;stroke:#f3c77a;stroke-width:.9;opacity:.75}.lm .g2{fill:none;stroke:#ffe2a0;stroke-width:1.3;stroke-dasharray:1.4 4.6}.lm .k{fill:none;stroke:#2b1a52;stroke-width:1.2}.lm .k2{fill:none;stroke:#ffd6b0;stroke-width:.8;opacity:.75}.lm .r{fill:none;stroke:#ff8a5c;stroke-width:1.6}.lm .rf{fill:url(#holGate)}.lm .r2{fill:none;stroke:#ff8a5c;stroke-width:1.5}.lm .r3{fill:none;stroke:#ff8a5c;stroke-width:.5;opacity:.7}</style>
${row('tb', 58 * k, 22 * k, false)}${[...left, ...right].map(([n, x, h]) => put(n, x * W, h * (small ? 1 : k))).join('')}${row('tf', 13 * k, 2 * k, true)}`;
        });
        const dc = addCanvas({ tall: lanes }), gc = addCanvas({ res: 1 });      // the dragon, and confetti over it
        const fw = fireworks(fxc, ['#ffcf5c', '#ff5d6c', '#ff6fd0', '#5fd4ff', '#a98bff', '#7dffc8', '#fff0c8'], 850);
        const dr = dragon(dc, ['#a90f1c', '#f0402c', '#ffb84a']);
        // a little gold confetti
        let bits = [];
        builders.push(() => { bits = Array.from({ length: Math.round(clamp(W / 26, 14, 56)) }, () => ({ x: rand(0, W), y: rand(-H, H), v: rand(13, 26), p: rand(0, TAU), s: rand(1.6, 3.4), w: rand(1.4, 3.2), c: pick(['#ffd76a', '#fff0c0', '#ff9ecf', '#ffb347']) })); });
        const confetti = (dt, t) => {
            gc.clearRect(0, 0, W, H);
            for (const b of bits) {
                b.y += b.v * dt / 1000; b.x += Math.sin(t * .8 + b.p) * 9 * dt / 1000;
                if (b.y > H + 6) { b.y = -6; b.x = rand(0, W); }
                gc.save(); gc.translate(b.x, b.y); gc.rotate(b.p + t * b.w * .5); gc.scale(1, Math.cos(t * b.w + b.p));
                gc.globalAlpha = .8 * dim(b.x, b.y); gc.fillStyle = b.c; gc.fillRect(-b.s, -b.s * .55, b.s * 2, b.s * 1.1); gc.restore();
            }
        };
        return { ...dr, poke() { dr.poke(); fw.salvo(6); }, step(dt, t) { fw.step(dt); dr.step(dt, t); confetti(dt, t); }, still() { fw.still(); dr.still(); confetti(0, 0); } };
    }

    // ---------------------------------------------------------- Lunar New Year
    const LANTERN = glyph => `
<svg viewBox="-26 0 52 104">
  <line x1="0" y1="-40" x2="0" y2="16" stroke="#f3c65a" stroke-width="1.4"/>
  <path d="M-5,12 q5,-7 10,0 q-5,7 -10,0z" fill="#e3242b" stroke="#f6cf6c" stroke-width="1"/>
  <path d="M-10,19 h20 l2,6 h-24z" fill="url(#holBrass)" stroke="#a86a12" stroke-width=".5"/>
  <path d="M-11,25 C-30,30 -30,60 -11,65 H11 C30,60 30,30 11,25Z" fill="url(#holLantern)"/>
  <g fill="none" stroke="#ffb35c" stroke-width=".8" opacity=".55"><path d="M-7.6,25 C-20,33 -20,57 -7.6,65 M7.6,25 C20,33 20,57 7.6,65 M-3.4,25 C-9,34 -9,56 -3.4,65 M3.4,25 C9,34 9,56 3.4,65"/></g>
  <path d="M-17,32 C-22,38 -23,48 -19.6,55 C-18,48 -17.6,40 -12,31Z" fill="#fff" opacity=".28"/>
  <circle cx="0" cy="45" r="11.6" fill="#ffd873" stroke="#c4811c" stroke-width=".8"/><circle cx="0" cy="45" r="9.9" fill="none" stroke="#c4811c" stroke-width=".5"/>
  <text x="0" y="50.6" text-anchor="middle" font-size="15.5" font-weight="700" fill="#b3101b" font-family="'Songti SC','STSong','SimSun','Noto Serif CJK SC',serif">${glyph}</text>
  <path d="M-12,65 h24 l-2,6 h-20z" fill="url(#holBrass)" stroke="#a86a12" stroke-width=".5"/>
  <path d="M-2.6,75 h5.2 l1.6,4 h-8.4z" fill="url(#holBrass)"/><circle cx="0" cy="73.4" r="2.3" fill="#ffe08a"/>
  <path d="M-3.4,79 L-4.8,101 M-1.7,79 L-2.2,103 M0,79 V104 M1.7,79 L2.2,103 M3.4,79 L4.8,101" stroke="#ffcf5a" stroke-width="1.15" stroke-linecap="round"/>
</svg>`;

    function blossom(x, y, r, tint, turn) {
        let p = '';
        for (let i = 0; i < 5; i++) p += `<ellipse cx="0" cy="${f1(-r * .58)}" rx="${f1(r * .46)}" ry="${f1(r * .54)}" transform="rotate(${i * 72 + turn})" fill="url(#holPetal${tint})"/>`;
        let s = '';
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + turn; s += `<path d="M0,0 L${f1(Math.cos(a) * r * .42)},${f1(Math.sin(a) * r * .42)}" stroke="#ffe9a8" stroke-width="${f1(r * .06)}"/><circle cx="${f1(Math.cos(a) * r * .45)}" cy="${f1(Math.sin(a) * r * .45)}" r="${f1(r * .075)}" fill="#ffd24a"/>`; }
        return `<g transform="translate(${f1(x)} ${f1(y)})">${p}<circle r="${f1(r * .16)}" fill="#d9405f"/>${s}</g>`;
    }

    function lunar() {
        addScenery(() => `<defs><pattern id="holCoins" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M0,17 A17,17 0 0 1 17,0 A17,17 0 0 1 34,17 A17,17 0 0 1 17,34 A17,17 0 0 1 0,17 M0,17 A17,17 0 0 0 17,0 M17,0 A17,17 0 0 0 34,17 M34,17 A17,17 0 0 0 17,34 M17,34 A17,17 0 0 0 0,17" fill="none" stroke="#ffd98a" stroke-width=".9"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#holCoins)" opacity=".085"/>`);
        const fxc = addCanvas({ res: 1.5, masked: true });
        // plum branches reaching in from both edges
        addScenery(() => {
            const small = W < 600, k = small ? .44 : clamp(W / 1366, .8, 1.25);
            const tree = (seed, x0, y0, ang, len) => {
                const r = seeded(seed); let wood = '', buds = '', flowers = '';
                const grow = (x, y, a, l, w, depth) => {
                    const n = 4; let px = x, py = y, pa = a;
                    for (let i = 0; i < n; i++) {
                        pa += (r() - .5) * .55;
                        const nx = px + Math.cos(pa) * l / n, ny = py + Math.sin(pa) * l / n, ww = w * (1 - .62 * (i + .5) / n);
                        wood += `<path d="M${f1(px)},${f1(py)} Q${f1((px + nx) / 2 + (r() - .5) * 5)},${f1((py + ny) / 2 + (r() - .5) * 5)} ${f1(nx)},${f1(ny)}" stroke-width="${f1(ww)}"/>`;
                        px = nx; py = ny;
                        if (depth && (i || depth > 1)) grow(px, py, pa + (i % 2 ? 1 : -1) * (.55 + r() * .5), l * (.42 + r() * .2), ww * .66, depth - 1);
                        const q = depth < 2 ? .85 : .5;
                        if (r() < q * .72) for (let c = r() < .45 ? 3 : r() < .5 ? 2 : 1; c > 0; c--) flowers += blossom(px + (r() - .5) * 15 * k, py + (r() - .5) * 13 * k, (3.4 + r() * r() * 8.6) * k, r() < .55 ? 'A' : 'B', r() * 72);
                        if (r() < .6) buds += `<circle cx="${f1(px + (r() - .5) * 13 * k)}" cy="${f1(py + (r() - .5) * 11 * k)}" r="${f1((1.3 + r() * 1.3) * k)}"/>`;
                    }
                };
                grow(x0, y0, ang, len, 7.5 * k, small ? 1 : 2);
                return `<g fill="none" stroke="#2c0b0c" stroke-linecap="round">${wood}</g><g fill="#ff8fa6">${buds}</g>${flowers}`;
            };
            return `<defs><radialGradient id="holPetalA" cx="50%" cy="78%" r="80%"><stop offset="0" stop-color="#ff7f9c"/><stop offset=".55" stop-color="#ffc2cf"/><stop offset="1" stop-color="#fff0f2"/></radialGradient><radialGradient id="holPetalB" cx="50%" cy="78%" r="80%"><stop offset="0" stop-color="#ffb9c6"/><stop offset=".6" stop-color="#fff1f0"/><stop offset="1" stop-color="#ffffff"/></radialGradient></defs>
${tree(19, -8, VH * (small ? .90 : .66), small ? -.85 : -.30, small ? 52 : 262 * k)}<g transform="translate(${W} 0) scale(-1 1)">${tree(64, -8, VH * (small ? .90 : .60), small ? -.8 : -.16, small ? 50 : 250 * k)}</g>`;
        });
        const dc = addCanvas({ tall: lanes });
        // banks of auspicious clouds, running into the page below
        addScenery(() => {
            const small = W < 600, k = small ? .5 : clamp(W / 1366, .78, 1.2), bg = dark ? '#0e141b' : '#eef2f6';
            // [from the edge, below the map's top, radius]: puffs out to the map,
            // smaller as they go
            const rowOf = (seed, big, step, dy, taper) => {
                const r = seeded(seed), out = [], end = mapLeft / k + (dy ? 26 : small ? 60 : 84);
                for (let u = -8 + r() * 14; u < end; u += step * (.8 + r() * .5)) out.push([u, dy + r() * 7 + (dy ? 0 : 14 * u / end), big * (1.08 + r() * .3) * (1 - taper * .5 * u / end)]);
                return out;
            };
            const bank = (rows, tone) => {
                let out = '';
                for (const side of [0, 1]) for (const [u, dy, r] of rows) {
                    const x = side ? W - u * k : u * k, y = VH + dy * k;
                    out += `<g transform="translate(${f1(x)} ${f1(y)})"><circle r="${f1(r * k)}" fill="url(#holCl${tone})" stroke="#f0bf57" stroke-width="1.5"/><path d="M${f1(-r * k * .7)},${f1(r * k * .12)} A${f1(r * k * .7)},${f1(r * k * .7)} 0 1 1 ${f1(r * k * .62)},${f1(r * k * .34)} A${f1(r * k * .42)},${f1(r * k * .42)} 0 1 1 ${f1(-r * k * .2)},${f1(-r * k * .08)} A${f1(r * k * .2)},${f1(r * k * .2)} 0 1 1 ${f1(r * k * .16)},${f1(r * k * .12)}" fill="none" stroke="#e3a93c" stroke-width="1.3" stroke-linecap="round" ${side ? 'transform="scale(-1 1)"' : ''}/></g>`;
                }
                return out;
            };
            const tones = dark ? ['#5a1a22', '#7c2a2c', '#3a3f4b', bg] : ['#c9372c', '#e8674a', '#fff6e2', bg];
            return `<defs><linearGradient id="holClA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tones[1]}"/><stop offset="1" stop-color="${tones[0]}"/></linearGradient><linearGradient id="holFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}"/></linearGradient><linearGradient id="holClB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tones[2]}"/><stop offset="1" stop-color="${tones[3]}"/></linearGradient></defs>
${bank(rowOf(5, 24, 40, 0, .9), 'A')}${bank([...rowOf(11, 33, 37, 34, .5), ...rowOf(29, 27, 33, 60, .3)], 'B')}<rect y="${H - 20}" width="${W}" height="20" fill="url(#holFade)"/>`;
        });
        const pc = addCanvas({ res: 1 });
        const defs = document.createElementNS(SVGNS, 'svg');
        defs.setAttribute('width', 0); defs.setAttribute('height', 0);
        defs.innerHTML = `<defs><radialGradient id="holLantern" cx="50%" cy="50%" r="62%"><stop offset="0" stop-color="#ff9a4d"/><stop offset=".45" stop-color="#f0382f"/><stop offset="1" stop-color="#a30d18"/></radialGradient><linearGradient id="holBrass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c98a22"/><stop offset=".5" stop-color="#ffe59a"/><stop offset="1" stop-color="#c98a22"/></linearGradient></defs>`;
        layer.appendChild(defs);
        const box = document.createElement('div');
        box.style.cssText = 'right:0;top:0';
        layer.appendChild(box);
        builders.push(() => {
            const small = W < 600, w = small ? 27 : clamp(W * .037, 38, 56);
            // [from the edge, drop, size, character]
            const spots = small ? [[.022, 0, 1, '福'], [.135, -14, .78, '春']] : [[.022, 10, 1.12, '福'], [.092, -8, .86, '春'], [.155, 16, .72, zodiac]];
            box.innerHTML = [0, 1].map(side => spots.map(([u, y, z, g], i) => {
                const lw = w * z, x = side ? W * (1 - u) - lw : W * u;
                return `<div class="hol-lantern" style="position:absolute;left:${f1(x)}px;top:${f1(y * (small ? 1 : S))}px;width:${f1(lw)}px;--dur:${(3.4 + i * .5 + side * .3).toFixed(1)}s;--delay:-${(i * 1.1 + side * .7).toFixed(1)}s">${LANTERN(side && g === '春' ? '喜' : g)}</div>`;
            }).join('')).join('');
        });
        const fw = fireworks(fxc, ['#ffd56a', '#fff0c4', '#ff9a52', '#ff6a5c'], 2300);
        const dr = dragon(dc, ['#0b6e62', '#19b59a', '#d8fbe0']);     // jade, to stand out on the red
        // drifting petals and rising motes of gold
        let petals = [], motes = [];
        const mote = glowSprite('rgba(255,214,120,.95)', 32, .1);
        builders.push(() => {
            petals = Array.from({ length: Math.round(clamp(W / 42, 10, 34)) }, () => ({ x: rand(0, W), y: rand(-H * .4, H), v: rand(11, 23), p: rand(0, TAU), s: rand(2.6, 5), w: rand(.6, 1.5), c: pick(['#ffd0d9', '#ffe9ec', '#ffb0c0']) }));
            motes = Array.from({ length: Math.round(clamp(W / 40, 10, 34)) }, () => ({ x: rand(0, W), y: rand(0, H), v: rand(4, 11), p: rand(0, TAU), r: rand(1, 2.4) }));
        });
        const drift = (dt, t) => {
            pc.clearRect(0, 0, W, H);
            for (const m of motes) {
                m.y -= m.v * dt / 1000; m.x += Math.sin(t * .6 + m.p) * 5 * dt / 1000;
                if (m.y < -4) { m.y = VH; m.x = rand(0, W); }
                pc.globalAlpha = (.25 + .6 * Math.pow(.5 + .5 * Math.sin(t * 1.6 + m.p), 2)) * dim(m.x, m.y);
                pc.drawImage(mote, m.x - m.r * 2, m.y - m.r * 2, m.r * 4, m.r * 4);
            }
            for (const p of petals) {
                p.y += p.v * dt / 1000; p.x += (11 + Math.sin(t * p.w + p.p) * 15) * dt / 1000;
                if (p.y > H + 8 || p.x > W + 12) { p.y = rand(-20, VH * .3); p.x = rand(-10, W * .9); }
                pc.save(); pc.translate(p.x, p.y); pc.rotate(p.p + Math.sin(t * p.w) * 1.4); pc.scale(1, .45 + .55 * Math.abs(Math.cos(t * p.w + p.p)));
                pc.globalAlpha = .92 * dim(p.x, p.y); pc.fillStyle = p.c;
                pc.beginPath(); pc.moveTo(0, -p.s); pc.bezierCurveTo(p.s * 1.05, -p.s * .7, p.s * .8, p.s * .8, 0, p.s); pc.bezierCurveTo(-p.s * .8, p.s * .8, -p.s * 1.05, -p.s * .7, 0, -p.s); pc.fill();
                pc.restore();
            }
            pc.globalAlpha = 1;
        };
        return { ...dr, poke() { dr.poke(); fw.salvo(6); }, step(dt, t) { fw.step(dt); dr.step(dt, t); drift(dt, t); }, still() { fw.still(); dr.still(); drift(0, 0); } };
    }

    // ------------------------------------------------------------------- start
    const scene = { christmas, newyear, lunar }[season]();
    const secret = smallSecret(scene);
    function build() {
        measure();
        builders.forEach(fn => fn());
        secret.reset();
        if (still) scene.still();
    }
    build();
    let builtW = W, builtH = H, timer = 0;
    const rebuild = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const r = header.getBoundingClientRect();
            if (Math.abs(r.width - builtW) < 2 && Math.abs(r.height - builtH) < 2) return;
            build(); builtW = W; builtH = H;
        }, 120);
    };
    if ('ResizeObserver' in window) new ResizeObserver(rebuild).observe(header); else window.addEventListener('resize', rebuild);
    // the title's web font changes how wide the words are
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); if (still) scene.still(); });
    if (!still) animate((dt, t) => { scene.step(dt, t); secret.follow(); });
    updateRunning();
    }
})();
