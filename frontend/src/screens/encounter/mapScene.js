/* An encounter as it is seen on the map (what happens in it: shared/story/staging/staging.js). The map itself, its weather and its night are the overworld's own, drawn where
   the party stands (SceneManager.renderOverworld takes `view()`): this gives it the people in the scene and where to look, and draws over it what only a scene has: the marks
   over their heads, a thrown stone, an arrow, the dark of a night slept through. */
import { mapObjectFactory } from '../../../../shared/world/mapObjectsFactory.js';
import { Staging, DEATH } from '../../../../shared/story/staging/staging.js';
import { companyComes, companyCues, patrolCompany, patrolEncounterIds } from '../../../../shared/world/patrols.js';
import { ENTITY_DEFINITIONS } from '../../../../shared/characters/entityDefinitions.js';
import { events } from '../../../../shared/core/eventBus.js';

const T = 32, ROWS = { DOWN: 0, RIGHT: 1, UP: 2, LEFT: 3 };
const RAISE = 66;                 // art px: how far above the middle of the screen the scene is held, over the glass with the words
const VEIL = 0.32, VEIL_DT = 3.5;   // how much is left to see of a tree that stands in front of someone, and how quickly it goes that thin
const PART = 0.9;                 // seconds: how long the way back to the map takes when it is over
const LEAN = 2.2;                 // how quickly the camera goes there (a share of the way, a second)

// the marks over a head, a pixel a letter: in a small pale bubble
const MARKS = {
    '!': ['..##..', '..##..', '..##..', '..##..', '......', '..##..'],
    '?': ['.####.', '.#..#.', '....#.', '..##..', '......', '..##..'],
    '...': ['......', '......', '......', '......', '#.##.#', '#.##.#'],
    heart: ['.#..#.', '######', '######', '.####.', '..##..', '......'],
    anger: ['#....#', '.#..#.', '......', '......', '.#..#.', '#....#'],
    note: ['..###.', '..#.#.', '..#...', '..#...', '###...', '##....'],
};
const INK = { '!': '#b3261e', anger: '#b3261e', heart: '#b3365a' };
const BUBBLE = ['..########..', '.##########.', '############', '############', '############', '############', '############', '############', '############', '.##########.', '..########..', '.....##.....', '.....#......'];

