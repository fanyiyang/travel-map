// Shared helpers for the publishing pages (add.html and manage.html): the
// places.js format, preparing photos, publishing through the GitHub API, and
// the page parts both use (photo picker, GitHub settings, status line).

// The comment block at the top of places.js. Keep it here only — writing a
// different header from either page makes the file churn on every save.
const PLACES_HEADER =
`// Travel destinations shown on the map, in trip order.
// Coordinates are [longitude, latitude]; images is a list (first one is the cover).
// Optional: date (YYYY-MM-DD) drives the timeline and year filter; country + cc
// (ISO 3166-1 alpha-2) feed the stats bar and the visited-country shading;
// journal is long-form text shown on journal.html.
// Add new entries with add.html, edit them with manage.html, or edit by hand —
// keep the array valid JSON (double quotes, no trailing comment lines inside).
window.PLACES = [
`;

// --- places.js format -------------------------------------------------

// Pull the array out of a places.js file and normalize old single-image
// entries. The array is located after "window.PLACES" on purpose: the header
// comment itself contains a "[longitude, latitude]" that would otherwise be
// mistaken for the start of the data.
function parsePlaces(text) {
    const start = text.indexOf('[', text.indexOf('window.PLACES'));
    if (start < 1) throw new Error('Could not find the places array in places.js.');
    return JSON.parse(text.slice(start, text.lastIndexOf(']') + 1)).map(p => {
        if (p.image && !p.images) {
            const { image, ...rest } = p;
            return { ...rest, images: [image] };
        }
        return p;
    });
}

function serializePlaces(list) {
    return PLACES_HEADER + list.map(p => '  ' + JSON.stringify(p)).join(',\n') + '\n];\n';
}

// --- encoding ---------------------------------------------------------

function b64encodeText(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin);
}

function b64decodeText(b64) {
    const bin = atob(b64.replace(/\n/g, ''));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(',')[1]);
        r.onerror = reject;
        r.readAsDataURL(file);
    });
}

// --- photos -----------------------------------------------------------

// Open a photo, upright. Throws a readable error for formats this browser
// can't display (an iPhone's HEIC outside Safari, for one): uploading such a
// file would only put a broken picture on the map.
async function decodePhoto(file) {
    try { return await createImageBitmap(file); } catch (e) { /* try it as an <img> */ }
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        return c;
    } catch (e) {
        throw new Error(/\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type)
            ? `${file.name} is a HEIC photo, which this browser can't open. Use Safari, or save it as JPEG first.`
            : `${file.name} couldn't be opened as a photo.`);
    } finally {
        URL.revokeObjectURL(url);
    }
}

// The three copies the site uses:
//   <name>         at most 1600px    — full-screen viewer
//   cards/<name>   640px wide        — photo cards and popups
//   thumbs/<name>  shorter side 192px — map markers draw a 96px centre crop
async function preparePhoto(file) {
    const src = await decodePhoto(file);
    const W = src.width, H = src.height;
    const jpeg = (scale, quality) => {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(W * scale));
        c.height = Math.max(1, Math.round(H * scale));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';              // JPEG has no transparency
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(src, 0, 0, c.width, c.height);
        return new Promise((ok, no) => c.toBlob(
            b => b ? ok(b) : no(new Error(`${file.name} couldn't be resized.`)), 'image/jpeg', quality));
    };
    let full = file;
    const webFormat = /^image\/(jpeg|png|webp)$/.test(file.type);
    if (!webFormat || file.size >= 500 * 1024) {
        const smaller = await jpeg(Math.min(1, 1600 / Math.max(W, H)), 0.8);
        if (!webFormat || smaller.size < file.size) full = smaller;
    }
    const card = await jpeg(Math.min(1, 640 / W), 0.75);
    const thumb = await jpeg(Math.min(1, 192 / Math.min(W, H)), 0.75);
    return {
        name: photoName(file.name, full.type),
        preview: URL.createObjectURL(card),
        copies: [{ dir: '', blob: full }, { dir: 'cards/', blob: card }, { dir: 'thumbs/', blob: thumb }]
    };
}

