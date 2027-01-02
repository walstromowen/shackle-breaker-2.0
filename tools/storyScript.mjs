/* The words of every story encounter as data, for the Word script the story is rewritten in: every screen, who stands left and right on it, who speaks, its text,
   its choices, and where each choice leads. In story order (tools/storyLine.mjs), then what the main path does not pass, then the side stories.

     node tools/storyScript.mjs > script.json
     python3 tools/storyScript.py write script.json "Story Script.docx"      the document
     python3 tools/storyScript.py read  script.json "Edited.docx"            what was changed in it, compared with the game as it is now

   Reading changes nothing in the game: it lists what to change, and the encounters' own files (shared/story/encounters/story/) are edited by hand. */
import fs from 'node:fs';
import { LINE } from './storyLine.mjs';
const story = (f) => import(new URL(`../shared/${f}`, import.meta.url));
const log = console.log; console.log = () => {};
const { encounterDefinitions: E } = await story('story/encounterDefinitions.js');
const { QuestDefinitions: Q } = await story('story/questDefinitions.js');
const { ENTITY_DEFINITIONS: N } = await story('characters/entityDefinitions.js');
const { ItemDefinitions: I } = await story('items/itemDefinitions.js');
const { POSE_SETS, leftPicture } = await story('story/encounterPoses.js');
const { voiceOf } = await story('story/voiceLines.js');

const CAST = { headhunter: 'Ignacio Cuervo', garrick: 'Garrick', kagerou: 'Kagerou', osric: 'Osric', nikoli: 'Nikolai', jaeger: 'Jaeger', stranger: 'Mentoras', arc_knight: 'Arc Knight', codey: 'Codey' };
const VOICE = { MADMAN: 'Madman', MAGIC_ADDICT: 'Magic addict', NIKOLI: 'Nikolai', STRANGER: 'Mentoras', DARIUS: 'Darius', JAEGER: 'Jaeger', ARC_KNIGHT: 'Arc Knight', OSRIC: 'Osric', GARRICK: 'Garrick', KAGEROU: 'Kagerou', HEADHUNTER: 'Ignacio Cuervo', KING: 'The king' };
/* a picture's own name, where its file's says little */
const NAMES = { encounter_hooded_stranger: 'Mentoras, in his workshop', nightbladeHeroPortrait: 'Nightblade', warlordHeroPortrait: 'Warlord', jaegerShackledBattle: 'Jaeger, shackled', objHallsHatch: 'Iron hatch, shut', objHallsForge: 'Great forge', objHallsCistern: 'Old cistern', objMaulwurf: 'The Maulwurf',
    warConstructPortrait: 'Cursed Panzerian Armor', panzerkamferPortrait: 'War beast', poses_outpost: ['Outpost, the gate', 'Outpost, the horn', 'Outpost, the breach', 'War beast, dead', 'Iron hatch, open'],
    poses_dig: ['Inside the Maulwurf', 'Torn hull', 'Wedge', 'Frieze', 'Glowing shackle', 'The rift', 'Sitting in the Maulwurf', 'The coat', 'Living coal', 'Armor, kneeling', 'Armor, folded'], poses_betrayal: ['Companion, lying', 'Companion, staring', 'Companion, rising'], poses_found: ['Hands', 'Torn cape'],
    encounter_prologue: { '0,0': 'Your bound hands', '1,0': 'Madmen', '2,0': 'A guard', '0,1': 'Broken shackle', '2,1': 'Open shackle' }, encounter_dry_kraken: { '0,0': 'Sand vortex', '1,0': 'Skull in the sand', '2,0': 'Skull in the sand, closer' },
    encounter_mysterious_altar: { '0,0': 'Altar', '1,0': 'Altar, up close', '2,0': 'Bones at the altar', '3,0': 'Smoke at the altar', '0,1': 'Altar, blue glow', '1,1': 'Altar, green glow', '2,1': 'Altar, red glow', '3,1': 'Darius in the smoke' },
    encounter_old_gravestone: { '0,0': 'Gravestone', '1,0': 'Gravestone with a chest', '2,0': 'Gravestone with a coffin', '3,0': 'Gravestone, a hand', '0,1': 'Spirit' }, dryKrakenPortrait: 'The Dry Kraken', encounter_darius_approach: 'Darius, kneeling', encounter_darius_kneeling: 'Darius, looking up', encounter_darius_defeated: 'Darius, beaten', encounter_maulwurf_tunnel: 'The tunnel', arcKnightPortrait: 'Arc Knight, fighting' };
