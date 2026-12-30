/* The prologue as it is seen (shared/story/encounters/story/prologue.js, stage field `scene`), on a map of its own: a road through the Blighted March drawn for it
   (tools/art/prologueRoad.py, the map's own objects laid beside it by hand: ROADSIDE), the same in every world and never part of one. Seen from above, as the
   overworld is: madmen and magic addicts chained together in two files march south, laughing, legionaries as shackled as they are ahead and at their sides, and
   the player is one of the file. The man ahead of the player drops dead and is dragged on by the chain; the player's chain glows, and breaks; the rest walk round
   them and are gone. The road has no end: it repeats every LOOP pixels.

   A stage names its beat: scene: { beat, at, sfx }: `at` is the second of the beat at which its event happens (the fall, the break), with its sound
   (EncounterController keeps the clock). Everything is in map pixels (a tile is 32), y growing southwards.

   beats, in order:  enter   the empty road, and the convoy coming down it      march   the camera with the player
                     turn    the man ahead looks round at the player            guards  the two who lead           stare   closer: they do not turn their heads
                     fall    the man ahead drops                                drag    he is dragged on (`yank`: the player had stopped, and is pulled along too)
                     snap    the chain breaks                                   pass    the rest walk by           alone   the empty road again */

export const BEATS = ['enter', 'march', 'turn', 'guards', 'stare', 'fall', 'drag', 'snap', 'pass', 'alone'];

const MID = 416, LOOP = 2048;                            // the middle of the road in its picture; how long the road is before it repeats (two pictures)
const FILE = 26, ROW = 54, SIDE = 84;                    // from the middle to a file, from one man to the next, to the guards walking beside
const SPEED = 42, STEP_FPS = 8.6;                        // map pixels a second, and the frames of the walk that keep the feet on the ground
const DOWN = 0, UP = 2, WALK = 4;                        // rows of a map sprite's sheet (64 px cells, 8 a row): standing down, up; the walk is four rows on
const FEET = 52;                                         // the ground line in a 64 px cell
const NIGHT = 'rgba(16, 22, 48, 0.27)', FIRE = '255, 150, 70', CURSE = '150, 240, 190';
const LAUGHS = ['ha', 'haha', 'hee', 'hee hee', 'hahaha', 'ha ha', 'heh'], LAUGH_FONT = 'italic 600 26px "Cormorant Garamond", Georgia, serif';

/* the convoy: x from the middle of the road, `row` how many men ahead of the player */
const mad = (x, row, who, phase) => ({ who, x: x * FILE, row, phase });
const CONVOY = [
    { who: 'guard', x: -FILE, row: 6, phase: 0.4 }, { who: 'guard', x: FILE, row: 6, phase: 4.3 },
    mad(-1, 5, 'addict', 2), mad(1, 5, 'mad', 6.1), mad(-1, 4, 'mad', 5.2), mad(1, 4, 'mad', 1.3), mad(-1, 3, 'mad', 0.7), mad(1, 3, 'addict', 3.8),
    mad(-1, 2, 'addict', 6.6), mad(1, 2, 'mad', 2.4), mad(-1, 1, 'mad', 0), mad(1, 1, 'addict', 5.5),
    { who: 'player', x: -FILE, row: 0, phase: 4.6 }, mad(1, 0, 'mad', 7.1),
    mad(-1, -1, 'addict', 2.7), mad(1, -1, 'mad', 0.9), mad(-1, -2, 'mad', 7.4), mad(1, -2, 'addict', 4), mad(-1, -3, 'mad', 5.8), mad(1, -3, 'mad', 1.8),
    { who: 'guard', x: -SIDE, row: 3.4, phase: 2.2 }, { who: 'guard', x: SIDE, row: 2.5, phase: 6.4 }, { who: 'guard', x: -SIDE, row: -0.6, phase: 5 },
    { who: 'guard', x: SIDE, row: -1.5, phase: 1.1 }, { who: 'guard', x: 0, row: -4.1, phase: 3.3 }
];
const SHEETS = { guard: 'legionaryPatrolSprite', mad: 'madmanSprite', addict: 'magicAddictSprite' };
const VICTIM = CONVOY.find((m) => m.row === 1 && m.x < 0);

