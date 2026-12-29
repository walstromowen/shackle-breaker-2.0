// frontend/src/screens/overworld/patrolSight.js: what the patrols are watching, tinted on the map as a cone from their eyes: step into it and you are
// seen. The rule and the picture share one shape (inCone): a cell counts when its middle is in the cone (OverworldController.watches), and the cone
// is cut short where a wall, a tree or a cliff stands in the way. It glides along with a patrol that walks and swings round with one that turns.
// Drawn on the ground, under everything that stands on it, by MapRenderer.
const INK = '232, 70, 44', FILL = 0.34, FAR = 0.16, EDGE = 0.7;
const IN = 6, OUT = 5, TURN = 9, REACH = 8;      // how fast a cone comes, goes, swings round (a second) and grows or shrinks (tiles a second)
const RAYS = 48, STEP = 0.2;

/** How wide a patrol's cone is: this many tiles to either side for each tile ahead (about 40 degrees either way). */
export const SIGHT_SPREAD = 0.8;
const HALF = Math.atan(SIGHT_SPREAD);

/** Is a cell `along` tiles ahead and `across` tiles aside between the cone's two sides? */
export function inCone(along, across) {
    return along > 0 && Math.abs(across) <= along * SIGHT_SPREAD;
}

/** How far the cone of eyes that see `sight` tiles reaches, middle to middle: to the far side of the last cell straight ahead. */
export function sightReach(sight) { return sight + 0.5; }

/** The way a map character faces: a wanderer the way it walks or looks (obj._facing), another the way it was placed. */
export function facingOf(obj) { return obj._facing || (obj.character && obj.character.facing) || 'DOWN'; }

export const FACING_ANGLE = { RIGHT: 0, DOWN: Math.PI / 2, LEFT: Math.PI, UP: -Math.PI / 2 };

export const patrolSight = {
    cones: new Map(),       // the map object -> { x, y: its eyes (tiles), dir, reach, a: how lit (0..1), open, on }
    world: null,

    /** `eyes`: each patrol watching now: { obj, x, y (the middle of where it is drawn, in tiles), facing, sight, open: Set of the 'col,row' it could see } */
    update(dt, eyes, world) {
        if (world !== this.world) { this.cones.clear(); this.world = world; }   // (another map)
        for (const c of this.cones.values()) c.on = false;
        for (const e of eyes) {
            const want = FACING_ANGLE[e.facing] ?? FACING_ANGLE.DOWN, reach = sightReach(e.sight);
            let c = this.cones.get(e.obj);
            if (!c) this.cones.set(e.obj, c = { dir: want, reach, a: 0 });
            const turn = Math.atan2(Math.sin(want - c.dir), Math.cos(want - c.dir)), most = TURN * dt, grow = REACH * dt;
            c.dir += Math.max(-most, Math.min(most, turn));
            c.reach += Math.max(-grow, Math.min(grow, reach - c.reach));
            Object.assign(c, { x: e.x, y: e.y, open: e.open, on: true });
        }
        for (const [obj, c] of this.cones) {
            c.a = Math.max(0, Math.min(1, c.a + dt * (c.on ? IN : -OUT)));
            if (!c.a && !c.on) this.cones.delete(obj);
        }
    },

    /** How far the eyes of `c` see along `angle` (tiles) before something stands in the way. */
    _ray(c, angle) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        for (let d = 0.6; d < c.reach; d += STEP) if (!c.open.has(`${Math.floor(c.x + dx * d)},${Math.floor(c.y + dy * d)}`)) return d;
        return c.reach;
    },

    /** Is the middle of the cell (col, row) in a cone, as drawn now? */
    covers(col, row) {
        for (const c of this.cones.values()) {
            const dx = col + 0.5 - c.x, dy = row + 0.5 - c.y, angle = Math.atan2(dy, dx), off = Math.abs(Math.atan2(Math.sin(angle - c.dir), Math.cos(angle - c.dir)));
            if (c.on && (dx || dy) && off <= HALF + 1e-6 && Math.hypot(dx, dy) <= this._ray(c, angle)) return true;
        }
        return false;
    },

    draw(ctx, camX, camY, scale, tile) {
        if (!this.cones.size) return;
        const u = tile * scale;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, Math.round(scale * 2));
        for (const c of this.cones.values()) {
            const x = (c.x * tile - camX) * scale, y = (c.y * tile - camY) * scale;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let i = 0; i <= RAYS; i++) {
                const angle = c.dir - HALF + (2 * HALF * i) / RAYS, d = this._ray(c, angle) * u;
                ctx.lineTo(x + Math.cos(angle) * d, y + Math.sin(angle) * d);
            }
            ctx.closePath();
            const fill = ctx.createRadialGradient(x, y, 0, x, y, c.reach * u);
            fill.addColorStop(0, `rgba(${INK}, ${(FILL * c.a).toFixed(3)})`);
            fill.addColorStop(1, `rgba(${INK}, ${(FAR * c.a).toFixed(3)})`);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = `rgba(${INK}, ${(EDGE * c.a).toFixed(3)})`;
            ctx.stroke();
        }
        ctx.restore();
    }
};
