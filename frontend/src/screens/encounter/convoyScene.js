/* The prologue as it is seen (shared/story/encounters/story/prologue.js, stage field `scene`), from above, as the overworld is, on a map of its own that is made
   and drawn like the Blighted March (prologueMarch.js). Madmen and magic addicts chained together in two files march south by night, legionaries as shackled as
   they are ahead and at their sides, and the player is one of the file. The madman ahead of them, across from the magic addict the player is chained to, drops dead
   at the roadside; the player's chain glows, and breaks; the rest walk round them and are gone, and the player falls.

   A stage names its beat: scene: { beat, at, sfx }: `at` is the second of the beat at which its event happens (the fall, the break), with its sound
   (EncounterController keeps the clock). Everything is in map pixels (a tile is 32), y growing southwards.

   beats, in order:  enter   the empty road, and the convoy coming down it      talk    the two ahead of the player
                     fall    the madman of the two drops                        laugh   the magic addict, left over        march   the camera with the player
                     behind  the madmen behind them                             beside  the guard at their side            irons   their own chain, close
                     snap    the chain breaks                                   pass    the rest walk by                   alone   the empty road again
                     faint   the player falls, and everything goes black
   (from march to irons the player looks about: those may come again, in any order) */

import { MarchMap } from './prologueMarch.js';

export const BEATS = ['enter', 'talk', 'weaken', 'fall', 'laugh', 'march', 'behind', 'beside', 'irons', 'snap', 'pass', 'alone', 'faint'];

const FILE = 26, ROW = 54, SIDE = 84;                    // from the middle to a file, from one man to the next, to the guards walking beside
const SPEED = 42, STEP_FPS = 8.6;                        // map pixels a second, and the frames of the walk that keep the feet on the ground
const DOWN = 0, WALK = 4;                                // rows of a map sprite's sheet (64 px cells, 8 a row): standing, facing south; the walk is four rows on
const FEET = 52;                                         // the ground line in a 64 px cell
const CURSE = '150, 240, 190';
const LAMP = { hasLight: true, radius: 4, color: '255, 200, 100', maxAlpha: 0.5, flickerAmp: 0.1 };           // the light the player has about them on the map
const IRONS = { hasLight: true, radius: 2.4, color: CURSE, tint: 0.8, maxAlpha: 0.45, flickerAmp: 0.3 };   // and the glow of a legionary's shackles

const LEAVING = { hasLight: true, radius: 3.6, color: CURSE, tint: 0.55, maxAlpha: 0.85, flickerAmp: 0.5, flickerSpeed: 0.2 };   // the whispers leaving a man: a last flare about him

/* the convoy: x from the middle of the road, `row` how many men ahead of the player */
const mad = (x, row, who, phase) => ({ who, x: x * FILE, row, phase });
const CONVOY = [
    { who: 'guard', x: -FILE, row: 6, phase: 0.4 }, { who: 'guard', x: FILE, row: 6, phase: 4.3 },
    mad(-1, 5, 'addict', 2), mad(1, 5, 'mad', 6.1), mad(-1, 4, 'mad', 5.2), mad(1, 4, 'mad', 1.3), mad(-1, 3, 'mad', 0.7), mad(1, 3, 'addict', 3.8),
    mad(-1, 2, 'addict', 6.6), mad(1, 2, 'mad', 2.4), mad(-1, 1, 'addict', 5.5), mad(1, 1, 'mad', 0),
    { who: 'player', x: -FILE, row: 0, phase: 4.6 }, mad(1, 0, 'mad', 7.1),
    mad(-1, -1, 'addict', 2.7), mad(1, -1, 'mad', 0.9), mad(-1, -2, 'mad', 7.4), mad(1, -2, 'addict', 4), mad(-1, -3, 'mad', 5.8), mad(1, -3, 'mad', 1.8),
    { who: 'guard', x: -SIDE, row: 3.4, phase: 2.2 }, { who: 'guard', x: SIDE, row: 2.5, phase: 6.4 }, { who: 'guard', x: -SIDE, row: -0.6, phase: 5 },
    { who: 'guard', x: SIDE, row: -1.5, phase: 1.1 }, { who: 'guard', x: 0, row: -4.1, phase: 3.3 }
];
const DEATH = { sheet: 'madmanSpriteDeath', frames: 9, rate: 6.4, down: 6 };              // how a madman drops: he is on the ground from frame `down` on
const WEAK_REEL = 0.4, BUCKLES = [[0.56, 0.045, 3], [0.7, 0.055, 4], [0.85, 0.075, 4]];               // his legs give: [at this share of the laugh, for how long, down to this frame], where the laugh catches
const SHEETS = { guard: 'legionaryPatrolSprite', mad: 'madmanSprite', addict: 'magicAddictSprite' };
const VICTIM = CONVOY.find((m) => m.row === 1 && m.x > 0);