/* what stands beside the road, as on the map: [picture, x from the middle of the road, the line it stands on, { frames, w: a frame's width, fps, light }] */
const TORCH = { frames: 16, w: 32, fps: 10, light: 120 }, BANNER = { frames: 4, w: 32, fps: 5 };
const ROADSIDE = [
    ['objDeadTree', -236, 118], ['objStandingTorch', 146, 150, TORCH], ['objTombstone', 196, 236], ['objTombstone', 236, 252], ['objCursedGrave', 276, 232, { frames: 4, w: 32, fps: 4, light: 46, glow: '150, 90, 255' }],
    ['objTombstone', 210, 292], ['objBonePile', 254, 300], ['objDeadTree', 306, 330], ['objSmallRocks1', -166, 262], ['objTreeStump', -286, 300], ['objStandingTorch', -150, 420, TORCH],
    ['objRuinedCarriageLooted', 214, 520], ['objRuinedBarrel', 170, 536], ['objWheelbarrow1', 282, 552], ['objAncientSkeleton', -224, 540], ['objDeadTree', -312, 610], ['objAftermath', -176, 640],
    ['objWaypointAlterian', 150, 700, BANNER], ['objBoulder2', 262, 716], ['objSmallRocks2', 226, 742], ['objDeadTree', 248, 860], ['objCastleHouseRuin', -262, 910], ['objSmallRocks1', -166, 934], ['objStandingTorch', -146, 760, TORCH],
    ['objBonePile', 176, 960], ['objStandingTorch', 148, 1010, TORCH], ['objTreeStump', 300, 1030], ['objScarecrow', -204, 1080], ['objWoodenFenceFallen', -260, 1096], ['objDeadTree', -300, 1190], ['objStrangeObelisk', 236, 1200],
    ['objTombstone', -190, 1260], ['objTombstone', -236, 1246], ['objStandingTorch', -148, 1330, TORCH], ['objGreatSkeleton', 262, 1420], ['objBonePile', 190, 1452], ['objDeadTree', -246, 1470], ['objBoulder1', -186, 1540],
    ['objWaypointAlterian', -152, 1620, BANNER], ['objStandingTorch', 146, 1600, TORCH], ['objDeadTree', 292, 1640], ['objAftermath', 186, 1700], ['objAncientSkeleton', 236, 1770], ['objRuinedCarriageLooted', -232, 1800],
    ['objRuinedBarrel', -186, 1822], ['objTreeStump', -300, 1870], ['objDeadTree', 226, 1920], ['objStandingTorch', -150, 1890, TORCH], ['objSmallRocks2', 170, 1980], ['objDeadTree', -300, 2010]
];

/* where the camera looks in each beat: from the middle of the road, and how many men ahead of the player; and how many screen pixels a map pixel is */
const CAMERA = { march: [-6, 0, 3], turn: [-16, 0.4, 4], guards: [0, 5.2, 3], stare: [0, 5.7, 4], fall: [-10, 0.7, 4], drag: [-6, 0.6, 3], snap: [-16, 0.4, 4], pass: [-8, 0, 3], alone: [-16, 0, 4] };
const LOOK_Y = 452;                                      // the line of the screen the camera's middle lies on, above the glass the words are on

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const isAfter = (beat, other) => BEATS.indexOf(beat) > BEATS.indexOf(other);

export class ConvoyScene {
    constructor(loader) {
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
        this.laughs = [];    // what drifts off the madmen as they walk
        this.nextLaugh = 0;
        this.broke = false;
        this.stopping = 0;
        this.clock = 0;
        this.men = [];
    }