// A file name that is safe in a URL, with the ending that matches the contents.
function photoName(original, type) {
    const dot = original.lastIndexOf('.');
    const base = (dot > 0 ? original.slice(0, dot) : original)
        .replace(/\s+/g, '-').replace(/[^\w.\-]/g, '').replace(/^[._-]+/, '') || 'photo';
    const ext = dot > 0 ? original.slice(dot) : '';
    if (type === 'image/png') return base + '.png';
    if (type === 'image/webp') return base + '.webp';
    return base + (/^\.jpe?g$/i.test(ext) ? ext : '.jpg');
}

// "tokyo.jpg" → "tokyo-2.jpg" when the name is already used.
function uniqueName(name, taken) {
    const dot = name.lastIndexOf('.');
    let out = name;
    for (let n = 2; taken.has(out.toLowerCase()); n++) out = `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
    return out;
}

// --- countries --------------------------------------------------------

// Everyday names the browser's own list spells differently.
const COUNTRY_ALIASES = {
    usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', us: 'US', america: 'US', uk: 'GB', 'u.k.': 'GB',
    'great britain': 'GB', britain: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
    uae: 'AE', korea: 'KR', holland: 'NL', czechia: 'CZ', 'czech republic': 'CZ', turkey: 'TR', 'türkiye': 'TR',
    'hong kong': 'HK', macau: 'MO', macao: 'MO', burma: 'MM', myanmar: 'MM', 'ivory coast': 'CI',
    vatican: 'VA', palestine: 'PS', bosnia: 'BA', macedonia: 'MK', '香港': 'HK', '澳门': 'MO'
};
let countryTable = null;
function countries() {
    if (countryTable) return countryTable;
    const byName = new Map(), english = new Map();
    try {
        const en = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
        const zh = new Intl.DisplayNames(['zh-Hans'], { type: 'region', fallback: 'none' });
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        for (const a of letters) for (const b of letters) {
            const cc = a + b;
            // skip groupings and retired codes (DD for East Germany → DE)
            if (/^(EU|EZ|UN|QO|XA|XB|ZZ)$/.test(cc) || new Intl.Locale('und-' + cc).region !== cc) continue;
            const name = en.of(cc);
            if (!name) continue;
            english.set(cc, name);
            byName.set(name.toLowerCase(), cc);
            if (zh.of(cc)) byName.set(zh.of(cc), cc);
        }
    } catch (e) { /* old browser: only the aliases below are recognised */ }
    Object.entries(COUNTRY_ALIASES).forEach(([name, cc]) => byName.set(name, cc));
    return (countryTable = { byName, english });
}

// What was typed → { cc, name }, or null when it isn't a country we know.
// `places` lets a new entry reuse the spelling already on the map, so the
// country count doesn't see "USA" and "United States" as two.
function lookupCountry(typed, places = []) {
    const t = typed.trim();
    if (!t) return null;
    const known = places.find(p => p.cc && p.country && p.country.toLowerCase() === t.toLowerCase());
    const cc = known ? known.cc : countries().byName.get(t.toLowerCase());
    if (!cc) return null;
    const same = places.find(p => p.cc === cc && p.country);
    return { cc, name: same ? same.country : countries().english.get(cc) || t };
}

function fillCountryList(datalist) {
    [...countries().english.values()].sort().forEach(name => {
        const o = document.createElement('option');
        o.value = name;
        datalist.appendChild(o);
    });
}

// --- GitHub -----------------------------------------------------------

// Only headers GitHub accepts from web pages may be sent here; anything else
// (Cache-Control, for example) makes the browser block the request.
async function gh(path, token, { method = 'GET', body } = {}) {
    let res;
    try {
        res = await fetch(`https://api.github.com${path}`, {
            method,
            cache: 'no-store',
            headers: {
                'Accept': 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            ...(body ? { body: JSON.stringify(body) } : {})
        });
    } catch (e) {
        throw new Error('Couldn’t reach GitHub. Check your connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    const err = new Error(explainGhError(res.status, data.message || ''));
    err.status = res.status;
    throw err;
}

function explainGhError(status, message) {
    if (status === 401) return 'GitHub didn’t accept the token. It may have expired or been copied incompletely: create a new one and paste it in.';
    if (/not accessible by personal access token/i.test(message)) return 'This token can’t change the repository. Edit it on GitHub and set Contents to “Read and write”.';
    if (/rate limit/i.test(message)) return 'GitHub is asking for a short break (too many requests). Try again in a few minutes.';
    if (status === 404) return 'GitHub couldn’t find that repository or branch, or the token has no access to it.';
    return `GitHub said: ${message || `error ${status}`}`;
}

const encodePath = path => path.split('/').map(encodeURIComponent).join('/');

// The newest commit on the branch. Reading files at that exact commit is never
// out of date, unlike reading them by branch name.
async function ghHead(repo, token, branch) {
    return (await gh(`/repos/${repo}/git/ref/heads/${encodePath(branch)}?_=${Date.now()}`, token)).object.sha;
}

async function ghPlacesAt(repo, token, commit) {
    return b64decodeText((await gh(`/repos/${repo}/contents/places.js?ref=${commit}`, token)).content);
}

async function ghReadPlaces(repo, token, branch) {
    return parsePlaces(await ghPlacesAt(repo, token, await ghHead(repo, token, branch)));
}

// Publish photos and a change to places.js as ONE commit: either everything
// appears on the site or nothing does, and it is rebuilt once.
//
//   photos  from preparePhoto(); each gets a free file name in photo.path
//   build   (current places) => new places; runs again on fresh data if someone
//           else published in the meantime
//   job     an object kept between attempts, so trying again after a failure
//           reuses what was uploaded and never publishes twice
async function ghPublish(repo, token, { branch, message, photos = [], build, onStep = () => {}, job = {} }) {
    const steps = photos.length + 2;
    for (let i = 0; i < photos.length; i++) {
        onStep(photos.length > 1 ? `Uploading photo ${i + 1} of ${photos.length}…` : 'Uploading the photo…', (i + .3) / steps);
        await Promise.all(photos[i].copies.map(async copy => {
            if (copy.repo === repo) return;      // uploaded by an earlier attempt
            const content = await fileToBase64(copy.blob);
            copy.sha = (await gh(`/repos/${repo}/git/blobs`, token, { method: 'POST', body: { content, encoding: 'base64' } })).sha;
            copy.repo = repo;
        }));
    }

    for (let attempt = 1; ; attempt++) {
        onStep(attempt === 1 ? 'Updating the map…' : 'Someone else just published. Adding yours on top…', (photos.length + .5) / steps);
        const head = await ghHead(repo, token, branch);
        // the last attempt went through after all, only its answer got lost
        if (job.commit && job.commit === head) return job;

        const [commit, before] = await Promise.all([
            gh(`/repos/${repo}/git/commits/${head}`, token), ghPlacesAt(repo, token, head)]);
        const current = parsePlaces(before);
        if (photos.length) {
            const root = await gh(`/repos/${repo}/git/trees/${commit.tree.sha}`, token);
            const taken = new Set([...root.tree.map(f => f.path), ...current.flatMap(p => p.images || [])].map(n => n.toLowerCase()));
            photos.forEach(ph => { ph.path = uniqueName(ph.name, taken); taken.add(ph.path.toLowerCase()); });
        }
        const list = build(current), text = serializePlaces(list);
        const tree = await gh(`/repos/${repo}/git/trees`, token, { method: 'POST', body: {
            base_tree: commit.tree.sha,
            tree: [
                ...photos.flatMap(ph => ph.copies.map(c => ({ path: c.dir + ph.path, mode: '100644', type: 'blob', sha: c.sha }))),
                { path: 'places.js', mode: '100644', type: 'blob', content: text }
            ]
        } });
        const made = await gh(`/repos/${repo}/git/commits`, token, { method: 'POST', body: { message, tree: tree.sha, parents: [head] } });
        Object.assign(job, { commit: made.sha, list, text });
        onStep('Publishing…', (photos.length + 1.5) / steps);
        try {
            await gh(`/repos/${repo}/git/refs/heads/${encodePath(branch)}`, token, { method: 'PATCH', body: { sha: made.sha } });
            return job;
        } catch (err) {
            // the branch moved while we were working: start again from its new tip
            if (attempt >= 4 || (err.status !== 422 && err.status !== 409)) throw err;
            await new Promise(r => setTimeout(r, 700 * attempt));
        }
    }
}

// GitHub Pages needs a minute to rebuild. Resolves true once this site serves
// `text` as its places.js, false after `minutes`, null if a newer watch began.
let liveWatch = 0;
async function waitUntilLive(text, minutes = 5) {
    const mine = ++liveWatch, until = Date.now() + minutes * 60000;
    while (Date.now() < until) {
        await new Promise(r => setTimeout(r, 4000));
        if (mine !== liveWatch) return null;
        try {
            const res = await fetch(`places.js?t=${Date.now()}`, { cache: 'no-store' });
            if (res.ok && (await res.text()) === text) return true;
        } catch (e) { /* offline for a moment */ }
    }
    return false;
}

// --- shared page bits -------------------------------------------------

// Both pages remember the repo/branch/token under the same keys, so a token
// pasted into one page is already there in the other. The panel stays folded
// away once a token is saved.
function setupGhSettings() {
    const $ = id => document.getElementById(id);
    $('ghRepo').value = localStorage.getItem('tm_repo') || $('ghRepo').value;
    $('ghBranch').value = localStorage.getItem('tm_branch') || $('ghBranch').value;
    const token = localStorage.getItem('tm_token');
    if (token) {
        $('ghToken').value = token;
        $('rememberToken').checked = true;
    }
    const panel = $('ghSettings'), state = $('ghState');
    const describe = () => {
        state.textContent = $('ghToken').value.trim() ? `✓ connected to ${$('ghRepo').value.trim()}` : 'needs a token';
        state.classList.toggle('ok', !!$('ghToken').value.trim());
    };
    panel.open = !token;
    panel.addEventListener('input', describe);
    describe();
}

// Checks and saves the settings; returns null (after saying why) if incomplete.
function readGhSettings() {
    const $ = id => document.getElementById(id);
    const repo = $('ghRepo').value.trim(), branch = $('ghBranch').value.trim() || 'main', token = $('ghToken').value.trim();
    const missing = !/^[^/\s]+\/[^/\s]+$/.test(repo) ? ['ghRepo', 'The repository should look like owner/name.']
        : !token ? ['ghToken', 'Paste your GitHub token first.'] : null;
    if (missing) {
        $('ghSettings').open = true;
        $(missing[0]).focus();
        setStatus(missing[1], 'err');
        return null;
    }
    localStorage.setItem('tm_repo', repo);
    localStorage.setItem('tm_branch', branch);
    if ($('rememberToken').checked) localStorage.setItem('tm_token', token);
    else localStorage.removeItem('tm_token');
    return { repo, branch, token };
}

// cls: '' | 'busy' | 'ok' | 'err'; progress: 0–1 shows a bar; link: { href, text }
function setStatus(msg, cls, { progress, link } = {}) {
    const el = document.getElementById('status');
    el.className = cls || '';
    el.textContent = msg;
    if (link) {
        const a = document.createElement('a');
        a.href = link.href;
        a.textContent = link.text;
        el.append(' ', a);
    }
    if (progress !== undefined) {
        const bar = document.createElement('span');
        bar.className = 'progress';
        bar.style.setProperty('--done', Math.round(progress * 100) + '%');
        el.appendChild(bar);
    }
}

// After a successful publish: say so, then say when it can actually be seen.
async function announceLive(done, job, link) {
    setStatus(`${done} The site is rebuilding, usually about a minute…`, 'busy');
    const live = await waitUntilLive(job.text);
    if (live) setStatus(`${done} It’s live now.`, 'ok', { link });
    else if (live === false) setStatus(`${done} The site is taking longer than usual to rebuild; check back in a few minutes.`, 'ok', { link });
}

// --- photo picker -----------------------------------------------------

// A strip of photo tiles. Drop files on it or use the "+" tile; the first photo
// is the cover, and any other can be made the cover. Photos are resized as soon
// as they are chosen, so an unreadable one is reported right away.
//
//   saved     file names already published (manage.html)
//   min       how many photos must stay
//   preview   file name → picture address, for photos not on the site yet
//   onFiles   called with the newly chosen files
//   onChange  called whenever the list changes
function photoPicker(root, { saved = [], min = 0, preview = {}, inputId, onFiles = () => {}, onChange = () => {} } = {}) {
    let items = [];
    const setSaved = names => { items = names.map(name => ({ name, saved: true })); };
    setSaved(saved);
    let note = '';
    root.classList.add('picker');

    async function add(fileList) {
        const files = [...fileList].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|hei[cf]|avif)$/i.test(f.name));
        if (!files.length) return;
        note = '';
        const fresh = files.map(file => ({ name: file.name, file }));
        items.push(...fresh);
        draw(); onChange(); onFiles(files);
        // one at a time: several 12-megapixel photos at once can exhaust a phone
        for (const item of fresh) {
            if (!items.includes(item)) continue;
            item.work = preparePhoto(item.file).then(photo => {
                item.photo = photo;
                item.name = photo.name;
            }, err => {
                items = items.filter(x => x !== item);
                note = err.message;
            });
            await item.work;
            draw(); onChange();
        }
    }

    function draw() {
        root.textContent = '';
        items.forEach((item, i) => {
            const tile = document.createElement('div');
            tile.className = 'tile' + (item.saved ? '' : ' new') + (item.saved || item.photo ? '' : ' working');
            if (item.saved || item.photo) {
                const img = document.createElement('img');
                img.alt = item.name;
                img.title = item.name;
                if (item.saved && !preview[item.name]) {
                    img.addEventListener('error', () => { img.src = encodePath(item.name); }, { once: true });
                    img.src = 'cards/' + encodePath(item.name);
                } else img.src = item.photo ? item.photo.preview : preview[item.name];
                tile.appendChild(img);
            }
            const action = (cls, text, label, fn) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = cls;
                b.textContent = text;
                b.title = label;
                b.setAttribute('aria-label', `${label}: ${item.name}`);
                b.addEventListener('click', () => { fn(); note = ''; draw(); onChange(); });
                tile.appendChild(b);
            };
            if (i === 0) {
                const tag = document.createElement('span');
                tag.className = 'cover-tag';
                tag.textContent = 'cover';
                tile.appendChild(tag);
            } else action('make-cover', 'make cover', 'Use as the cover', () => { items.splice(i, 1); items.unshift(item); });
            if (items.length > min) {
                action('remove', '×', item.saved ? 'Remove from this destination (the file stays in the repository)' : 'Remove',
                    () => { items.splice(i, 1); });
            }
            root.appendChild(tile);
        });
        const more = document.createElement('label');
        more.className = 'tile add' + (items.length ? '' : ' wide');
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        if (inputId) input.id = inputId;
        input.addEventListener('change', () => add(input.files));
        const text = document.createElement('span');
        text.textContent = items.length ? '+ add' : '＋ Choose photos, or drop them here';
        more.append(input, text);
        root.appendChild(more);
        if (note) {
            const p = document.createElement('p');
            p.className = 'picker-note';
            p.setAttribute('role', 'alert');
            p.textContent = note;
            root.appendChild(p);
        }
    }

    ['dragenter', 'dragover'].forEach(t => root.addEventListener(t, e => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        root.classList.add('over');
    }));
    ['dragleave', 'drop'].forEach(t => root.addEventListener(t, e => {
        if (t === 'drop' || !root.contains(e.relatedTarget)) root.classList.remove('over');
    }));
    root.addEventListener('drop', e => {
        e.preventDefault();
        add(e.dataTransfer.files);
    });
    draw();

    return {
        get items() { return items; },
        get newPhotos() { return items.filter(x => x.photo).map(x => x.photo); },
        // resolves once every chosen photo has been resized (or rejected)
        async ready() { while (items.some(x => !x.saved && !x.photo)) await new Promise(r => setTimeout(r, 60)); },
        // file names in order; for new photos the name they were published under
        names: () => items.map(x => x.saved ? x.name : (x.photo && x.photo.path) || x.name),
        reset(names = []) { setSaved(names); note = ''; draw(); }
    };
}
