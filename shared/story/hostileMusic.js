// The battle music starts when somebody turns on the player, not first when the blades are out. A stage that names no music of its own (`bgm`) plays that of the
// fight it is going to come to, when there is no way left out of it:
//   - a stage a failed roll has led to (the neighbour with his bottles: "Nineteen. It was you."), and whatever follows it;
//   - the last stage before any fight.
// A stage that wants it otherwise says so itself: `bgm: 'none'`, or a track.
const ALL = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])];
const goesTo = (o) => { const r = (o.results || []).find((x) => x && x.type === 'ADVANCE_STAGE'); return r && r.payload ? r.payload.stageId : null; };
const choices = (stage) => (stage.decisions || []).filter((d) => d.type !== 'switch_character');
const read = new WeakMap();   // an encounter's stages -> Map(stage id -> track)

function hostileStages(stages) {
    const seen = {}, out = new Map();
    /** the track of the fight that every way out of this stage comes to, or null */
    const fightOf = (id) => {
        if (id in seen) return seen[id];
        seen[id] = null;
        const stage = stages[id], ways = stage ? choices(stage).flatMap((d) => (ALL(d).length ? ALL(d) : [{}])) : [];
        let track = null;
        for (const o of ways) {
            const fight = (o.results || []).find((r) => r && r.type === 'START_BATTLE'), next = goesTo(o);
            const of = fight ? (fight.payload && fight.payload.bgm) || stage.bgm || 'none' : next ? fightOf(next) : null;
            if (!of) return null;
            track = track || of;
        }
        return (seen[id] = track);
    };
    const mark = (id) => { const track = fightOf(id); if (!track || track === 'none' || out.has(id)) return; out.set(id, track); for (const d of choices(stages[id])) for (const o of ALL(d)) if (goesTo(o)) mark(goesTo(o)); };
    for (const [id, stage] of Object.entries(stages)) {
        for (const d of choices(stage)) for (const o of d.failureOutcomes || []) if (goesTo(o)) mark(goesTo(o));
        if (choices(stage).some((d) => ALL(d).some((o) => (o.results || []).some((r) => r && r.type === 'START_BATTLE')))) mark(id);
    }
    return out;
}

/** The battle track a stage plays because somebody has turned on the player, or null. */
export function hostileBgm(stages, stageId) {
    if (!stages) return null;
    if (!read.has(stages)) read.set(stages, hostileStages(stages));
    return read.get(stages).get(stageId) || null;
}
