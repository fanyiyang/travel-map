// The address of each place: index.html#rome-italy, journal.html#rome-italy.
// Every page works these out with this one function, so links always agree.
//
// Letters of any alphabet are kept (北京 → #北京), and when two places share a
// name the later one in places.js gets a number (#tokyo-japan-2).
function placeSlugs(places) {
    const used = new Set();
    return places.map(p => {
        const base = String(p.name || '').toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'place';
        let slug = base;
        for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
        used.add(slug);
        return slug;
    });
}

// The place named in the address bar, or ''.
function slugFromHash() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; }
}
