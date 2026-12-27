// frontend/src/screens/overworld/groundLightning.js: lightning that strikes the ground about the party (a biome with `groundLightning`: the Glass Glacier).
//
// Every GAP seconds a cell within reach is picked, one time in AIMED the very cell the player stands on. The sand there glows for WARN seconds, brighter and
// brighter; then the bolt comes down, with its flash and its thunder close by. Whoever still stands on the cell or next to it is burnt: every member of
// the party on their feet loses HURT of their health, never the last point of it. Where it struck the sand is fused: a patch of glass that glows as it
// cools, then lies there a while. Only decoration otherwise: nothing is stored, and each player in a shared world has bolts of their own.
//
// OverworldController.update drives it (so it stands still in a fight, a talk or a menu); MapRenderer draws it: drawGround under the characters, lights()
// into the lighting pass, drawBolts over everything.
import { gameState } from '../../../../shared/core/gameState.js';
import { events } from '../../../../shared/core/eventBus.js';
import { thunderFor, playThunder } from '../../engine/thunder.js';

export const GROUND_LIGHTNING = {
    FIRST: [3, 6], GAP: [4, 9],   // seconds
    WARN: 1.4, BOLT: 0.32,
    NEAR: 2, FAR: 8,              // cells from the player
    AIMED: 0.25,
    HURT: 0.12,                   // of the greatest health
    GLASS: 50, COOL: 14,          // seconds the fresh glass lies there, and glows
};
const rnd = ([a, b]) => a + Math.random() * (b - a);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const HOT = [255, 226, 150], EMBER = [226, 104, 48], COLD = [62, 116, 125];

export class GroundLightning {
    constructor() { this.reset(); }
    reset() { this.next = null; this.strikes = []; this.glass = []; this.thunder = []; }