export class MapScene {
    /** `host`: { world, player, followers, biomeAt(col, row) } from the overworld; `met`: the object on the map it began at, or null */
    constructor(host, definition, context = {}, here = () => true) {
        this.host = host; this.context = context;
        const p = host.player, world = host.world, at = context.stage || { col: Math.round(p.x / T), row: Math.round(p.y / T), dir: (p.direction || 'DOWN').toUpperCase() };
        const there = context.objectId || context.home || Number.isFinite(context.col) ? this.objectAt(world, context, at) : null;
        this.object = there;
        this.company = patrolEncounterIds().has(definition.id) ? patrolCompany(context) : [];   // whoever comes to a patrol's help (world/patrols.js)
        const more = this.company.map((id, i) => [`more${i + 1}`, { sprite: ENTITY_DEFINITIONS[id].spriteOverworld, at: [-4, i ? 4 : -4], out: true, fades: true }]);
        // those who go with the party (story/companions.js) are in every scene, where they were walking: one the scene has a part for (`walks`) begins it from there, too
        const along = host.shared ? [] : host.companions || [], cast = { ...(definition.cast || {}) };
        for (const c of along) if (!cast[c.name] || cast[c.name].walks) cast[c.name] = { ...(cast[c.name] || {}), sprite: c.sprite, stands: { col: c.col, row: c.row, dir: c.dir }, out: false };
        this.staging = new Staging({
            cast: definition.cast && Object.fromEntries([...Object.entries(cast), ...more].filter(([, c]) => !c.group || here(c.group))), world: { canMove: (...a) => world.canMove(...a), bare: (c, r) => !world.getObject(c, r), ...(world.terrain && world.terrain.waysOf ? world.terrain.waysOf(at.col, at.row) : {}) },
            hero: at, heading: definition.heading, from: context.from || null,
            trail: host.shared ? [] : host.followers.map((f) => ({ col: Math.round(f.x / T), row: Math.round(f.y / T), dir: f.direction })),
            // (what walks about is not on the same tile on every player's screen: in a shared encounter it stands where it was on the leader's)
            met: there ? { ...this.known(there), ...(host.shared && Number.isFinite(context.col) ? { col: context.col, row: context.row } : {}) } : this.gone(host, context),
            find: (ids, nth) => this.near(world, ids, at, nth), emit: (e, d) => events.emit(e, d),
        });
        this.cam = { x: p.x, y: p.y }; this.clock = 0; this.stageKey = null; this.drawn = new Map(); this.party = [];
    }
    /** what it began at: what stands there, or, when that one has taken a step since (a patrol), the nearest of its kind */
    objectAt(world, { col, row, objectId }, at) {
        const o = Number.isFinite(col) && world.getObject ? world.getObject(col, row) : null;
        if ((o && (!objectId || o.id === objectId)) || !objectId) return o;
        const near = this.near(world, [objectId], at); return near ? near.object : o;
    }
    /** what it began at, when that is no longer on this map (another player's encounter, a patrol gone in the meantime): as it stood there */
    gone(host, { col, row, objectId }) {
        if (!Number.isFinite(col)) return null;
        const o = objectId ? mapObjectFactory.create(objectId, col, row, host.biomeAt(col, row)) : null;
        return o ? { ...this.known(o), object: null, col, row } : { col, row };
    }
    known(o) {
        const c = o.character;
        return { object: o, col: o.col, row: o.row, w: o.w || 1, head: c && c.idle && o._drawn ? Math.min(5, Math.round(o._drawn.sx / o._drawn.fw)) : undefined, sprite: c ? o.sheet : null, frame: c ? c.frame : null, facing: o._facing || (c && (c.facing || ['DOWN', 'RIGHT', 'UP', 'LEFT'][c.row])) || 'DOWN' };
    }
    /** the nearest thing on the map of one of these kinds (`nth`: the next nearest after that, and so on) */
    near(world, ids, at, nth = 0) {
        const all = [];
        for (let r = at.row - 8; r <= at.row + 8; r++) for (let c = at.col - 10; c <= at.col + 10; c++) {
            const o = world.getObject(c, r), d = Math.hypot(c - at.col, r - at.row);
            if (o && ids.includes(o.id) && d < 13 && !all.some((a) => a.o === o)) all.push({ o, d });
        }
        const best = all.sort((a, b) => a.d - b.d)[nth];
        return best ? this.known(best.o) : null;
    }
    /** whoever was met is drawn here, not by the map, for as long as this is on; so is a thing that is gone, or has become another */
    take() {
        this.taken = this.taken || new Set();
        for (const a of this.staging.actors.values()) {
            const o = a.met ? this.object : a.found; if (!o) continue;
            o._staged = !a.thing || !!a.prop || a.alphaTo === 0; this.taken.add(o);
            o._away = !a.thing && (a.dying >= DEATH.down || Math.hypot(a.x - o.col, a.y - o.row) > 0.5);   // (the tile it stood on is free to walk on)
        }
    }
    close() { for (const o of this.taken || []) o._staged = o._away = false; for (const o of this.veiled || []) o._veil = 1; }