/* where the camera looks in each beat: from the middle of the road, and how many men ahead of the player; and how many screen pixels a map pixel is */
const CAMERA = { talk: [0, 1, 3], weaken: [8, 0.9, 3.2], fall: [16, 0.7, 3], laugh: [-10, 1, 3], march: [0, 0, 2.4], behind: [0, -1, 3], beside: [-62, -0.3, 3.4], irons: [-24, 0.3, 4], snap: [-8, 0.4, 3], pass: [0, 0, 2.4], alone: [-8, 0, 3], faint: [-20, 0, 3.4] };
const LOOK_Y = 452;                                      // the line of the screen the camera's middle lies on, above the glass the words are on

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const isAfter = (beat, other) => BEATS.indexOf(beat) > BEATS.indexOf(other);

export class ConvoyScene {
    constructor(loader, makeRenderers) {
        this.makeRenderers = makeRenderers;   // (prologueMarch.js MarchMap)
        this.loader = loader;
        this.cells = new Map();
        this.reset(null);
    }

    reset(id) {
        this.id = id;
        this.y = 0;          // where the player is on the road
        this.gone = 0;       // how far the others have gone on without them
        this.cam = null;
        this.sparks = [];
        this.broke = false;
        this.fellAt = null;  // where the madman lies
        this.stopping = 0;
        this.clock = 0;
        this.men = [];
    }