const nice = (s) => String(s).replace(/^encounter_|^obj|Portrait$/g, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/* ---- pictures: 'Nikolai (stand)', or a picture's own name; every one used is shown at the end of the document ---- */
const pictures = new Map();
function pictureName(img, sheet) {
    if (!img || !(img.sheet || sheet)) return 'Nobody';
    const key = img.sheet || sheet, col = img.col || 0, row = img.row || 0, set = key.startsWith('poses_') ? key.slice(6) : null;
    const own = typeof NAMES[key] === 'object' ? NAMES[key][Array.isArray(NAMES[key]) ? col : `${col},${row}`] : NAMES[key];
    const name = own ? `${own} (picture)` : set && CAST[set] ? `${CAST[set]} (${POSE_SETS[set][col]})` : set ? `${nice(POSE_SETS[set][col])} (picture)`
        : `${nice(key)}${/^encounter_/.test(key) ? ` ${row * 4 + col + 1}` : ''} (picture)`;
    pictures.set(name, { name, key, col, row, size: img.size || 128 });
    return name;
}
const RETIRED = /^nikoli:h_|^jaeger:(seat|smile|study|rise|gauntlet)$/;   // (the brothers as they were first drawn, in helmets: no scene shows these any more)
for (const [set, who] of Object.entries(CAST)) POSE_SETS[set].forEach((p, col) => !RETIRED.test(`${set}:${p}`) && pictures.set(`${who} (${p})`, { name: `${who} (${p})`, who, pose: p, key: `poses_${set}`, col, row: 0, size: 128 }));

/* ---- plain words ---- */
const MILESTONES = { nikoli_met: ['you have met Nikolai', 'you have not met Nikolai'], nikoli_told: ['you told Nikolai where Mentoras is', 'you did not tell Nikolai where Mentoras is'],
    brothers_done: ['you fought Jaeger beside Nikolai', 'you did not fight Jaeger beside Nikolai'], pursuer_done: ['you fought Jaeger to free Mentoras', 'you did not fight Jaeger to free Mentoras'],
    jaeger_spared: ['Jaeger was spared', 'Jaeger was not spared'], stone_to_stranger: ['you gave Mentoras the stone', 'you kept the stone'], stranger_met: ['you have met the hooded man', 'you have not met the hooded man'], darius_slain: ['Darius is dead', 'Darius is alive'] };
const ORDER = { amputators: 'the Amputators', dreamers: 'the Dreamers' }, item = (id) => (I[id] && I[id].name) || nice(id), quest = (id) => (Q[id] && Q[id].name) || nice(id);
const when = (c) => ({
    has_milestone: () => (MILESTONES[c.id] || [nice(c.id)])[0], lacks_milestone: () => (MILESTONES[c.id] || ['', `not: ${nice(c.id)}`])[1],
    has_item: () => `you carry the ${item(c.itemId)}`, lacks_item: () => `you do not carry the ${item(c.itemId)}`,
    in_covenant: () => `you belong to ${ORDER[c.covenant]}`, not_in_covenant: () => `you do not belong to ${ORDER[c.covenant]}`,
    covenant_never_sworn: () => `you never joined ${ORDER[c.covenant]}`, covenant_sworn_before: () => `you once belonged to ${ORDER[c.covenant]}`,
    has_other_party_members: () => 'someone else is in your party', has_tag: () => (c.tag === 'HUMANOID' ? 'the character is human' : nice(c.tag)),
    context_flag_set: () => ({ altar_approached: 'you already went up to the altar', stone_with_stranger: 'you gave Mentoras the stone' })[c.flagId] || nice(c.flagId),
    context_flag_not_set: () => ({ altar_approached: 'you have not gone up to the altar yet', stone_with_stranger: 'you kept the stone' })[c.flagId] || `not: ${nice(c.flagId)}`,
    quest_not_started: () => `you do not have the quest "${quest(c.id)}" yet`, world_has_namuh: () => 'the world has the Namuh Wastes', world_lacks_namuh: () => 'an old saved world without the Namuh Wastes',
    at_story_place: () => (c.key === 'strangerGrave' ? 'this is the grave with his stone' : 'this is one of the two wrong graves'), not_at_story_place: () => (c.key === 'strangerGrave' ? 'this is not the grave with his stone' : 'this is not one of the two wrong graves')
}[c.type] || (() => nice(c.type)))();
const foes = (p) => {
    if (p.tableId === 'darius_boss') return 'Darius the Groveler';
    const n = new Map(); for (const e of p.enemies || []) { const k = (N[e.id || e] && N[e.id || e].name) || nice(e.id || e); n.set(k, (n.get(k) || 0) + 1); }
    return [...n].map(([k, v]) => (v > 1 ? `${v} × ${k}` : k)).join(', ') || 'an enemy';
};
const QUIET = new Set(['ADVANCE_STAGE', 'GRANT_MILESTONE', 'SET_CONTEXT_FLAG', 'REPLACE_OBJECT', 'REMOVE_STORY_NPC', 'DESTROY_OBJECT', 'CLEAR_STORY_PLACE']);   // (bookkeeping: nothing the player sees)
const effect = ({ type, payload: p = {} }) => ({
    END_ENCOUNTER: () => 'Ends the scene', START_BATTLE: () => `Fight: ${foes(p)}`, START_QUEST: () => `Starts quest: ${quest(p.questId)}`, COMPLETE_QUEST: () => `Completes quest: ${quest(p.questId)}`,
    GIVE_ITEM: () => `Gives: ${(p.items || [{ id: p.itemId, qty: p.qty }]).map((x) => `${x.qty > 1 ? `${x.qty} ` : ''}${item(x.id)}`).join(', ')}`, REMOVE_ITEM: () => `Takes: ${item(p.itemId)}`,
    JOIN_COVENANT: () => `You join ${ORDER[p.covenantId]}`, RENOUNCE_COVENANT: () => `You leave ${ORDER[p.covenantId]}`, OPEN_TEMPERING: () => 'Opens tempering', AMPUTATOR_QUARRY: () => 'Marks a target on the map',
    TRAVEL: () => `Travel to ${p.to === 'NAMUH' ? 'the Namuh Wastes' : 'the outpost'}`, MODIFY_CORRUPTION: () => `Corruption ${p.amount > 0 ? '+' : ''}${p.amount}`, ADD_TRAIT: () => `May give the trait ${nice(p.traitId)}`,
    MODIFY_VITALS: () => (p.hp > 900 ? 'Heals the party fully' : p.spares ? 'You lose half the health you have left' : `Costs ${['stamina', 'insight', 'hp'].filter((k) => p[k]).map((k) => `${-p[k]}% ${k}`).join(', ')}`), ROLL_LOOT_TABLE: () => 'Gives loot'
}[type] || (() => nice(type)))();

/* ---- a screen ---- */
const lines = (t) => String(t || '').trim().split(/\s*\n+\s*/).filter(Boolean);
const branches = (d) => [['outcomes', ''], ['successOutcomes', 'Success'], ['failureOutcomes', 'Failure']].flatMap(([k, label]) => {
    const all = d[k] || [], sum = all.reduce((n, o) => n + (o.weight || 1), 0);
    return all.map((o) => ({ label: [label, all.length > 1 ? `${Math.round((o.weight || 1) / sum * 100)}%` : ''].filter(Boolean).join(', '), results: o.results || [] }));
});
const nexts = (id, sid) => (E[id].stages[sid].decisions || []).flatMap((d) => branches(d).flatMap((b) => b.results.filter((r) => r.type === 'ADVANCE_STAGE').map((r) => r.payload.stageId)));
function screen(id, sid) {
    const s = E[id].stages[sid], left = leftPicture(s.left), who = VOICE[voiceOf(id, sid)], quoted = /"/.test(s.text), told = lines(String(s.text).replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\(\([\s\S]*?\)\)/g, '').replace(/[^\p{L}]/gu, '')).length > 0;
    return { id: `${id} / ${sid}`, title: s.displayText || '', left: left ? pictureName(left) : 'Player', right: s.scene && s.scene.shows ? `Watched: ${s.scene.shows}` : s.scene && !s.text ? 'Watched: acted out on the map, without words' : pictureName(s.image, E[id].imageSheet),
        voice: [told || !quoted ? 'Narrator' : '', quoted ? who || 'Narrator' : ''].filter((v, i, a) => v && a.indexOf(v) === i).join(' and '), text: lines(s.text),
        choices: (s.decisions || []).map((d) => ({ text: String(d.text).replace(/\s*\n\s*/g, ' '), only: [...new Set((d.conditions || []).map(when).filter(Boolean))].join('; '), roll: d.type === 'skill_check' ? `${nice(d.attribute)}, ${d.threshold} or more` : '',
            says: d.customActionText || '', goes: branches(d).map((b) => { const to = b.results.find((r) => r.type === 'ADVANCE_STAGE');
                return { label: b.label, to: to ? to.payload.stageId : '', effects: [...new Set(b.results.filter((r) => !QUIET.has(r.type)).map(effect))].map((e) => e.replace('Fight: an enemy', id === 'shackled_betrayal' ? 'Fight: your companion' : 'Fight: an enemy')) }; }),
            opens: d.type === 'open_shop' ? 'Opens the shop' : d.type === 'switch_character' ? 'Change who is speaking' : '' })) };
}

/* ---- the order ---- */
const placed = new Set();
function scene(title, id, first, o = {}) {
    const order = [], stop = new Set(o.stop || []);
    const visit = (sid) => { const k = `${id}/${sid}`; if (placed.has(k) || !E[id].stages[sid]) return; placed.add(k); if (!o.only) for (const t of nexts(id, sid).reverse()) if (!stop.has(t)) visit(t); order.unshift(sid); };
    visit(first);
    return { title, id, name: E[id].title, screens: order.map((sid) => screen(id, sid)) };
}
const parts = [];
const part = (name) => { let p = parts.find((x) => x.name === name); if (!p) parts.push(p = { name, chapters: [] }); return p; };
LINE.forEach((L, i) => {
    const q = L.quest ? Q[L.quest] : null;
    part(`Main quest: ${L.act}`).chapters.push({ name: `${i + 1}. ${q ? q.name : L.name}`, place: L.place, note: [L.note, L.after].filter(Boolean).join(' '), quest: L.quest, journal: q ? q.description : '',
        scenes: L.scenes.map(([t, id, first, o]) => scene(t, id, first, o)).filter((s) => s.screens.length) });
});
/* what the main path does not pass: when each of these screens is heard (a screen not named here is still in the document, under its own name) */
const OTHER = 'Main quest: other conversations', SIDE = 'Side stories';
const MORE = [
    [OTHER, 'hooded_stranger', 'Mentoras, at other times', 'Reminders while a quest is open, what he says after a chapter is done, and versions for old saves.', { offer_shackled3: 'He gives the quest about the casters (an old save)', waiting_shackled7: 'If you talk to him before digging up the stone (an old save)', turnin_shackled7: 'You bring him the stone (an old save)', camp_choice: 'In his tent, if you were not there when the way in was chosen', camp_go: 'The way in is chosen, and Darius still lives', offer_shackled8: 'He takes you to his camp (an old save)', waiting_shackled8_2: 'You show him the stone (an old save)',
        after_darius: 'After Darius (an old save)', offer_codey1: 'He asks about the sand stalkers (an old save)', offer_codey3: 'He sends you to the deep desert (an old save)', after_codey: 'After Codey is back', friends_m: 'In his tent, after Nikolai has joined him', rescued_m: 'After you freed him from Jaeger',
        halls_m: 'While the halls below are open', below_m: 'In the halls', awake_m: 'When the Maulwurf is awake', dug_m: 'After the dig' }],
    [OTHER, 'nikoli', 'Nikolai, at other times', '', { beast_waiting: 'If you talk to him before the war beast is dead', beast_done: 'The war beast is dead', again: 'If you talk to him again', told_again: 'If you told him, and talk to him again', workshop: 'You find Mentoras’s workshop with him gone', friends_after: 'In the tent, after the reunion' }],
    [OTHER, 'nikoli_halls', 'Nikolai in the halls', '', { beast_n1: 'Talking to him: the machine is found', both_n1: 'Talking to him: fire and water are both missing', fire_n1: 'Talking to him: the fire is missing', water_n1: 'Talking to him: the water is missing', awake_n1: 'Talking to him: the machine is awake', camp_n1: 'Talking to him at the camp' }],
    [OTHER, 'jaeger_halls', 'Jaeger in the halls, if he was spared', '', { sits_j1: 'Talking to him', both: 'Talking to both brothers', guard_j1: 'Talking to him: he stands guard', after_j1: 'Talking to him, after the machine wakes' }],
    [OTHER, 'pursuer', 'Jaeger, the pursuer', '', { freed_again: 'If you talk to Mentoras again after freeing him' }],
    [OTHER, 'codey', 'Codey', '', { standoff: 'He does not know you yet', idle: 'In the tent', below: 'In the halls', below_after: 'In the halls, after the machine wakes' }],
    [OTHER, 'stranger_mark', 'His mark on the anvil', '', { mark: 'You look at the anvil' }],
    [OTHER, 'halls_hatch', 'The iron hatch', '', { shut: 'The hatch before the council', waiting: 'The hatch is open and you come back' }],
    [OTHER, 'maulwurf', 'The Maulwurf', '', { again: 'You look at the machine again', plates: 'You look at its plates' }],
    [OTHER, 'great_forge', 'The great forge', '', { burning: 'You look at it again' }],
    [OTHER, 'halls_cistern', 'The old cistern', '', { cold: 'You look at it again' }],
    [OTHER, 'maulwurf_landed', 'The Maulwurf, in the Namuh Wastes', '', { beast_n1: 'Nikolai beside the machine', stands: 'The machine alone' }],
    [OTHER, 'maulwurf_tunnel', 'The Maulwurf’s tunnel', '', { mouth: 'You look into the tunnel', follow: 'You go in' }],
    [OTHER, 'frozen_folk', 'The frozen townsfolk of Panzeria', 'Anyone who stands in the streets of a town in the snow.', { chop: 'At the chopping block', bucket: 'With the buckets', shovel: 'With a shovel', sweep: 'With a broom', slump: 'Sat down in the snow', sit: 'On a stool', toast: 'With a mug', dance: 'Dancing', hands: 'By a dead fire', fiddle: 'The fiddler', smith: 'At the anvil', cloak: 'The old woman', waker: 'One who still breathes' }],
    [OTHER, 'arc_knight_patrol', 'An Arc Knight on patrol', '', { spotted: 'He sees you' }],
    [OTHER, 'catacombs_altar', 'The altar in a plains cave', 'In the cave Mentoras marks on your map for Sparks of the Mad. Touching its skull opens the catacombs.', { found: 'You come upon it' }],
    [OTHER, 'mysterious_altar', 'The altar, at other times', '', { awakened: 'You come back to the altar after losing to Darius', hidden_stair: 'Darius is dead (an old save)' }],
    [SIDE, 'crazed_shopkeeper', 'The crazed shopkeeper', 'When he has no quest for you, by chapter. Until his madmen are dead, his shop is closed.', { closed: 'Act I, before you were sent to him', act1: 'Act I', act2: 'Act II', act3: 'Act III', act4: 'Act IV' }],
    [SIDE, 'old_gravestone', 'An old gravestone', 'Also where his stone is dug up: the marked graves use these screens.', { approach: 'You look at a grave' }],
    [SIDE, 'amputator_osric', 'Senior Surgeon Osric and the Amputators', '', { meet: 'The first meeting', again: 'If you turned him down, and come back', waiting: 'Before Garrick is dead', return: 'Garrick is dead', offer_again: 'He asks again if you will join' }],
    [SIDE, 'amputator_garrick', 'Surgeon Garrick', '', { g_meet: 'You find him', fallen: 'He is beaten' }],
    [SIDE, 'kagerou', 'Kagerou and the Dreamers', '', { meet: 'The first meeting', again: 'If you turned him down, and come back', waiting: 'Before the first task is done', return: 'The first task is done', waiting_castle: 'Before the Sand Castle is done', castle_back: 'The Sand Castle is done', after: 'Afterwards' }],
    [SIDE, 'headhunter', 'Ignacio Cuervo and the Headhunters', '', { calls: 'The first meeting', again: 'If you turned him down, and come back', waiting: 'Before the Nightmare is dead', return: 'The Nightmare is dead', member: 'One of the Headhunters', after: 'Afterwards' }],
    [SIDE, 'nightmare_kill', 'The Nightmare\'s trail: the kill', '', { found: 'You come upon it' }],
    [SIDE, 'poachers_nightmare', 'The Poacher\'s Nightmare', '', { found: 'In the overgrown cave' }],
    [SIDE, 'poachers_nightmare_won', 'The Poacher\'s Nightmare', '', { still: 'It is beaten' }],
    [SIDE, 'shackled_betrayal', 'A companion is shackled', 'When someone in your party loses their mind to the shackle.', { awake: 'At night, at the camp' }],
    [SIDE, 'shackled_betrayal_end', 'A companion is shackled', '', { after: 'After the fight' }]
];
for (const [p, id, name, note, roots] of MORE) {
    const chapters = part(p).chapters; let c = chapters.find((x) => x.name === name);
    if (!c) chapters.push(c = { name, place: '', note, quest: '', journal: '', scenes: [] });
    for (const [first, title] of Object.entries(roots)) { if (!E[id].stages[first]) throw new Error(`[storyScript] no screen ${id}/${first}`); c.scenes.push(scene(title, id, first)); }
}
/* nothing may be missing: every screen of every story encounter (those that share their screens with another, once) */
const dir = new URL('../shared/story/encounters/story/', import.meta.url), seen = new Set(parts.flatMap((p) => p.chapters.flatMap((c) => c.scenes.map((s) => E[s.id].stages)))), left = [];
for (const f of fs.readdirSync(dir)) for (const e of Object.values(await import(new URL(f, dir)))) if (e && e.stages && e.id) {
    if (!seen.has(E[e.id].stages)) left.push(e.id);
}
for (const id of new Set(parts.flatMap((p) => p.chapters.flatMap((c) => c.scenes.map((s) => s.id))))) for (const sid of Object.keys(E[id].stages)) if (!placed.has(`${id}/${sid}`)) left.push(`${id}/${sid}`);
if (left.length) part(OTHER).chapters.push({ name: 'Not placed yet', place: '', note: '', quest: '', journal: '', scenes: left.filter((k) => k.includes('/')).map((k) => scene(k, ...k.split('/'))).filter((s) => s.screens.length) });
if (left.some((k) => !k.includes('/'))) throw new Error(`[storyScript] encounters with no place in the document: ${left.filter((k) => !k.includes('/'))}`);

const main = fs.readFileSync(new URL('../frontend/src/main.js', import.meta.url), 'utf8');
const shown = [...pictures.values()].map((p) => { const m = main.match(new RegExp(`\\b${p.key}: *['"]\\./([^'"]+)['"]`)); return { ...p, file: m ? new URL(`../frontend/src/${m[1]}`, import.meta.url).pathname : null }; });
console.log = log;
process.stdout.write(JSON.stringify({ parts, pictures: shown, left }));
