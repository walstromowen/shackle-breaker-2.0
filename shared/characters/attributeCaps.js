// shared/characters/attributeCaps.js: soft and hard caps on the attributes, as in Dark Souls, Bloodborne and Elden Ring.
//
// An attribute's points are worth less the higher it climbs: every point up to the first soft cap counts in full, then each point counts for
// RATES[1] of one up to the second, RATES[2] up to the third, and RATES[3] up to the hard cap; past the hard cap (gear can carry an attribute
// there) a point counts for nothing, and the level-up screen will not raise one past it. Pouring every point into one attribute stops paying
// off around the first soft cap, so a character who spreads them (a hybrid) is not left behind.
//
// It weighs what an attribute GIVES (StatCalculator: max HP, attack and defense, the stamina and insight pools and their recovery). The
// attribute's own number is unchanged: it is what the screens show, what weapon requirements and encounter skill rolls read. Beasts and other
// creatures on the enemy rules (StatCalculator.usesEnemyScaling) are not capped: their attributes are tuned as they are.
export const ATTRIBUTE_CAPS = {
    SOFT: [25, 40, 60],          // the soft caps: where each point starts to count for less
    RATES: [1, 0.6, 0.3, 0.1],   // what a point is worth below the first soft cap, between the first and second, the second and third, and past the third
    HARD: 99,                    // the hard cap: no point is spent past it, and past it a point is worth nothing
};

/** What `value` points of an attribute are worth, after the soft caps (the hard cap stops it). */
export function effectiveAttribute(value, caps = ATTRIBUTE_CAPS) {
    const v = Math.min(Math.max(0, value || 0), caps.HARD);
    const edges = [0, ...caps.SOFT, caps.HARD];
    let worth = 0;
    for (let i = 0; i < edges.length - 1; i++) {
        if (v <= edges[i]) break;
        worth += (Math.min(v, edges[i + 1]) - edges[i]) * caps.RATES[i];
    }
    return worth;
}

/** What the next point of an attribute that has `value` now is worth (1 = a full point, 0 at the hard cap). */
export function nextPointRate(value, caps = ATTRIBUTE_CAPS) {
    const v = Math.max(0, value || 0);
    if (v >= caps.HARD) return 0;
    const i = caps.SOFT.findIndex((s) => v < s);
    return caps.RATES[i < 0 ? caps.SOFT.length : i];
}

/** The attributes with each one's points weighed by the caps (the keys given; anything else on the object is kept as it is). */
export function cappedAttributes(stats, keys = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'], caps = ATTRIBUTE_CAPS) {
    const out = { ...stats };
    for (const k of keys) out[k] = effectiveAttribute(stats[k], caps);
    return out;
}

/** A short line for the help cards: where the caps are and what a point is worth past each. */
export function capsSummary(caps = ATTRIBUTE_CAPS) {
    const pct = (r) => `${Math.round(r * 100)}%`;
    const [a, b, c] = caps.SOFT;
    return `full value to ${a}, then ${pct(caps.RATES[1])} to ${b}, ${pct(caps.RATES[2])} to ${c}, ${pct(caps.RATES[3])} to the hard cap of ${caps.HARD}.`;
}