    /** One frame's worth of walking. `scene`: { beat, t (seconds into the beat), at, yank, dead }; `id` names this playing of the encounter (a new one starts over).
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

        const fell = isAfter(beat, 'fall') || scene.dead ? 1 : beat === 'fall' ? clamp01((t - at) / 0.5) : 0;
        const reel = beat === 'fall' ? clamp01(t / Math.max(0.1, at)) * (1 - fell) : 0;
        const pull = scene.yank && beat === 'drag' ? (t < 0.9 ? -20 * ease(t / 0.9) : -20 * (1 - clamp01((t - 0.9) / 0.12))) : 0;     // stopped, and pulled off their feet
        this.men = CONVOY.map((m) => {
            const hero = m.x === -FILE && m.row <= 0 && m.row > -heroes.length && Number.isInteger(m.row) ? heroes[-m.row] : null;
            const y = this.y + m.row * ROW + (hero ? pull * (m.row ? 0.5 : 1) : this.gone);
            // those behind walk round whoever has stopped
            const near = this.broke && !hero && m.x < 0 ? Math.max(0, ...heroes.map((h, i) => 1 - Math.abs(y - (this.y - i * ROW)) / 58)) : 0;
            const man = { ...m, hero, x: m.x - ease(clamp01(near * 1.5)) * (m.x < -FILE ? 22 : 34), y, still: !!hero && this.stopping >= 1, fell: 0, reel: 0 };
            if (m === VICTIM) { man.fell = fell; man.reel = reel; man.turned = beat === 'turn'; }
            return man;
        });

        const [cx, row, z] = CAMERA[beat] || CAMERA.march, to = beat === 'enter' ? { x: 0, y: null, z: 3 } : { x: cx, y: row * ROW, z };
        const c = this.cam || (this.cam = { x: 0, y: 0, z: 3, wait: this.y + 6.4 * ROW + 175 }), k = 1 - Math.exp(-dt * 2);
        if (to.y === null && this.y < c.wait) c.y = c.wait - this.y;                   // it waits on the empty road until the player has come this far
        else { c.y += ((to.y || 0) - c.y) * k; c.wait = 0; }
        c.x += (to.x - c.x) * k; c.z += (to.z - c.z) * k;

        if (snapped && beat === 'snap') this.burst();
        this.laugh(scene, dt);
        for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; s.vh -= 260 * dt; if (s.h < 0) { s.h = 0; s.vh *= -0.3; s.vx *= 0.5; s.vy *= 0.5; } }
        this.sparks = this.sparks.filter((s) => s.t < s.life);
    }

    burst() {
        for (let i = 0; i < 28; i++) { const a = Math.random() * Math.PI * 2, v = 10 + Math.random() * 70; this.sparks.push({ x: -FILE, y: this.y + 14, h: 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vh: 30 + Math.random() * 90, t: 0, life: 0.6 + Math.random(), iron: i % 3 === 0 }); }
    }

    /** One of them laughs, every now and then; the man who is about to die more than anybody, until he stops. */
    laugh({ beat, t = 0, at = 0 }, dt) {
        for (const l of this.laughs) l.t += dt;
        this.laughs = this.laughs.filter((l) => l.t < l.life);
        if ((this.nextLaugh -= dt) > 0 || beat === 'alone') return;
        const dying = beat === 'fall' && t < at - 0.6, his = dying && Math.random() < 0.65;
        const who = this.men.filter((m) => !m.hero && m.who !== 'guard' && !m.fell && !(beat === 'fall' && m.row === VICTIM.row && m.x < 0 && !dying) && !this.laughs.some((l) => l.row === m.row && l.file === Math.sign(m.x) && l.t < 0.9));
        const m = his ? VICTIM : who[Math.floor(Math.random() * who.length)];
        this.nextLaugh = his ? 0.4 : 0.22 + Math.random() * 0.4;
        if (m) this.laughs.push({ row: m.row, file: Math.sign(m.x), t: 0, life: 2, text: LAUGHS[Math.floor(Math.random() * LAUGHS.length)], dx: Math.random() * 12 - 6, sway: Math.random() * 6 });
    }

    /* ---- drawing ---- */
    sx(x) { return Math.round((x - this.cam.x) * this.cam.z + this.w / 2); }
    sy(y) { return Math.round((y - this.y - this.cam.y) * this.cam.z + LOOK_Y); }

    draw(ctx, w, h, alpha) {
        const road = this.loader && this.loader.get('prologueRoad');
        if (!road || !this.cam) return false;
        this.w = w; this.h = h;
        const z = this.cam.z, H = road.height;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = false;
        const top = this.y + this.cam.y - LOOK_Y / z, bottom = top + h / z;
        for (let n = Math.floor(top / H); n * H < bottom; n++) ctx.drawImage(road, this.sx(-MID), this.sy(n * H), Math.ceil(road.width * z), Math.ceil(H * z) + 1);

        // everything that stands on the ground, the further off first
        const list = [], lights = [];
        for (let n = Math.floor((top - 40) / LOOP); n * LOOP < bottom + 200; n++) for (const [key, x, y, o = {}] of ROADSIDE) {
            const Y = y + n * LOOP; if (Y < top - 4 || Y > bottom + 170) continue;
            list.push({ y: Y, key, x, o });
            if (o.light) lights.push({ x, y: Y - (o.glow ? 12 : 46), r: o.light, rgb: o.glow || FIRE, flicker: 0.9 + 0.1 * Math.sin(this.clock * 11 + y) * Math.sin(this.clock * 6.3 + y) });
        }
        for (const m of this.men) if (m.y > top - 10 && m.y < bottom + 70) list.push({ y: m.y + (m.fell ? -20 : 0), m });
        list.sort((a, b) => a.y - b.y);
        this.drawTufts(ctx, top, bottom);
        for (const it of list) if (it.m) { this.drawMan(ctx, it.m, alpha); this.drawChain(ctx, it.m, alpha); } else this.drawThing(ctx, it);
        ctx.globalAlpha = alpha;
        this.drawSparks(ctx, alpha);
        this.drawDark(ctx, w, h, lights, alpha);
        this.drawLaughs(ctx, alpha);
        const { beat, t = 0, at = 0 } = this.scene, f = beat === 'snap' && t >= at ? 1 - clamp01((t - at) / 0.5) : 0;
        if (f > 0) { ctx.globalAlpha = alpha * f * 0.8; ctx.fillStyle = `rgb(${CURSE})`; ctx.fillRect(0, 0, w, h); }
        ctx.restore();
        return true;
    }

