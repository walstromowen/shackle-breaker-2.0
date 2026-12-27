// backend/test/kagerou.test.js: `npm test`. Kagerou, the straw-hat swordsman by a great beast's bones in the desert, and his two quests: three
// miragewrights, then the Sand Castle, which only rises in a sandstorm (story/encounters/story/kagerou.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory, STORY_HOMES } from '../../shared/world/interiorFactory.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { VOICED } from '../../shared/story/voiceLines.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const enc = encounterDefinitions.kagerou;

/* run `fn` with a clean slate of quests and milestones, put back after */
function fresh(fn) {
    const was = { quests: gameState.quests, milestones: gameState.milestones, changes: gameState.world.changes };
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    gameState.milestones = [];
    gameState.world.changes = {};
    try { return quiet(fn); } finally { Object.assign(gameState, { quests: was.quests, milestones: was.milestones }); gameState.world.changes = was.changes; }
}

test('Kagerou is drawn from the straw-hat art, registered, voiced, and sits by a great skeleton', () => {
    const e = ENTITY_DEFINITIONS.KAGEROU;
    assert.ok(e, 'his entity');
    const main = read('frontend/src/main.js');
    for (const k of [e.spriteOverworld, e.spritePortrait, 'objGreatSkeleton', enc.imageSheet]) {
        const m = main.match(new RegExp(`\\b${k}: '([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${k} is registered and exists`);
    }
    assert.ok(!fs.existsSync(new URL('../../frontend/src/assets/sprites/reserved/straw_hat_amputator', import.meta.url)), 'the reserved art is in use now');
    assert.equal(MAP_OBJECTS_DEFINITIONS.KAGEROU_NPC.interaction.id, 'kagerou');
    const bones = MAP_OBJECTS_DEFINITIONS.GREAT_SKELETON;
    assert.ok(bones.isSolid && bones.clearance, 'a solid site with clear sand round it');
    assert.ok(BIOME_DEFINITIONS.DESERT.mapObjects._ANYWHERE.some((r) => r.id === 'GREAT_SKELETON' && r.region), 'the desert has the rule');
    assert.ok(STORY_HOMES.includes('kagerouBones'));
    assert.deepEqual(VOICED.kagerou, [[/./, 'KAGEROU']]);
    assert.ok(JSON.parse(read('tools/voice/voices.json')).voices.KAGEROU.id, 'his voice');
});

test('his dialogue: every stage a choice leads to exists, and his quests start and hand in where they should', () => {
    const targets = new Set(), starts = new Set(), completes = new Set();
    for (const st of Object.values(enc.stages)) {
        for (const d of st.decisions || []) for (const o of d.outcomes || []) for (const r of o.results || []) {
            if (r.type === 'ADVANCE_STAGE') targets.add(r.payload.stageId);
            if (r.type === 'START_QUEST') starts.add(r.payload.questId);
            if (r.type === 'COMPLETE_QUEST') completes.add(r.payload.questId);
        }
    }
    for (const t of targets) assert.ok(enc.stages[t], `stage ${t} exists`);
    assert.deepEqual([...starts].sort(), ['kagerou_castle', 'kagerou_stalkers']);
    assert.deepEqual([...completes].sort(), ['kagerou_castle', 'kagerou_stalkers']);
    for (const id of ['kagerou_stalkers', 'kagerou_castle']) {
        assert.equal(QuestDefinitions[id].turnIn, 'KAGEROU');
        assert.ok(STORY_QUESTS.has(id), `${id} is the world's story`);
    }
    const [stalkers] = QuestDefinitions.kagerou_stalkers.objectives;
    assert.deepEqual([stalkers.type, stalkers.targetId, stalkers.amount], ['kill_enemy', 'MIRAGEWRIGHT', 3], 'three miragewrights, not sand stalkers');
    assert.match(QuestDefinitions.kagerou_castle.description, /sandstorm/, 'the second quest tells you when it rises');
    assert.match(enc.stages.reveal_2.text, /sky turns brown/);
});

test('how he opens: a stranger, the hunt, the proof, the castle, and after', () => {
    fresh(() => {
        assert.equal(enc.initialStage(), 'meet');
        ActSystem.grantMilestone('kagerou_met');
        assert.equal(enc.initialStage(), 'again');
        QuestModel.startQuest(gameState, 'kagerou_stalkers');
        assert.equal(enc.initialStage(), 'waiting');
        QuestModel.updateProgress(gameState, 'kagerou_stalkers', 'obj_kagerou_stalkers', 3);
        assert.equal(enc.initialStage(), 'return', 'three miragewrights dead');
        QuestModel.completeQuest(gameState, 'kagerou_stalkers');
        assert.equal(enc.initialStage(), 'reveal', 'handed in, the castle not yet asked for');
        QuestModel.startQuest(gameState, 'kagerou_castle');
        assert.equal(enc.initialStage(), 'waiting_castle');
    });
});

test('going into the Sand Castle grants sand_castle_entered, which finishes his second quest (at once if already inside before)', () => {
    fresh(() => {
        QuestModel.startQuest(gameState, 'kagerou_castle');
        const castle = InteriorFactory.create(4242, 'SAND_CASTLE', 'kg1');
        castle.onEnter({ objects: new Map(), getObjectAt: () => null, modifyWorld: () => {}, _s: (c, r) => `${c},${r}`, terrain: castle });
        assert.ok(ActSystem.hasMilestone('sand_castle_entered'));
        assert.ok(QuestModel.checkCompletion(gameState, 'kagerou_castle'), 'ready to hand in');
        assert.equal(encounterDefinitions.kagerou.initialStage(), 'castle_back');
    });
    fresh(() => {
        ActSystem.grantMilestone('sand_castle_entered');
        QuestModel.startQuest(gameState, 'kagerou_castle');
        assert.ok(QuestModel.checkCompletion(gameState, 'kagerou_castle'), 'been inside already: done as soon as it is given');
    });
});

test('in the world: great skeletons lie in the desert, and the first one the player comes near is where he sits, in front of it', () => {
    const was = { seed: gameState.seed, isInterior: gameState.world.isInterior, bones: gameState.world.kagerouBones };
    try {
        gameState.seed = 12345; gameState.world.isInterior = false; gameState.world.kagerouBones = null;
        const wm = quiet(() => new WorldManager());
        const rules = BIOME_DEFINITIONS.DESERT.mapObjects._ANYWHERE, i = rules.findIndex((r) => r.id === 'GREAT_SKELETON'), rule = rules[i];
        let site = null, desert = 0, found = 0;
        for (let rx = -8; rx <= 8; rx++) for (let ry = -8; ry <= 16; ry++) {
            if (wm.getBiomeAt(rx * rule.region + rule.region / 2, ry * rule.region + rule.region / 2).id !== 'DESERT') continue;
            desert++;
            const at = wm._regionSite(rule, i, rx, ry, 'DESERT');
            if (at && wm._getRawProceduralId(at[0], at[1]) === 'GREAT_SKELETON') { found++; site = site || at; }
        }
        assert.ok(desert > 10 && found >= desert / 6, `skeletons in ${found} of ${desert} desert regions`);
        const [c, r] = site;
        assert.equal(wm._getRawProceduralId(c + 2, r + 1), null, 'open sand before it');
        assert.equal(quiet(() => wm.noticeKagerouBones(c, r + 60)), false, 'not yet: nothing near');
        quiet(() => wm.ensureChunkLoaded(c, r));
        assert.equal(quiet(() => wm.noticeKagerouBones(c + 10, r + 10)), true, 'the player comes near it');
        assert.equal(gameState.world.kagerouBones, `${c + 2},${r + 1}`);
        assert.equal(wm._storyObjects().get(`${c + 2},${r + 1}`), 'KAGEROU_NPC');
        assert.equal(quiet(() => wm.noticeKagerouBones(c, r)), false, 'claimed once, for good');
    } finally { gameState.seed = was.seed; gameState.world.isInterior = was.isInterior; gameState.world.kagerouBones = was.bones; }
});
