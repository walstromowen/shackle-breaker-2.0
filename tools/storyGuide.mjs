/* The main quest as a numbered story guide: every stage, its journal entry, and every screen of its dialogue with the picture it is shown with. All of the words
   come from the game (questDefinitions.js, the encounters of story/encounters/story/), so run it again after changing them:

     node tools/storyGuide.mjs | python3 tools/storyGuide.py <out.html>

   Only the order is written here: which encounter follows which (LINE). A scene: [when it plays, encounter, the screen it opens with, { only: [screens],
   stop: [screens it does not go on into] }]. Screens are in reading order: one that several choices lead to comes after all of them. */
const story = (f) => import(new URL(`../shared/${f}`, import.meta.url));
const log = console.log; console.log = () => {};
const { encounterDefinitions: E } = await story('story/encounterDefinitions.js');
const { QuestDefinitions: Q } = await story('story/questDefinitions.js');
const { ENTITY_DEFINITIONS: N } = await story('characters/entityDefinitions.js');
const { objectiveText } = await story('story/questWords.js');

const P = 'hooded_stranger';
const LINE = [
    { act: 'Act I', quest: null, name: 'Shackled', place: 'The Blighted March, at night', bg: 'blightedMarchBattleNightBg', scenes: [['The game opens', 'prologue', 'iron']] },
    { act: 'Act I', quest: 'shackled_stranger', place: 'A village workshop on the Altus Plains', bg: 'houseInteriorBg', scenes: [['You find the workshop with the lit forge', P, 'meet']] },
    { act: 'Act I', quest: 'stranger_garb_iron', place: 'The back of his shop', bg: 'houseInteriorBg', scenes: [['If you talk to him before making anything', P, 'waiting_garb'], ['You show him what you made', P, 'offer_shackled1']] },
    { act: 'Act I', quest: 'shackled1', place: 'The Altus Plains', bg: 'plainsBattleDayBg', scenes: [['If you talk to him before it is done', P, 'waiting_shackled1'], ['Three madmen dead, you return', P, 'turnin_shackled1']] },
    { act: 'Act I', quest: 'shackled3', place: 'The Altus Plains', bg: 'plainsBattleDuskBg', scenes: [['If you talk to him before it is done', P, 'waiting_shackled3']], after: 'Nobody is told: when the last of the casters dies, the next stage begins by itself.' },
    { act: 'Act I', quest: 'shackled7', place: 'Three old graves near the workshop', bg: 'plainsBattleNightBg', scenes: [['At the right grave', 'old_gravestone', 'his_stone'], ['You bring him the stone', P, 'turnin_shackled7']], note: 'Two of the three marked graves are the wrong ones: something else is buried there, or gets up.' },
    { act: 'Act I', quest: 'shackled_knight', place: 'The gate of his yard', bg: 'plainsBattleNightBg', scenes: [['If you go back inside', P, 'knight_waits'], ['You walk up to the knight', 'arc_knight', 'ak_meet', { stop: ['fallen'] }], ['The fight is won', 'arc_knight', 'fallen']] },
    { act: 'Act I', quest: 'shackled_altar', place: 'The mouth of a marked cave', bg: 'plainsBattleDuskBg', scenes: [['You find him waiting', P, 'meet_altar']] },
    { act: 'Act I', quest: 'shackled8', place: 'The altar in the cave', bg: 'caveBattleBg', scenes: [['You gave him the stone, and see him again', P, 'stone_given'], ['You approach the altar', 'mysterious_altar', 'approach', { only: ['approach'], pick: /meteorite|has the stone/i }], ['Darius speaks', 'mysterious_altar', 'darius_rises'], ['The fight is won', 'act_two', 'silence']] },
    { act: 'Act II', quest: 'shackled_sands', place: 'The crafting tent of a desert fort', bg: 'tentInteriorBattleBg', scenes: [['You find him in the tent', P, 'turnin_shackled8']] },
    { act: 'Act II', quest: 'stranger_fort', place: 'The desert fort', bg: 'desertBattleDayBg', scenes: [['If you talk to him before it is done', P, 'waiting_stranger_fort'], ['The fort is quiet, you return', P, 'turnin_stranger_fort']] },
    { act: 'Act II', quest: 'codey_cape', place: 'The sands outside the gate', bg: 'desertBattleDuskBg', scenes: [['If you talk to him first', P, 'waiting_codey_cape'], ['Where the tracks end', 'codey_cape', 'found'], ['You lay the cape before him', P, 'turnin_codey_cape']] },
    { act: 'Act II', quest: 'codey1', place: 'The dunes', bg: 'desertBattleNightBg', scenes: [['If you talk to him before it is done', P, 'waiting_codey1'], ['Four sand stalkers dead, you return', P, 'turnin_codey1']] },
    { act: 'Act II', quest: 'codey3', place: 'The deep desert', bg: 'desertBattleDayBg', scenes: [['If you talk to him before it is done', P, 'waiting_codey3'], ['A miragewright dies', 'mirage_vortex', 'twists'], ['You reach the place on the map', 'dry_kraken_ambush', 'stillness'], ['The fight is won', 'codey_freed', 'sinks'], ['Back in the tent', P, 'turnin_codey3']] },
    { act: 'Act III', quest: 'mentoras_camp', place: 'Mentoras’s camp, the snowy mountains', bg: 'tentInteriorSnowBattleBg',
        note: 'Who waits in the tent depends on two strangers you can meet on the way, both calling themselves Nikoli, both asking where Mentoras is. Tell only the first, or neither: version A. Tell both: version B. Tell only the second: version C.',
        scenes: [['On the way: a campfire in the snow', 'nikoli', 'meet', { stop: ['after', 'told_later', 'beast_later'] }], ['The cats are dead', 'nikoli', 'after'],
            ['On the way: the hoard of a catacomb', 'jaeger', 'waiting'],
            ['Version A: the old friends', 'nikoli', 'reunion', { stop: ['beast_later_2'] }], ['Version B: the brothers', 'nikoli', 'brothers'], ['Version B: Jaeger is beaten', 'nikoli', 'won'], ['Version C: the tent is wrecked', 'codey', 'taken']] },
    { act: 'Act III', quest: 'the_pursuer', place: 'The catacombs', bg: 'catacombsBattleBg', note: 'Only in version C, when Jaeger alone was told where Mentoras was. Otherwise the story goes straight on to the next stage.', scenes: [['If you talk to Codey first', 'codey', 'taken_waiting'], ['You reach the hoard', 'pursuer', 'captive'], ['The fight is won', 'pursuer_won', 'fled']] },
    { act: 'Act III', quest: 'heroes_council', place: 'Mentoras’s camp', bg: 'tentInteriorSnowBattleBg', scenes: [['After version C, Nikoli arrives first', P, 'council_arrived', { stop: ['council_sit_m1'] }], ['If you never met Nikoli', P, 'council_arrived_u', { stop: ['council_arrived_n1'] }], ['Around the fire', P, 'council_sit_m1']] },
    { act: 'Act III', quest: 'storm_outpost', place: 'The Panzerian outpost', bg: 'snowyMountainsBattleDayBg', scenes: [['If you talk to Mentoras in the tent', P, 'storm_m'], ['Before the gate', 'outpost_storm', 'gate'], ['The gate is open', 'outpost_breach', 'breach'], ['The garrison is down', 'outpost_yard', 'yard'], ['The outpost is taken', 'outpost_taken', 'taken']] },
    { act: 'Act III', quest: 'halls_below', place: 'The outpost’s yard', bg: 'snowyMountainsBattleDuskBg', scenes: [['You look at the hatch', 'halls_hatch', 'hatch'], ['You come back later', 'halls_hatch', 'opened']] },
    { act: 'Act III', quest: 'the_maulwurf', place: 'The Panzerian halls', bg: 'panzerianHallsBattleBg', scenes: [['The gate is open, and it is there', 'maulwurf', 'found']] },
    { act: 'Act III', quest: 'waking_the_maulwurf', place: 'The Panzerian halls', bg: 'panzerianHallsBattleBg', scenes: [['On the way back over the Great Bridge', 'jaeger_bridge', 'three'], ['The fight is won', 'jaeger_bridge_won', 'out'], ['In the outpost’s yard', 'outpost_return', 'yard'], ['The brothers face to face', 'nikoli_halls', 'face'], ['The great forge', 'great_forge', 'reach'], ['The master of the forge is dead', 'great_forge_won', 'still'], ['The old cistern', 'halls_cistern', 'kneels'], ['The armour is down', 'halls_cistern_won', 'folds'], ['You have all three', 'nikoli_halls', 'ready_n1'], ['The machine wakes', 'maulwurf', 'wake']] },
    { act: 'Act III', quest: 'the_dig', place: 'Under the walls of Altus', bg: 'caveBattleBg', scenes: [['You climb aboard', 'maulwurf', 'board'], ['The first fight is won', 'dig_kennels', 'wedge'], ['The second fight is won', 'dig_engines', 'drive'], ['The third fight is won', 'dig_deep', 'tick']], after: 'The story stops here for now: the party climbs out in the Namuh Wastes, and Act IV has no quest yet.' }
];