    /* It is over, and the map goes on where it was: no dark in between. For PART seconds what was only in the scene fades, what the map takes back comes up in its place, the
       trees that stood aside close again, and the camera goes home to the party. `people`: the party as the map draws it now, the hero first; `along`: those who go with it, by name. */
    leave(people, along = {}) {
        const world = this.host.world; this.close(); this.parting = 0; this.eye = { ...this.cam }; this.home = { ...this.cam }; this.back = [];
        for (const a of this.staging.actors.values()) {
            const p = a.hero ? people[0] : a.party ? people[a.party] : along[a.name] || null, o = a.met ? this.object : a.found;
            a.stays = !!p && Math.hypot(p.x / T - a.x, p.y / T - a.y) < 0.05;                       // (they stand where they stood: the map draws them)
            if (!o) continue;
            const there = world.getObject && world.getObject(o.col, o.row) === o;
            if (there && !a.thing && a.dying < 0) o._facing = a.dir;                                 // (whoever was spoken to goes on facing the way they were)
            if (!there && a.thing && !a.prop) { a.prop = o.id; a.made = o; }                         // a thing the scene used up: the last that is seen of it
            else if (there && !a.thing && (a.dying >= 0 || a.alpha < 1 || Math.hypot(o.col - a.x, o.row - a.y) > 0.05)) this.back.push(o);   // one the map puts back elsewhere
        }
        for (const a of this.staging.actors.values()) {                                             // the dead stay where they fell (cast `lies`), on this player's map
            const rug = world.getObject && world.getObject(a.col, a.row);                            // (on a rug, if that is where they fell)
            if (!a.lies || a.dying < DEATH.down || a.alpha < 1 || !world._placeObject || (rug && !rug.underlay && rug !== a.found)) continue;
            world._placeObject(a.col, a.row, a.lies); const o = world.getObject(a.col, a.row); if (o) { o._facing = a.dir; if (rug !== a.found) o._over = rug; a.stays = true; }
        }
        for (const o of this.back) o._veil = 0;
        for (const o of this.veiled || []) if (!this.back.includes(o)) o._veil = VEIL;
    }
    /** `dt` more seconds of that, the party at `x`, `y` (art px): false when it is done */
    partFor(dt, x, y) {
        this.parting += dt; this.clock += dt;
        const u = Math.min(1, this.parting / PART), k = u * u * (3 - 2 * u);
        this.cam.x = this.eye.x + (x - this.eye.x) * k; this.cam.y = this.eye.y + (y - this.eye.y) * k; this.share = k;
        for (const o of this.back) o._veil = k;
        for (const o of this.veiled || []) if (!this.back.includes(o)) o._veil = VEIL + (1 - VEIL) * k;
        if (u < 1) return true;
        this.close(); for (const o of this.back) o._veil = 1;
        return false;
    }
    /** what the map draws besides its own people meanwhile */
    ghosts() {
        const left = Math.max(0, 1 - this.parting / (PART * 0.75));
        return left > 0 ? this.entities().filter((e) => !e.actor.stays).map((e) => ({ ...e, isPlayer: false, light: null, alpha: e.alpha * left })) : [];
    }
    /** what is tall and stands in front of someone thins out, for as long as they are behind it */
    veil(dt) {
        const world = this.host.world, now = new Set(); this.veiled = this.veiled || new Set();
        for (const a of this.staging.actors.values()) {
            if (a.alpha <= 0.05 || (a.thing && !a.prop && !a.picture)) continue;
            const c = Math.round(a.x), r = Math.round(a.y);
            for (let y = r + 1; y <= r + 6; y++) for (let x = c - 3; x <= c + 3; x++) {
                const o = world.getObject(x, y); if (!o || o.character || o === this.object || o._staged || now.has(o) || (o.h || 1) < 2) continue;
                const w = o.w || 1, wide = o.art ? 1 : 0;
                if (o.row > r && o.row - (o.h || 1) - wide < r && a.x > o.col - 1 - wide * 0.5 && a.x < o.col + w + wide * 0.5) now.add(o);
            }
        }
        for (const o of now) this.veiled.add(o);
        for (const o of this.veiled) {
            const to = now.has(o) ? VEIL : 1, v = o._veil ?? 1; o._veil = v < to ? Math.min(to, v + VEIL_DT * dt) : Math.max(to, v - VEIL_DT * dt);
            if (o._veil >= 1 && to === 1) this.veiled.delete(o);
        }
    }
    /** where the party stands now that it is over, or null where it began (a shared encounter leaves everyone where they
     *  were, but for the one it is about, when they back away) */
    ended() { const p = this.host.player, o = this.staging.origin; return (this.host.shared && !this.staging.backed) || Math.round(p.x / T) !== o.col || Math.round(p.y / T) !== o.row ? null : this.staging.ended(); }

    /** `stage` is on screen, for `dt` more seconds; `party`: the characters shown, the one who acts first; `low`: how much of the glass is up, 0..1 */
    /** the stage as it is acted out: one that goes over into a patrol's fight by itself ends with the others coming out round the party */
    played(stage) {
        const fight = this.company.length && stage && stage.scene && stage.scene.auto && (stage.decisions || []).flatMap((d) => d.outcomes || []).flatMap((o) => o.results || []).find((r) => r.type === 'START_BATTLE');
        return fight && companyComes(fight.payload) ? { ...stage, play: [...(stage.play || []), ...companyCues(this.company)] } : stage;
    }
    update(dt, stageKey, stage, party, { low = 1, said = true } = {}) {
        this.party = party; this.clock += dt;
        if (this.host.shared) this.staging.join(party.length - 1);   // (the other players' characters; one let in later takes a place too)
        if (stageKey !== this.stageKey) { this.stageKey = stageKey; this.staging.open(stageKey, this.played(stage)); }
        this.staging.update(dt, said);
        this.take(); this.veil(dt);
        const to = this.staging.look(), k = 1 - Math.exp(-LEAN * dt);
        this.cam.x += (to.x * T - this.cam.x) * k;
        this.cam.y += (to.y * T + RAISE * low - this.cam.y) * k;
    }