    /** col, row: the player; canStrike(col, row): may a bolt fall there. Returns the health lost by the party this frame (0: nobody was struck). */
    update(dt, active, col, row, canStrike = () => true) {
        const G = GROUND_LIGHTNING;
        for (const t of this.thunder) t.in -= dt;
        while (this.thunder.length && this.thunder[0].in <= 0) playThunder(this.thunder.shift());
        for (const g of this.glass) g.age += dt;
        this.glass = this.glass.filter((g) => g.age < G.GLASS);
        if (!active) { this.next = null; this.strikes = this.strikes.filter((s) => (s.t += dt) >= G.WARN && s.t < G.WARN + G.BOLT); return 0; }
        if (this.next === null) this.next = rnd(G.FIRST);
        this.next -= dt;
        if (this.next <= 0) {
            this.next = rnd(G.GAP);
            const at = this._pick(col, row, canStrike);
            if (at) this.strikes.push({ ...at, t: 0, seed: Math.floor(Math.random() * 1e6) });
        }
        let lost = 0;
        for (const s of this.strikes) {
            const before = s.t;
            s.t += dt;
            if (before >= G.WARN || s.t < G.WARN) continue;
            this.glass.push({ col: s.col, row: s.row, age: 0, seed: s.seed });
            const dx = s.col - col, dy = s.row - row;
            events.emit('LIGHTNING_STRIKE', { distance: 0.65, x: 0.5 + dx * 0.05 });   // (the light of it: softer than the storm's hardest, they come often)
            this.thunder.push(...thunderFor({ distance: 0.02 + Math.hypot(dx, dy) * 0.02, x: 0.5 + dx * 0.05 }));
            this.thunder.sort((a, b) => a.in - b.in);
            if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) lost += this._burn();
        }
        this.strikes = this.strikes.filter((s) => s.t < G.WARN + G.BOLT);
        return lost;
    }

    _pick(col, row, canStrike) {
        const G = GROUND_LIGHTNING;
        if (Math.random() < G.AIMED && canStrike(col, row)) return { col, row };
        for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2, d = G.NEAR + Math.random() * (G.FAR - G.NEAR);
            const c = col + Math.round(Math.cos(a) * d), r = row + Math.round(Math.sin(a) * d * 0.7);
            if (canStrike(c, r)) return { col: c, row: r };
        }
        return null;
    }

    _burn() {
        let lost = 0;
        for (const m of (gameState.party && gameState.party.members) || []) {
            if (!m || !(m.hp > 0)) continue;
            const n = Math.min(m.hp - 1, Math.max(1, Math.round((m.maxHp || 0) * GROUND_LIGHTNING.HURT)));
            if (n > 0) { m.modifyResource('hp', -n); lost += n; }
        }
        return lost;
    }

    /** Lights for LightingRenderer: the glowing sand, the bolt, the glass while it is hot. */
    lights() {
        const G = GROUND_LIGHTNING, out = [];
        const add = (s, radius, maxAlpha, color) => out.push({ col: s.col, row: s.row, w: 1, h: 1, light: { hasLight: true, radius, maxAlpha, color } });
        for (const s of this.strikes) {
            if (s.t < G.WARN) add(s, 1.5 + s.t, 0.2 + 0.6 * (s.t / G.WARN), '#ffe0a0');
            else add(s, 8, 1 - (s.t - G.WARN) / G.BOLT * 0.4, '#dfeaff');
        }
        for (const g of this.glass) if (g.age < G.COOL) add(g, 2.5, 0.8 * (1 - g.age / G.COOL), '#ff9a50');
        return out;
    }

    /** On the ground, under everyone: the glow before a bolt and the glass it leaves. (camX, camY) in world px; T a cell in world px. */
    drawGround(ctx, camX, camY, scale, T) {
        const G = GROUND_LIGHTNING;
        for (const g of this.glass) {
            const heat = Math.max(0, 1 - g.age / G.COOL), alpha = Math.min(1, (G.GLASS - g.age) / 6);
            const body = heat > 0.6 ? mix(EMBER, HOT, (heat - 0.6) / 0.4) : mix(COLD, EMBER, heat / 0.6);
            this._patch(ctx, g, camX, camY, scale, T, body, alpha);
        }
        for (const s of this.strikes) {
            if (s.t >= G.WARN) continue;
            const k = 0.35 + 0.65 * s.t / G.WARN, x = ((s.col + 0.5) * T - camX) * scale, y = ((s.row + 0.6) * T - camY) * scale;
            const pulse = 0.75 + 0.25 * Math.sin(s.t * (14 + 16 * k));
            // the reach of the bolt, closing in on the spot it will strike
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const [r, a] of [[1.5, 0.2], [0.95, 0.3], [0.45, 0.55]]) {
                ctx.fillStyle = css(HOT, a * k * pulse);
                ctx.beginPath(); ctx.ellipse(x, y, r * T * scale, r * T * scale * 0.72, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.strokeStyle = css([255, 240, 200], 0.35 + 0.5 * k);
            ctx.lineWidth = Math.max(2, 1.5 * scale);
            const R = (1.5 - 0.9 * s.t / G.WARN) * T * scale;
            ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
    }

    /* the fused patch: a ragged pool drawn row by row in art px, darker at its rim, a gleam across it */
    _patch(ctx, g, camX, camY, scale, T, body, alpha) {
        const H = 18, x0 = (g.col + 0.5) * T, y0 = (g.row + 0.6) * T - H / 2;
        const rim = mix(body, [10, 22, 30], 0.55), lit = mix(body, [236, 250, 246], 0.6);
        const put = (x, y, w, c) => { ctx.fillStyle = css(c); ctx.fillRect(Math.floor((x - camX) * scale), Math.floor((y - camY) * scale), Math.ceil(w * scale), Math.ceil(scale)); };
        ctx.save();
        ctx.globalAlpha *= alpha;
        for (let i = 0; i < H; i++) {
            const v = (i + 0.5) / H * 2 - 1, half = Math.round(15 * Math.sqrt(1 - v * v) + 1.6 * Math.sin(i * 0.55 + g.seed) + Math.sin(i * 0.9 + g.seed * 3));
            if (half < 2) continue;
            const off = Math.round(1.5 * Math.sin(i * 0.6 + g.seed * 2));
            put(x0 + off - half, y0 + i, half * 2, rim);
            if (i > 0 && i < H - 1 && half > 3) put(x0 + off - half + 1, y0 + i, half * 2 - 2, body);
            if (i > 3 && i < 9 && half > 6) put(x0 + off - half + 4 + (9 - i), y0 + i, 2, lit);
        }
        ctx.restore();
    }

    /** Over everything: the bolts themselves, from the top of the screen to the ground. */
    drawBolts(ctx, camX, camY, scale, T) {
        const G = GROUND_LIGHTNING;
        for (const s of this.strikes) {
            const t = s.t - G.WARN;
            if (t < 0) continue;
            const a = t < 0.08 ? 1 : t < 0.13 ? 0.35 : Math.max(0, 1 - (t - 0.13) / (G.BOLT - 0.13));   // (it flickers once)
            if (a <= 0) continue;
            const x = ((s.col + 0.5) * T - camX) * scale, y = ((s.row + 0.6) * T - camY) * scale;
            let seed = s.seed * 7 + 1;
            const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
            const path = (x0, y0, x1, y1, step, wild) => {
                const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)), pts = [[x0, y0]];
                for (let i = 1; i < n; i++) pts.push([x0 + (x1 - x0) * i / n + (r() - 0.5) * wild * Math.sin(Math.PI * i / n) + (r() - 0.5) * step * 0.7, y0 + (y1 - y0) * i / n]);
                pts.push([x1, y1]);
                return pts;
            };
            const main = path(x + (r() - 0.5) * 260, -20, x, y, 34, 150), arms = [];
            for (let i = 2; i < main.length - 3; i++) if (r() < 0.24) {
                const [bx, by] = main[i], side = r() < 0.5 ? -1 : 1, len = 60 + r() * 150;
                arms.push(path(bx, by, bx + side * len * 0.8, by + len * 0.75, 24, 24));
            }
            const stroke = (pts, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); };
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineJoin = 'miter';
            stroke(main, 26, css([90, 130, 220], 0.16 * a)); stroke(main, 13, css([130, 170, 250], 0.35 * a)); stroke(main, 5, css([240, 246, 255], a));
            for (const p of arms) { stroke(p, 9, css([110, 150, 240], 0.22 * a)); stroke(p, 2.5, css([225, 236, 255], 0.85 * a)); }
            ctx.fillStyle = css([220, 232, 255], 0.5 * a);
            ctx.beginPath(); ctx.ellipse(x, y, 1.1 * T * scale, 0.7 * T * scale, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }
}

export const groundLightning = new GroundLightning();
