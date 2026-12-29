// frontend/src/screens/overworld/patrolSight.js: the ground the patrols are watching, tinted on the map: step on it and you are seen. The overworld says
// which cells (OverworldController.updatePatrolSight: the very ones that count); each fades in and out, so a zone glides after a patrol that walks
// or turns. Drawn on the ground, under everything that stands on it, by MapRenderer.
const INK = '232, 70, 44', FILL = 0.24, EDGE = 0.75;
const IN = 6, OUT = 5;      // how fast a cell comes and goes (shares a second)

export const patrolSight = {
    cells: new Map(),       // 'col,row' -> { c, r, a: how lit (0..1), on }
    world: null,

    /** `zones`: the cells each patrol watches now, [[col, row], ...] for each. */
    update(dt, zones, world) {
        if (world !== this.world) { this.cells.clear(); this.world = world; }   // (another map)
        for (const cell of this.cells.values()) cell.on = false;
        for (const zone of zones) for (const [c, r] of zone) {
            const key = `${c},${r}`, cell = this.cells.get(key);
            if (cell) cell.on = true;
            else this.cells.set(key, { c, r, a: 0, on: true });
        }
        for (const [key, cell] of this.cells) {
            cell.a = Math.max(0, Math.min(1, cell.a + dt * (cell.on ? IN : -OUT)));
            if (!cell.a && !cell.on) this.cells.delete(key);
        }
    },

    draw(ctx, camX, camY, scale, tile) {
        if (!this.cells.size) return;
        const at = (n, cam) => Math.floor((n * tile - cam) * scale), px = Math.max(2, Math.round(scale * 2));
        const lit = (c, r) => { const cell = this.cells.get(`${c},${r}`); return cell ? cell.a : 0; };
        ctx.save();
        for (const { c, r, a } of this.cells.values()) {
            const x = at(c, camX), y = at(r, camY), x1 = at(c + 1, camX), y1 = at(r + 1, camY);
            ctx.fillStyle = `rgba(${INK}, ${(FILL * a).toFixed(3)})`;
            ctx.fillRect(x, y, x1 - x, y1 - y);
            // its edge, two pixels of the art wide, where the next cell is not watched
            for (const [dc, dr, ex, ey, w, h] of [[0, -1, x, y, x1 - x, px], [0, 1, x, y1 - px, x1 - x, px], [-1, 0, x, y, px, y1 - y], [1, 0, x1 - px, y, px, y1 - y]]) {
                const e = a - lit(c + dc, r + dr);
                if (e <= 0.05) continue;
                ctx.fillStyle = `rgba(${INK}, ${(EDGE * e).toFixed(3)})`;
                ctx.fillRect(ex, ey, w, h);
            }
        }
        ctx.restore();
    }
};