    /** what the overworld draws in place of its own people and camera */
    view() {
        const jolt = this.staging.jolt, jx = jolt ? Math.sin(this.clock * 70) * 5 * jolt : 0;
        return { camera: { x: this.cam.x + jx, y: this.cam.y }, entities: this.entities(), scene: this };
    }
    entities() {
        const out = [];
        for (const a of this.staging.actors.values()) {
            if (a.thing && !a.prop && !a.picture) continue;      // (what the map draws itself: a wagon, a stone)
            const e = this.drawn.get(a.name) || {}; this.drawn.set(a.name, e);
            const sheet = a.hero ? (this.party[0] || {}).spriteOverworld : a.party ? (this.party[a.party] || {}).spriteOverworld : a.betrayer ? (this.context.betrayer || {}).spriteOverworld || this.context.betrayerSprite : a.sprite;
            if (a.alpha <= 0.01 || (!a.prop && !a.picture && !sheet)) continue;
            const jump = a.high > 0 ? a.high * a.high * 260 : a.hop > 0 ? Math.sin((a.hop / 0.32) * Math.PI) * 7 : 0, shiver = a.shake > 0 ? Math.sin(this.clock * 60 + a.x) * 1.4 : 0;
            Object.assign(e, { x: a.x * T + shiver, y: a.y * T, hitbox: { y: 0.5, h: a.picture && a.picture.flat ? -9 : a.dying >= DEATH.down ? 0.02 : 0.5 }, direction: a.dir, animState: a.state, animPhase: a.phase, idleTimer: a.idle, stand: this.staging.standing(a), frame: a.frame || undefined,
                alpha: a.alpha, remote: true, spriteKey: sheet, isPlayer: !!a.hero, light: a.hero ? this.host.player.light : a.lamp || null, under: a.hero ? this.host.player.under : false, actor: a, jump, sunk: a.sunk || 0 });
            e.draw = a.picture ? (m, x, y) => this.drawPicture(m, a, x, y) : a.prop ? (m, x, y, clock) => this.drawThing(m, a, x, y, clock) : a.dying >= 0 && (this.host.sheet ? this.host.sheet(`${sheet}Death`) : true) ? (m, x, y) => this.drawDying(m, a, sheet, x, y) : null;
            out.push(e);
        }
        return out;
    }

    drawThing(map, a, x, y, clock) {
        if (!a.made || a.made.id !== a.prop) a.made = mapObjectFactory.create(a.prop, a.col, a.row, this.host.biomeAt(a.col, a.row));
        const s = map.config.GAME_SCALE * map.resScale, by = (a.made && a.made.nudge) || { x: 0, y: 0 };
        if (a.made) map.drawObject(a.made, x + Math.round(by.x * s), y + Math.round(by.y * s), clock);
    }
    /** a drawing of its own, standing on its tile and centred on it */
    drawPicture(map, a, x, y) {
        const p = a.picture, img = map.loader.get(p.sheet), s = map.config.GAME_SCALE * map.resScale, n = p.size || 128; if (!img) return;
        const f = p.frames ? Math.floor(this.clock * (p.fps || 8)) % p.frames : 0, d = Math.ceil(n * s);
        const X = x - Math.floor(((n - T) / 2) * s), Y = y + Math.ceil(T * s) - d + Math.floor((p.flat ? (n - T) / 2 : 0) * s), c = map.ctx, flip = a.dir === 'RIGHT' && !p.flat;   // (drawn facing left)
        const sunk = Math.min(n, Math.floor(a.sunk || 0)), seen = n - sunk;
        c.save(); if (flip) { c.translate(2 * X + d, 0); c.scale(-1, 1); }
        c.drawImage(img, ((p.col || 0) + f) * n, (p.row || 0) * n, n, seen, X, Y + Math.floor(sunk * s), d, Math.ceil(seen * s)); c.restore();
    }
    /** one who falls: his sheet's own death, feet where he stood; the last frame lies there (no such sheet: he is gone) */
    drawDying(map, a, sheet, x, y) {
        const img = map.loader.get(`${sheet}Death`), s = map.config.GAME_SCALE * map.resScale; if (!img) return;
        const n = img.width / DEATH.frames, d = Math.ceil(n * s), pad = (n === 64 ? map.config.CHARACTER_FRAME.feetPad : a.frame?.feetPad) || 0;
        map.ctx.drawImage(img, Math.floor(a.dying) * n, ROWS[a.dir] * n, n, n, x - Math.floor(((n - T) / 2) * s), y + Math.ceil(T * s) - d + Math.floor(pad * s), d, d);
    }