const MILESTONES = { nikoli_met: ['you have met Nikoli', 'you never met Nikoli'], nikoli_told: ['you told Nikoli about the hooded man', 'you did not tell Nikoli'], brothers_done: ['you have fought Jaeger before', 'you never fought Jaeger'], pursuer_done: ['you have fought Jaeger before', 'you never fought Jaeger'],
    jaeger_spared: ['Jaeger lives', 'Jaeger is dead'], stone_to_stranger: ['the hooded man has the stone', ''], stranger_met: ['', ''], darius_slain: ['', ''] };
/* a condition in plain words, '' when it says nothing the reader needs, null when the choice belongs to another part of the game */
const when = (c) => {
    if (c.type === 'has_milestone' || c.type === 'lacks_milestone') return MILESTONES[c.id] ? MILESTONES[c.id][c.type === 'has_milestone' ? 0 : 1] : c.id;
    if (c.itemId === 'grave_meteorite') return c.type === 'has_item' ? 'you have the stone' : 'you do not have the stone';
    if (c.flagId === 'stone_with_stranger') return c.type === 'context_flag_set' ? 'you gave the hooded man the stone' : 'you kept the stone';
    if (c.type === 'world_lacks_namuh') return null;   // (worlds from before the Wastes)
    if (c.type === 'has_other_party_members' || c.type === 'context_flag_set') return null;
    return '';
};
const clean = (t) => String(t || '').replace(/\[[^\]]*\]\s*/g, '').replace(/ +/g, ' ').trim();
const enemy = (id) => (N[id] && N[id].name) || id;
const foes = (p) => {
    if (p.tableId === 'darius_boss') return ['Darius the Groveler'];
    const n = new Map(); for (const e of p.enemies || []) { const k = enemy(e.id || e); n.set(k, (n.get(k) || 0) + 1); }
    return [...n].map(([k, v]) => (v > 1 ? `${v} × ${k}` : k));
};

