// The cliff test bench: one fixed, hand-made terrain drawn by the game's own terrain renderer (BlobTerrainRenderer and MaterialTerrain),
// with every case a cliff has to get right, and the hero, a house and a pine standing on it for scale. Each change to the cliffs is
// judged on the same picture, in seconds, instead of hunting the world for a stair.
//
//   cd backend && PORT=3123 nohup node src/server.js --memory > /tmp/server.log 2>&1 &
//   node tools/art/cliffbench.js <out.png> [BIOME=PLAINS] [scale=2]
//
// The map (cells): ground (LAYER_2) everywhere; plateau A (LAYER_3) with a notch in its south edge (an inside corner and two outside
// corners) and a diagonal jog in its north-west corner; plateau B (LAYER_4) on top of it. Stairs: S, N, E and W on plateau A, and S from B
// down onto A. The page boots the game's title screen and the bench draws over it.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const out = process.argv[2] || 'cliffbench.png', biome = process.argv[3] || 'PLAINS', scale = +(process.argv[4] || 2);
// every image key the game loads (main.js), so the bench can load what the biome's tileset names
const assets = {};
for (const m of fs.readFileSync(`${ROOT}/frontend/src/main.js`, 'utf8').matchAll(/^\s+(\w+):\s*'(\.\/assets\/[^']+)'/gm)) assets[m[1]] = m[2].replace('./', '/frontend/src/');

(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto('http://localhost:3123/frontend/src/index.html');
    const W = 46, H = 28;
    const dataUrl = await p.evaluate(async ([assets, biomeId, W, H]) => {
        const { CONFIG } = await import('/shared/core/constants.js');
        const { biomeFactory } = await import('/shared/world/biomeFactory.js');
        const { BlobTerrainRenderer } = await import('/frontend/src/screens/overworld/blobTerrainRenderer.js');
        const L = CONFIG.TILE_TYPES, T = CONFIG.TILE_SIZE;
        // ---- the map
        const tiles = [];
        for (let r = 0; r < H; r++) tiles.push(new Array(W).fill(L.LAYER_2));
        const fill = (c0, r0, c1, r1, t) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) tiles[r][c] = t; };
        fill(6, 6, 33, 19, L.LAYER_3);                    // plateau A
        fill(24, 17, 29, 19, L.LAYER_2);                  // a notch in its south edge
        for (let k = 0; k < 4; k++) fill(6, 6 + k, 9 - k, 6 + k, L.LAYER_2);   // a diagonal jog at its north-west corner
        fill(13, 9, 24, 14, L.LAYER_4);                   // plateau B on top
        // ---- the stairs (the shapes of TerrainGenerator._stairShapesAt, anchored at (c, r))
        const shape = (kind, c, r) => ({
            S: { kind: 'S', ox: c - 1, oy: r - 1, w: 5, h: 3, walk: [c, r - 1, 3, 3], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] },
            N: { kind: 'N', ox: c - 1, oy: r, w: 5, h: 2, walk: [c, r, 3, 2], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] },
            E: { kind: 'E', ox: c - 2, oy: r - 2, w: 3, h: 4, walk: [c - 2, r, 3, 1], carve: [c - 2, r - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] },
            W: { kind: 'W', ox: c, oy: r - 2, w: 3, h: 4, walk: [c, r, 3, 1], carve: [c, r - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] },
        })[kind];
        const stairs = [shape('S', 10, 19), shape('N', 26, 6), shape('E', 33, 14), shape('W', 6, 15), shape('S', 18, 14)]
            .map((s, i) => ({ ...s, id: 'bench' + i, style: 0 }));
        const bio = biomeFactory.getBiome(biomeId);
        const wm = {
            seed: 1000, CHUNK_SIZE: 16,
            getTileAt: (c, r) => (r >= 0 && r < H && c >= 0 && c < W ? tiles[r][c] : L.LAYER_2),
            getBiomeAt: () => bio,
            isLevelPath: () => false,
            terrain: { getStairAt: (c, r) => stairs.find((s) => c >= s.ox && c < s.ox + s.w && r >= s.oy && r < s.oy + s.h) || null },
        };
        // ---- the images
        const imgs = new Map();
        const load = (k) => new Promise((res) => {
            if (!assets[k] || imgs.has(k)) return res();
            const im = new Image();
            im.onload = im.onerror = () => res();
            im.src = assets[k];
            imgs.set(k, im);
        });
        const keys = new Set();
        const walk = (o) => { for (const v of Object.values(o || {})) { if (typeof v === 'string') keys.add(v); else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v); } };
        walk(bio.blobTileset);
        keys.add('plainsCliffStairs');
        const props = ['p17AbandonedStoneHouse', 'p17PineTree', 'p17Boulder1'];
        props.forEach((k) => keys.add(k));
        await Promise.all([...keys].map(load));
        const loader = { get: (k) => imgs.get(k) };
        // ---- draw
        const cv = document.createElement('canvas');
        cv.width = W * T;
        cv.height = H * T;
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        const blob = new BlobTerrainRenderer(loader, CONFIG);
        const bounds = { startCol: 0, endCol: W, startRow: 0, endRow: H };
        for (let i = 0; i < 3; i++) blob.render(g, wm, bounds, 0, 0, 1, 0);   // (the first passes bake the chunks)
        // things standing on it, for scale: their foot on the bottom of their cell
        const put = (k, c, r) => { const im = imgs.get(k); if (im && im.width) g.drawImage(im, c * T, (r + 1) * T - im.height); };
        put('p17AbandonedStoneHouse', 36, 24);
        put('p17PineTree', 27, 12);
        put('p17Boulder1', 30, 16);
        // the hero (the first frame of its sheet: 64 x 64, its feet 9 rows above the frame's bottom)
        const hero = new Image();
        await new Promise((res) => { hero.onload = hero.onerror = res; hero.src = '/frontend/src/assets/sprites/hooded_stranger/hooded_stranger_sprite.png'; });
        for (const [c, r] of [[11, 18], [19, 13], [31, 15], [7, 15], [27, 7], [16, 21], [34, 22]]) g.drawImage(hero, 0, 0, 64, 64, c * T - 16, (r + 1) * T - 55, 64, 64);
        return cv.toDataURL('image/png');
    }, [assets, biome, W, H]);
    const png = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(out, png);
    if (scale !== 1) {
        // (a nearest-neighbour blow-up, so single pixels can be judged)
        const big = await p.evaluate(async ([src, s]) => {
            const im = new Image();
            await new Promise((res) => { im.onload = res; im.src = src; });
            const cv = document.createElement('canvas');
            cv.width = im.width * s;
            cv.height = im.height * s;
            const g = cv.getContext('2d');
            g.imageSmoothingEnabled = false;
            g.drawImage(im, 0, 0, cv.width, cv.height);
            return cv.toDataURL('image/png');
        }, [dataUrl, scale]);
        fs.writeFileSync(out.replace(/\.png$/, `_x${scale}.png`), Buffer.from(big.split(',')[1], 'base64'));
    }
    console.log('errors:', errs.join('\n') || 'none');
    await b.close();
})();