    /** over the map and its night, on the screen (`s`: screen px to one of the art; `camera`: the art px in its top left corner) */
    drawOver(ctx, camera, s, w, h) {
        ctx.save(); ctx.imageSmoothingEnabled = false;
        const at = (x, y) => [Math.round((x * T + T / 2 - camera.x) * s), Math.round((y * T + T - camera.y) * s)];
        for (const a of this.staging.actors.values()) {
            const [x, y] = at(a.x + (a.wide - 1) / 2, a.y);
            if (a.glow) this.light(ctx, x, y - 16 * s, 46 * s * (0.92 + 0.08 * Math.sin(this.clock * 3)), Math.min(1, a.glow.t * 2.5, a.glow.dur ? (a.glow.dur - a.glow.t) * 2.5 : 1) * 0.55, a.glow.rgb);
            if (a.mark && a.alpha > 0.3) this.mark(ctx, a.mark, x, y - (this.height(a) + 4) * s, s, a.markAge);
        }
        for (const f of this.staging.flying) {
            const u = f.t / f.dur, x = f.x + (f.to.x - f.x) * u, y = f.y + (f.to.y - f.y) * u, [X, Y] = at(x, y), up = (f.kind === 'throw' ? Math.sin(u * Math.PI) * 26 : 0) + 18;
            ctx.save(); ctx.translate(X, Y - up * s);
            if (f.kind === 'throw') { ctx.fillStyle = '#2b2a28'; ctx.fillRect(-2 * s, -2 * s, 5 * s, 4 * s); ctx.fillStyle = '#8c877c'; ctx.fillRect(-s, -s, 3 * s, 2 * s); }
            else { ctx.rotate(Math.atan2(f.to.y - f.y, f.to.x - f.x)); ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-9 * s, 0, 15 * s, s); ctx.fillStyle = '#c9ccd2'; ctx.fillRect(6 * s, -s, 3 * s, 3 * s); ctx.fillStyle = '#e8e2d2'; ctx.fillRect(-10 * s, -s, 3 * s, 3 * s); }
            ctx.restore();
        }
        if (this.staging.dark > 0) { ctx.globalAlpha = this.staging.dark; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
        ctx.restore();
    }
    height(a) { return a.frame && a.frame.h > 64 ? 88 : /bear/i.test(a.sprite || '') ? 46 : /Sheepherd|Leopard/i.test(a.sprite || '') ? 32 : /hawk/i.test(a.sprite || '') ? 30 : 42; }
    mark(ctx, id, x, y, s, t) {
        const up = t < 0.16 ? (t / 0.16) * 1.25 : 1 + 0.25 * Math.max(0, 1 - (t - 0.16) / 0.12), px = s * 1.5;
        ctx.save(); ctx.translate(x, y); ctx.scale(up, up);
        const plot = (rows, ox, oy) => rows.forEach((row, r) => [...row].forEach((c, i) => c === '#' && ctx.fillRect(Math.floor((ox + i) * px), Math.floor((oy + r) * px), Math.ceil(px), Math.ceil(px))));
        ctx.fillStyle = '#17151a'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) plot(BUBBLE, -6 + dx, -13 + dy);
        ctx.fillStyle = '#efe7d6'; plot(BUBBLE, -6, -13);
        ctx.fillStyle = INK[id] || '#2b2730'; plot(MARKS[id], -3, -10);
        ctx.restore();
    }
    light(ctx, x, y, r, a, rgb) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb}, ${Math.max(0, a)})`); g.addColorStop(0.4, `rgba(${rgb}, ${Math.max(0, a) * 0.35})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
}
