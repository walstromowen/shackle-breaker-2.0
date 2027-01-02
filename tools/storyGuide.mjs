/* The main quest as a numbered story guide: every stage, its journal entry, and every screen of its dialogue with the picture it is shown with. All of the words
   come from the game (questDefinitions.js, the encounters of story/encounters/story/), so run it again after changing them:

     node tools/storyGuide.mjs | python3 tools/storyGuide.py <out.html>

   The order is in tools/storyLine.mjs. Screens are in reading order: one that several choices lead to comes after all of them. */
const story = (f) => import(new URL(`../shared/${f}`, import.meta.url));
const log = console.log; console.log = () => {};
const { encounterDefinitions: E } = await story('story/encounterDefinitions.js');
const { QuestDefinitions: Q } = await story('story/questDefinitions.js');
const { ENTITY_DEFINITIONS: N } = await story('characters/entityDefinitions.js');
const { objectiveText } = await story('story/questWords.js');

import { LINE } from './storyLine.mjs';

const MILESTONES = { nikoli_met: ['you have met Nikolai', 'you never met Nikolai'], nikoli_told: ['you told Nikolai about the hooded man', 'you did not tell Nikolai'], brothers_done: ['you have fought Jaeger before', 'you never fought Jaeger'], pursuer_done: ['you have fought Jaeger before', 'you never fought Jaeger'],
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