    /** One frame's worth of walking. `scene`: { beat, t (seconds into the beat), at }; `id` names this playing of the encounter (a new one starts over).
        `heroes`: the player's character, then the others who play with them (behind the player, in place of madmen). */
    update(scene, id, dt, heroes = []) {
        if (this.id !== id) this.reset(id);
        const { beat, t = 0, at = 0 } = scene;
        this.scene = scene;
        this.clock += dt;
        const broken = isAfter(beat, 'snap') || (beat === 'snap' && t >= at), snapped = broken && !this.broke;
        this.broke = this.broke || broken;
        this.stopping = clamp01(this.stopping + (broken ? dt * 2.2 : -dt * 4));      // the player's last step
        this.y += SPEED * dt * (1 - ease(this.stopping));
        this.gone += SPEED * dt * ease(this.stopping);

        // the madman weakens as he laughs (`said`: how much of it is out), his legs giving under him; staggers out of the line, and drops: on the ground at `at`.
        // Then he is dead, whatever is looked at after (fellAt)
        const drops = at - DEATH.down / DEATH.rate, weak = beat === 'weaken' ? clamp01(scene.said || 0) : 0, dead = isAfter(beat, 'fall') || (beat !== 'fall' && this.fellAt !== null), dying = dead ? DEATH.frames : beat === 'fall' ? (t - drops) * DEATH.rate : -1;
        const reel = dead ? 1 : beat === 'fall' ? WEAK_REEL + (1 - WEAK_REEL) * clamp01(t / Math.max(0.1, drops)) : WEAK_REEL * weak;
        const buckle = Math.max(0, ...BUCKLES.map(([when, wide, deep]) => Math.round(deep * Math.min(1, 1.6 * (1 - Math.abs(weak - when) / wide)))));
        // the player blacks out: down as anyone goes down on the map (their sheet's own death), on the ground at `at`; a look without one tips over
        const faint = beat === 'faint' ? clamp01((t - at) / 0.5) : 0, sway = beat === 'faint' ? clamp01(t / Math.max(0.1, at)) * (1 - faint) : 0, falling = beat === 'faint' ? (t - drops) * DEATH.rate : -1;
        this.men = CONVOY.map((m) => {
            const hero = m.x === -FILE && m.row <= 0 && m.row > -heroes.length && Number.isInteger(m.row) ? heroes[-m.row] : null;
            const y = this.y + m.row * ROW + (hero ? 0 : this.gone);
            // those behind walk round whoever has stopped
            const near = this.broke && !hero && m.x < 0 ? Math.max(0, ...heroes.map((h, i) => 1 - Math.abs(y - (this.y - i * ROW)) / 58)) : 0;
            const man = { ...m, hero, x: m.x - ease(clamp01(near * 1.5)) * (m.x < -FILE ? 22 : 34), y, still: !!hero && this.stopping >= 1, fell: hero ? faint : 0, reel: hero ? sway : 0 };
            if (hero && falling >= 0 && this.loader && this.loader.get(`${hero.spriteOverworld}Death`)) man.dying = falling;
            if (m === VICTIM && !hero) {                      // out of the line, to its side, and there he stays
                if (dying >= 0 && this.fellAt === null) this.fellAt = y;
                const leaving = weak || (beat !== 'fall' ? 0 : dying < 0 ? 1 : 1 - ease(clamp01((t - at - 0.5) / 1.8)));   // (and out, once he lies still)
                Object.assign(man, { reel, dying, leaving, buckle, x: m.x + 32 * ease(reel) + Math.sin(this.clock * 3.1) * 3 * weak, y: dying >= 0 ? this.fellAt : y });
            }
            return man;
        });

        const [cx, row, z] = CAMERA[beat] || CAMERA.march, to = beat === 'enter' ? { x: 0, y: null, z: 2.4 } : { x: cx, y: row * ROW, z };
        const c = this.cam || (this.cam = { x: 0, y: 0, z: 2.4, wait: this.y + 6.4 * ROW + 175 }), k = 1 - Math.exp(-dt * 2);
        if (to.y === null && this.y < c.wait) c.y = c.wait - this.y;                   // it waits on the empty road until the player has come this far
        else { c.y += ((to.y || 0) - c.y) * k; c.wait = 0; }
        c.x += (to.x - c.x) * k; c.z += (to.z - c.z) * k;

        if (snapped && beat === 'snap') this.burst();
        this.rained = dt;
        for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; s.vh -= 260 * dt; if (s.h < 0) { s.h = 0; s.vh *= -0.3; s.vx *= 0.5; s.vy *= 0.5; } }
        this.sparks = this.sparks.filter((s) => s.t < s.life);
    }

    burst() {
        for (let i = 0; i < 28; i++) { const a = Math.random() * Math.PI * 2, v = 10 + Math.random() * 70; this.sparks.push({ x: -FILE, y: this.y + 14, h: 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vh: 30 + Math.random() * 90, t: 0, life: 0.6 + Math.random(), iron: i % 3 === 0 }); }
    }

    /* ---- drawing ---- */
    sx(x) { return Math.floor((x - this.view.x) * this.cam.z); }
    sy(y) { return Math.floor((y - this.view.y) * this.cam.z); }

    draw(ctx, w, h, alpha) {
        if (!this.cam || !this.makeRenderers) return false;
        const map = this.map || (this.map = new MarchMap(this.makeRenderers, (walker) => { this.drawMan(ctx, walker.man); this.drawChain(ctx, walker.man); }));
        const z = map.zoom = this.cam.z, view = this.view = { x: this.cam.x - w / 2 / z, y: this.y + this.cam.y - LOOK_Y / z };
        map.update(this.rained || 0, view.x, view.y); this.rained = 0;
        this.glows = [];                                 // (what shines is laid over the night)
        ctx.save();
        ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
        // a man stands on the tile over his feet, like everyone on the map; one who has fallen lies behind whoever steps over him
        map.show(view, this.men.map((m) => ({ man: m, x: m.x - 16, y: m.y - 32 - (m.fell || m.dying > DEATH.down ? 20 : 0), light: m.hero ? LAMP : m.who === 'guard' ? IRONS : m.leaving > 0.02 ? { ...LEAVING, maxAlpha: LEAVING.maxAlpha * m.leaving } : null })));
        for (const g of this.glows) this.light(ctx, ...g);
        this.drawSparks(ctx);
        const { beat, t = 0, at = 0 } = this.scene, f = beat === 'snap' && t >= at ? 1 - clamp01((t - at) / 0.5) : 0;
        if (f > 0) { ctx.globalAlpha = f * 0.25; ctx.fillStyle = `rgb(${CURSE})`; ctx.fillRect(0, 0, w, h); }
        if (beat === 'faint') this.closeEyes(ctx, w, h, t - at);
        if (alpha < 1) { ctx.globalAlpha = 1 - alpha; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
        ctx.restore();
        return true;
    }

    /** the dark comes in from the edges, `t` seconds after the fall: black from the third second on (the fall is seen first) */
    closeEyes(ctx, w, h, t) {
        const u = ease(clamp01((t - 0.2) / 2.4)); if (u <= 0) return;
        const X = this.sx(-FILE), Y = this.sy(this.y - 14), R = (1 - u) * w * 0.7 + 1, g = ctx.createRadialGradient(X, Y, R * 0.2, X, Y, R);
        g.addColorStop(0, `rgba(0, 0, 0, ${u * u})`); g.addColorStop(1, `rgba(0, 0, 0, ${Math.min(1, u * 2.5)})`);
        ctx.globalAlpha = 1; ctx.fillStyle = u >= 1 ? '#000' : g; ctx.fillRect(0, 0, w, h);
    }

    /** a map sprite's sheet without its painted shadow: a man who falls must not take it with him */
    sheet(key) {
        if (this.cells.has(key)) return this.cells.get(key);
        const img = this.loader && this.loader.get(key); if (!img) return null;
        let out = img;
        try {
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
            const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
            for (let i = 3; i < p.length; i += 4) if (p[i] < 200) p[i] = 0;
            g.putImageData(d, 0, 0); out = c;
        } catch (e) { out = img; }
        this.cells.set(key, out); return out;
    }

    drawMan(ctx, m) {
        const upright = !m.fell && !(m.hero && m.reel), key = m.hero ? m.hero.spriteOverworld : SHEETS[m.who], img = upright ? this.loader.get(key) : this.sheet(key); if (!img) return;
        if (m.dying >= 0 || m.buckle > 0) {
            const f = m.dying >= 0 ? Math.min(DEATH.frames - 1, Math.floor(m.dying)) : m.buckle, z = this.cam.z;
            ctx.drawImage(this.loader.get(m.hero ? `${m.hero.spriteOverworld}Death` : DEATH.sheet) || img, f * 64, DOWN * 64, 64, 64, this.sx(m.x - 32), this.sy(m.y - FEET), Math.ceil(64 * z), Math.ceil(64 * z)); return;
        }
        const z = this.cam.z, step = Math.floor(this.clock * STEP_FPS + m.phase) % 8, down = ease(m.fell);
        const row = m.still ? DOWN : DOWN + WALK, f = m.fell ? 0 : m.still ? Math.floor(this.clock * 6) % 8 : step;
        if (upright) { ctx.drawImage(img, f * 64, row * 64, 64, 64, this.sx(m.x - 32), this.sy(m.y - FEET), Math.ceil(64 * z), Math.ceil(64 * z)); return; }
        const X = m.x + Math.sin(this.clock * 8) * 5 * m.reel, Y = m.y, side = m.x < 0 ? 1 : -1;   // (he falls away from the line)
        ctx.fillStyle = 'rgba(8, 10, 16, 0.4)';
        ctx.beginPath(); ctx.ellipse(this.sx(X - side * down * 14), this.sy(Y - 2 - down * 5), (13 + down * 10) * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.translate(this.sx(X + side * down * 8), this.sy(Y - down * 13));
        ctx.rotate(Math.sin(this.clock * 5) * 0.16 * m.reel - side * down * 1.45);
        ctx.drawImage(img, f * 64, row * 64, 64, 64, Math.round(-32 * z), Math.round(-FEET * z), Math.ceil(64 * z), Math.ceil(64 * z));
        ctx.restore();
    }

    /** where the chain hangs from a man's shackles, before him */
    hands(m) { return m.fell > 0.5 ? { x: m.x - (m.x < 0 ? 12 : -12), y: m.y - 8 } : { x: m.x, y: m.y - 13 + Math.sin(this.clock * STEP_FPS * 0.8 + m.phase) * 0.8 }; }

    /** a man's irons, and the chain from them to the man ahead of him (who is drawn after, over its end) */
    drawChain(ctx, m) {
        const { beat, t = 0, at = 0 } = this.scene, a = this.hands(m), guard = m.who === 'guard' && !m.hero, mine = m.hero && m.row === 0;
        const glow = mine && beat === 'snap' && t < at ? clamp01(t / at) : 0;
        if (m.fell < 0.5 && !guard && !(m.dying >= 0)) { this.links(ctx, { x: m.x - 12, y: m.y - 15 }, a, 0, glow); this.links(ctx, { x: m.x + 12, y: m.y - 15 }, a, 0, glow); }   // from wrist to wrist (a guard's irons only glow)
        if (guard) this.glows.push([m.x, m.y - 14, 16, 0.3 + 0.15 * Math.sin(this.clock * 2.2 + m.phase)]);
        if (mine && this.broke) this.glows.push([m.x, m.y - 14 + 8 * m.fell, 14, (0.25 + 0.15 * Math.sin(this.clock * 3)) * (1 - 0.6 * m.fell)]);
        const me = CONVOY[this.men.indexOf(m)], victim = this.men[CONVOY.indexOf(VICTIM)], out = victim.reel > 0.5;
        // the whispers leave him: a last flicker in his shackles
        if (m === victim && m.leaving > 0.02) this.glows.push([m.x, m.y - (m.dying > 4 ? 6 : 14), 22, 0.6 * m.leaving * (0.6 + 0.4 * Math.sin(this.clock * 31) * Math.sin(this.clock * 17))]);
        if (Math.abs(me.x) !== FILE || guard || (m === victim && out)) return;
        const ahead = (n) => this.men.find((o, i) => CONVOY[i].x === me.x && o.row === m.row + n), on = ahead(1) === victim && out ? ahead(2) : ahead(1), next = on && (on.who !== 'guard' || on.hero) ? on : null;   // (the line closes over his place)
        if (next && !(this.broke && (m.hero || next.hero))) {
            this.links(ctx, a, { x: next.x, y: next.y - 24 }, 2 + Math.sin(this.clock * 3 + m.phase) * 1.5, glow, glow > 0);
        } else if (this.broke && (m.hero || (next && next.hero))) {                       // the broken end: down from the hands, and trailing after those who walk
            this.links(ctx, a, { x: a.x + 2 + Math.sin(this.clock * 1.6) * (m.still ? 0.6 : 2), y: m.y - 1 }, 0, 0);
            if (!m.still) this.links(ctx, { x: a.x + 2, y: m.y - 1 }, { x: a.x + 5 + Math.sin(this.clock * 4) * 2, y: m.y - 16 }, 0, 0);
        }
    }

    links(ctx, a, b, sag, glow, burn = false) {
        const z = this.cam.z, n = Math.max(2, Math.round((Math.hypot(b.x - a.x, b.y - a.y) + sag) / 2.6));
        for (let i = 0; i <= n; i++) {
            const u = i / n, x = this.sx(Math.round(a.x + (b.x - a.x) * u + sag * 2 * u * (1 - u))), y = this.sy(Math.round(a.y + (b.y - a.y) * u)), g = glow * Math.max(0, 1 - Math.abs(u - 0.4) * (2.6 - glow * 2));
            const big = i % 2;
            ctx.fillStyle = '#0c0d11'; ctx.fillRect(x - (big ? 2 : 1) * z, y - (big ? 1.5 : 1) * z, (big ? 4 : 2) * z, (big ? 3 : 2) * z);
            ctx.fillStyle = g > 0.05 ? `rgb(${Math.round(130 + 100 * g)}, ${Math.round(136 + 119 * g)}, ${Math.round(146 + 80 * g)})` : big ? '#a3a8b3' : '#6d727d';
            ctx.fillRect(x - (big ? 1 : 0.5) * z, y - 0.5 * z, (big ? 2 : 1) * z, z);
        }
        if (burn) this.glows.push([a.x + (b.x - a.x) * 0.4, a.y + (b.y - a.y) * 0.4, 8 + 26 * glow, 0.85 * glow]);
    }

    light(ctx, x, y, r, a, rgb = CURSE) {
        const X = this.sx(x), Y = this.sy(y), R = r * this.cam.z, g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, `rgba(${rgb}, ${a})`); g.addColorStop(0.35, `rgba(${rgb}, ${a * 0.35})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(X - R, Y - R, R * 2, R * 2); ctx.restore();
    }

    drawSparks(ctx) {
        const z = this.cam.z;
        for (const s of this.sparks) {
            ctx.globalAlpha = 1 - s.t / s.life;
            ctx.fillStyle = s.iron ? '#a3a8b3' : `rgb(${CURSE})`;
            ctx.fillRect(this.sx(s.x), this.sy(s.y - s.h), (s.iron ? 2 : 1) * z, z);
        }
    }
}