    drawThing(ctx, { key, x, y, o }) {
        const img = this.loader.get(key); if (!img) return;
        const z = this.cam.z, fw = o.w || img.width, f = o.frames ? Math.floor(this.clock * o.fps + y) % o.frames : 0;
        ctx.fillStyle = 'rgba(8, 10, 16, 0.38)';
        ctx.beginPath(); ctx.ellipse(this.sx(x), this.sy(y - 3), Math.min(fw, 110) * 0.36 * z, Math.min(fw, 110) * 0.1 * z, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(img, f * fw, 0, fw, img.height, this.sx(x - fw / 2), this.sy(y - img.height), Math.ceil(fw * z), Math.ceil(img.height * z));
    }

    drawTufts(ctx, top, bottom) {
        const z = this.cam.z, imgs = [1, 2, 3].map((n) => this.loader.get(`objBlightGrass${n}`));
        for (let r = Math.floor(top / 32); r * 32 < bottom; r++) for (let c = 0; c < 18; c++) {
            const n = Math.abs(Math.sin((((r % 64) + 64) % 64) * 12.9898 + c * 78.233) * 43758.5453) % 1, x = (c < 9 ? -148 - c * 32 : 116 + (c - 9) * 32), img = imgs[Math.floor(n * 100) % 3];
            if (n < 0.45 && img) ctx.drawImage(img, this.sx(x), this.sy(r * 32), Math.ceil(32 * z), Math.ceil(32 * z));
        }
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

    drawMan(ctx, m, alpha) {
        const img = this.sheet(m.hero ? m.hero.spriteOverworld : SHEETS[m.who]); if (!img) return;
        const z = this.cam.z, step = Math.floor(this.clock * STEP_FPS + m.phase) % 8, down = ease(m.fell);
        const row = m.still ? DOWN : (m.turned ? UP : DOWN) + WALK, f = m.still ? Math.floor(this.clock * 5) % 8 : m.fell ? 0 : m.turned ? 7 - step : step;
        const laugh = !m.hero && m.who !== 'guard' && !m.fell && Math.sin(this.clock * 1.3 + m.phase * 2) > 0 ? Math.round(Math.abs(Math.sin(this.clock * 17 + m.phase))) : 0;
        const X = m.x + Math.sin(this.clock * 8) * 5 * m.reel, Y = m.y;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
        ctx.beginPath(); ctx.ellipse(this.sx(X - down * 14), this.sy(Y - 2 - down * 5), (13 + down * 10) * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        const bump = m.fell >= 1 ? Math.round(Math.sin(this.clock * 9) * Math.sin(this.clock * 4.3)) : 0;
        ctx.translate(this.sx(X + down * 8 + bump), this.sy(Y - down * 13) - laugh * z);
        ctx.rotate(Math.sin(this.clock * 5) * 0.16 * m.reel - down * 1.45);
        ctx.drawImage(img, f * 64, row * 64, 64, 64, Math.round(-32 * z), Math.round(-FEET * z), Math.ceil(64 * z), Math.ceil(64 * z));
        ctx.restore();
    }

    /** where the chain hangs from a man's shackles, before him */
    hands(m) { return m.fell > 0.5 ? { x: m.x - 12, y: m.y - 8 } : { x: m.x, y: m.y - 13 + Math.sin(this.clock * STEP_FPS * 0.8 + m.phase) * 0.8 }; }

    /** a man's irons, and the chain from them to the man ahead of him (who is drawn after, over its end) */
    drawChain(ctx, m, alpha) {
        const { beat, t = 0, at = 0 } = this.scene, a = this.hands(m), guard = m.who === 'guard' && !m.hero, mine = m.hero && m.row === 0;
        const glow = mine && beat === 'snap' && t < at ? clamp01(t / at) : 0;
        ctx.globalAlpha = alpha;
        if (!m.turned && m.fell < 0.5) { this.links(ctx, { x: m.x - 12, y: m.y - 15 }, a, 0, glow); this.links(ctx, { x: m.x + 12, y: m.y - 15 }, a, 0, glow); }   // from wrist to wrist
        if (guard) this.light(ctx, m.x, m.y - 14, 16, 0.4 + 0.2 * Math.sin(this.clock * 2.2 + m.phase));
        if (mine && this.broke) this.light(ctx, m.x, m.y - 14, 14, 0.25 + 0.15 * Math.sin(this.clock * 3));
        const next = this.men.find((o) => o.x < 0 === m.x < 0 && Math.abs(CONVOY[this.men.indexOf(o)].x) === FILE && o.row === m.row + 1);
        if (Math.abs(CONVOY[this.men.indexOf(m)].x) !== FILE) return;
        if (next && !(this.broke && (m.hero || next.hero))) {
            const b = next.fell > 0.5 ? { x: next.x - 4, y: next.y - 14 } : { x: next.x, y: next.y - 24 };
            this.links(ctx, a, b, 2 + Math.sin(this.clock * 3 + m.phase) * 1.5, glow, glow > 0);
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
        if (burn) this.light(ctx, a.x + (b.x - a.x) * 0.4, a.y + (b.y - a.y) * 0.4, 8 + 26 * glow, 0.85 * glow);
    }

    light(ctx, x, y, r, a, rgb = CURSE) {
        const X = this.sx(x), Y = this.sy(y), R = r * this.cam.z, g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, `rgba(${rgb}, ${a})`); g.addColorStop(0.35, `rgba(${rgb}, ${a * 0.35})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(X - R, Y - R, R * 2, R * 2); ctx.restore();
    }

    /** the night, with holes in it where a fire burns; drawn small and stretched, as soft as light is */
    drawDark(ctx, w, h, lights, alpha) {
        const Q = 8, c = this._dark || (this._dark = document.createElement('canvas')), g = c.getContext('2d');
        if (c.width !== w / Q) { c.width = Math.ceil(w / Q); c.height = Math.ceil(h / Q); }
        g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.fillStyle = NIGHT; g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r, a) => { const X = this.sx(x) / Q, Y = this.sy(y) / Q, R = r * this.cam.z / Q, f = g.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(0.5, `rgba(0,0,0,${a * 0.5})`); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(X - R, Y - R, R * 2, R * 2); };
        for (const l of lights) hole(l.x, l.y + 24, l.r * 1.25, 0.85 * l.flicker);
        for (const m of this.men) if (m.hero) hole(m.x, m.y - 20, 90, 0.7);               // (whoever is played is never lost in it)
        ctx.save();
        ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(c, 0, 0, w, h);
        ctx.restore();
        ctx.globalAlpha = alpha;
        for (const l of lights) this.light(ctx, l.x, l.y + 6, l.r * 0.8, 0.3 * l.flicker, l.rgb);
    }

    drawLaughs(ctx, alpha) {
        ctx.save();
        ctx.font = LAUGH_FONT; ctx.textAlign = 'center';
        for (const l of this.laughs) {
            const m = this.men.find((o) => o.row === l.row && !o.hero && Math.sign(o.x) === l.file && o.who !== 'guard'); if (!m) continue;
            const u = l.t / l.life, x = this.sx(m.x + l.dx) + Math.sin(l.t * 2 + l.sway) * 5, y = this.sy(m.y - 44) - u * 46;
            ctx.globalAlpha = alpha * 0.9 * clamp01(u * 6) * clamp01((1 - u) * 2);
            ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5, 7, 12, 0.8)'; ctx.strokeText(l.text, x, y);
            ctx.fillStyle = '#d5e2da'; ctx.fillText(l.text, x, y);
        }
        ctx.restore();
    }

    drawSparks(ctx, alpha) {
        const z = this.cam.z;
        for (const s of this.sparks) {
            ctx.globalAlpha = alpha * (1 - s.t / s.life);
            ctx.fillStyle = s.iron ? '#a3a8b3' : `rgb(${CURSE})`;
            ctx.fillRect(this.sx(s.x), this.sy(s.y - s.h), (s.iron ? 2 : 1) * z, z);
        }
    }
}
