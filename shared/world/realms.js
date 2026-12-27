/* THE CONTINENTS, as the world map names them, and the lands (biomes) each is made of. A river belongs to none: it runs between them.
   Where they lie is worldMap.js's business; a world without its map (an old save) has them wherever their biomes are. */
export const REALMS = {
    ALTUS: { name: 'Altus Kingdom', lands: ['PLAINS', 'CAPITAL_BLIGHT', 'CASTLE_GROUNDS', 'MARIONETTE_FOREST', 'MARIONETTE_BOG'] },
    SHIFTING_SANDS: { name: 'Shifting Sands', lands: ['DESERT'] },
    PANZERIA: { name: 'Panzeria', lands: ['SNOWY_MOUNTAINS', 'OUTPOST_GROUNDS'] },
    NAMUH: { name: 'Namuh', lands: ['NAMUH_WASTES', 'NAMUH_RAVINE', 'SEA_OF_GLASS'] },
    INFERNUS: { name: 'Infernus', lands: ['CRATERS', 'CRATER_POOL'] },
    MILKY_SEA: { name: 'Milky Sea', lands: ['OCEAN'] },
};
const OF = new Map(Object.values(REALMS).flatMap((r) => r.lands.map((id) => [id, r])));

/** The continent a biome (its id) belongs to: { name, lands }, or null (a river, an interior). */
export const realmOf = (biomeId) => OF.get(biomeId) || null;

const EACH = 16;       // tiles between the places looked at
const LEAST = 5;       // of them seen before a continent is named

/** What has been seen of every continent: a Map of realm -> [[col, row], ..], one place in every EACH x EACH tiles. `known` (a Map the caller keeps for the
 *  world) holds what is already looked up, so a map that has grown costs only what is new. */
export function realmSpots(terrain, explored, known = new Map()) {
    const spots = new Map();
    for (const key of explored.regions.keys()) {
        const [rx, ry] = key.split(',').map(Number);
        for (let y = ry * 64 + EACH / 2; y < ry * 64 + 64; y += EACH) for (let x = rx * 64 + EACH / 2; x < rx * 64 + 64; x += EACH) {
            if (!explored.has(x, y)) continue;
            const k = x + ',' + y;
            if (!known.has(k)) known.set(k, terrain.ocean && terrain.ocean.river(x, y) ? null : realmOf(terrain._naturalBiomeAt(x, y).id));
            const realm = known.get(k);
            if (realm) { if (!spots.has(realm)) spots.set(realm, []); spots.get(realm).push([x, y]); }
        }
    }
    for (const [realm, at] of spots) if (at.length < LEAST) spots.delete(realm);
    return spots;
}

/** Where the names go on the part of the map in view (`view`: { left, right, top, bottom } in tiles): [{ realm, col, row, half }], the most seen first. A name
 *  stands on seen land of its own continent, as near the middle of what is in view of it as there is any; `half` is how far that reaches to the west or the
 *  east of it, in tiles. */
export function realmLabels(spots, view = null) {
    const inView = [...spots].map(([realm, at]) => [realm, view ? at.filter(([x, y]) => x > view.left && x < view.right && y > view.top && y < view.bottom) : at]);
    return inView.filter(([, at]) => at.length).sort((a, b) => b[1].length - a[1].length).map(([realm, at]) => {
        const mx = at.reduce((s, p) => s + p[0], 0) / at.length, my = at.reduce((s, p) => s + p[1], 0) / at.length;
        const [col, row] = at.reduce((b, p) => (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(b[0] - mx, b[1] - my) ? p : b));
        return { realm, col, row, half: at.reduce((m, p) => Math.max(m, Math.abs(p[0] - col)), EACH) };
    });
}