const out = LINE.map((L, i) => {
    const n = i + 1, q = L.quest ? Q[L.quest] : null;
    const at = new Map(), scenes = [];
    let k = 0;
    for (const [title, id, first, o = {}] of L.scenes) {
        const stages = E[id].stages, seen = new Set(), order = [], stop = new Set(o.stop || []);
        const decisions = (sid) => (stages[sid].decisions || []).filter((d) => !o.pick || o.pick.test(d.text)).map((d) => ({ d, ws: (d.conditions || []).map(when) })).filter(({ ws }) => !ws.includes(null));
        const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((x) => x.results || []);
        const nexts = (sid) => decisions(sid).flatMap(({ d }) => results(d).filter((r) => r.type === 'ADVANCE_STAGE').map((r) => r.payload.stageId));
        const visit = (sid) => {
            if (seen.has(sid) || !stages[sid]) return; seen.add(sid);
            if (!o.only) for (const t of nexts(sid).reverse()) if (!stop.has(t)) visit(t);
            order.unshift(sid);
        };
        visit(first);
        scenes.push({ title, screens: order.map((sid) => {
            const s = stages[sid]; at.set(`${id}/${sid}`, `${n}.${++k}`);
            return { no: `${n}.${k}`, who: clean(s.displayText), text: clean(s.text), image: s.image ? { size: 128, col: 0, row: 0, sheet: E[id].imageSheet, ...s.image } : null,
                choices: decisions(sid).map(({ d, ws }) => {
                    const rs = results(d), to = rs.find((r) => r.type === 'ADVANCE_STAGE'), b = rs.find((r) => r.type === 'START_BATTLE');
                    return { text: clean(d.text), says: clean(d.customActionText), when: [...new Set(ws.filter(Boolean))].join(', and '), to: to && !o.only ? `${id}/${to.payload.stageId}` : null, fight: b ? foes(b.payload) : null };
                }) };
        }) });
    }
    for (const s of scenes) s.screens.forEach((c, x) => c.choices.forEach((d) => { const no = d.to ? at.get(d.to) : null; d.next = !!(no && s.screens[x + 1] && s.screens[x + 1].no === no); d.to = no; }));
    return { n, act: L.act, name: q ? q.name : L.name, place: L.place, bg: L.bg, note: L.note || '', after: L.after || '', journal: q ? q.description : '', goals: q ? q.objectives.map((x) => (objectiveText(x) || '').replace(/\.$/, '') + (x.amount > 1 && !/three/i.test(objectiveText(x)) ? ` (${x.amount})` : '')) : [], scenes };
});
process.stdout.write(JSON.stringify(out));
