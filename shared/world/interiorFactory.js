// shared/world/interiorFactory.js
import { INTERIOR_DEFINITIONS } from './interiorDefinitions.js';
import { HouseGenerator } from './generators/houseGenerator.js';
import { CaveGenerator } from './generators/caveGenerator.js';
import { CraftingHouseGenerator } from './generators/craftingHouseGenerator.js';
import { CatacombGenerator } from './generators/catacombGenerator.js';
import { KeepGenerator, ArmoryGenerator } from './generators/castleInteriorGenerator.js';
import { SandCastleGenerator } from './generators/sandCastleGenerator.js';
import { TentGenerator } from './generators/tentGenerator.js';
import { HallsGenerator } from './generators/hallsGenerator.js';
import { gameState } from '../core/gameState.js';
import { ActSystem } from '../story/actSystem.js';
import { movedNorth, snowHouseResidents, catacombResidents } from '../story/heroes.js';

const GENERATORS = { HOUSE: HouseGenerator, CRAFTING_HOUSE: CraftingHouseGenerator, CAVE: CaveGenerator, CATACOMBS: CatacombGenerator, KEEP: KeepGenerator, ARMORY: ArmoryGenerator, SAND_CASTLE: SandCastleGenerator, TENT: TentGenerator, PANZERIAN_HALLS: HallsGenerator };

/* The places in a world that a story character takes as theirs the first time the player comes upon one (saved with the world; in multiplayer
   the host's world decides, see multiplayerSession):
     strangerHome          the Hooded Stranger's workshop: the first workshop the player walks into (an interior id, the door's cell "col_row")
     strangerDesertHome    where he goes in act 2: the first desert workshop the player walks into in act 2 (a desert fort's crafting tent)
     nikoliCampfire        Nikoli's camp: the first campfire of the snowy mountains the world puts down near the player ("col,row", WorldManager)
     jaegerCatacomb        where Jaeger waits, posing as Nikoli: the first catacombs the player walks into (an interior id); he stands in its hoard until met
     strangerSnowHome      (old saves only: the snowy house act 3 used before Mentoras's camp; nobody lives there now)
     mentorasCamp          act 3: Mentoras's camp, a crafting tent with a campfire outside a Panzerian outpost's walls, "col,row" of its door
     outpostHatch          act III: the hatch into the Panzerian halls in that outpost's yard, "col,row" of its anchor (WorldManager.noticeCampOutpost)
                           (WorldManager.noticeMentorasCamp); Mentoras, Codey and, unless he was killed, Nikoli (story/heroes.js)
     amputatorGraveyard    Senior Surgeon Osric's seat: the cell he sits on, in the first small graveyard the player comes near in act 1 ("col,row", WorldManager)
     amputatorQuarry       where Surgeon Garrick is, picked when Osric's quest starts ("col,row", WorldManager.pickAmputatorQuarry)
     neighborHouse1, neighborHouse2   the houses of the other two neighbours ("Our Neighbors"): interior ids of the two houses nearest the workshop that are not
                           the shopkeeper's (WorldManager.noticeNeighbors); who is in them: neighborsIn
     weepingWoman          the madwoman near where the game begins, picked as the player first stands on the map with her quest ("col,row", WorldManager.noticeWeepingWoman)
     strangerGrave         the old gravestone the Stranger buried his stone under, picked once his quest is given ("col,row", WorldManager.noticeStrangerGrave)
     strangerAltarCave     the cave with an altar the Stranger marks on the map after the Arc Knight and waits outside, at its mouth, until Darius is
                           handed in: the nearest plains cave whose altar fits (an interior id: its mouth's anchor cell "col_row", WorldManager.noticeStrangerAltar)
     kagerouBones          Kagerou's seat: the cell before the first great skeleton of the desert the player comes near ("col,row", WorldManager.noticeKagerouBones)
     codeyCave             the sand cave Codey's tracks lead to from the desert fort's gate, where a strip of his cape lies ("Tracks in the Sand": the
                           nearest desert cave mouth to the gate that can be walked to; an interior id, its mouth's anchor "col_row", WorldManager.noticeCodeyTracks) */
export const STORY_HOMES = ['strangerHome', 'strangerDesertHome', 'nikoliCampfire', 'jaegerCatacomb', 'strangerSnowHome', 'amputatorGraveyard', 'amputatorQuarry', 'strangerGrave', 'strangerAltarCave', 'kagerouBones', 'codeyCave', 'mentorasCamp', 'outpostHatch', 'neighborHouse1', 'neighborHouse2', 'weepingWoman'];

/* the rooms with every crafting station, where the Hooded Stranger can live: a village's blacksmith house, and a desert fort's crafting tent */
export const WORKSHOPS = new Set(['ABANDONED_WORKSHOP', 'TENT_WORKSHOP', 'TENT_WORKSHOP_SNOW']);

// the story's flags belong to the world being played (story/worldStory.js): ActSystem routes them there
const hasMilestone = (id) => ActSystem.hasMilestone(id);

/* "Our Neighbors": who is in each of the two houses, and the milestone of having dealt with them (story/encounters/neighbors.js) */
export const NEIGHBORS = [
    { home: 'neighborHouse1', npc: 'NEIGHBOR_MADMAN', met: 'neighbor_one_met' },
    { home: 'neighborHouse2', npc: 'NEIGHBOR_ADDICT', met: 'neighbor_two_met' }
];

export class InteriorFactory {
    /** Called with the interior id when this browser picks the Hooded Stranger's workshop (multiplayerSession sends it to the host). */
    static onStrangerHome = null;
    /** Called with (key, id) when this browser claims any of the STORY_HOMES (multiplayerSession: the host decides, and tells everyone). */
    static onHomeClaim = null;

    /** The Hooded Stranger's workshop, if the world has none yet: `id` is the workshop's interior id (its door's cell, "col_row"). The first
     *  workshop the player walks into is his, however far from the spawn it is; once claimed it never changes. */
    static claimStrangerHome(id) {
        const w = gameState.world;
        if (!w || w.strangerHome || !id) return false;
        w.strangerHome = id;
        if (typeof InteriorFactory.onStrangerHome === 'function') InteriorFactory.onStrangerHome(id);
        return true;
    }

    /** Claims one of the STORY_HOMES for this world, if it has none yet. True when this call claimed it. */
    static claimHome(key, id) {
        if (key === 'strangerHome') return InteriorFactory.claimStrangerHome(id);
        const w = gameState.world;
        if (!w || !STORY_HOMES.includes(key) || w[key] || !id) return false;
        w[key] = id;
        if (typeof InteriorFactory.onHomeClaim === 'function') InteriorFactory.onHomeClaim(key, id);
        return true;
    }

    /** Who stands in the workshop `interiorId` (an NPC map object id, or null), from the world's claims and this player's story:
     *    act 1             the Hooded Stranger, in his workshop (the first one entered is claimed for him)
     *    act 2             he has gone to the first crafting tent of a desert fort entered in act 2 (`type` TENT_WORKSHOP; `biomeId` is the
     *                      biome its door stands in); his old workshop holds Nikoli if the player told Nikoli where to look, and otherwise
     *                      nothing at all (he left no word: did he trick you?), until he has gone north in act 3. Never both in one place.
     *    act 3             once Codey is back: Mentoras's camp (world.mentorasCamp), its tent holding story/heroes.js snowHouseResidents */
    static workshopResident(interiorId, biomeId = null, type = null) {
        const w = gameState.world;
        if (!w || !interiorId) return null;
        if (!hasMilestone('darius_slain')) {
            InteriorFactory.claimStrangerHome(interiorId);
            // gone ahead to the altar he marked on the map after the Arc Knight (strangerAtAltar): the workshop stands empty meanwhile
            return w.strangerHome === interiorId && !InteriorFactory.strangerAtAltar() ? 'HOODED_STRANGER_NPC' : null;
        }
        // his old workshop: Nikoli waits there once told, until he goes north to find Mentoras (act 3)
        if (w.strangerHome === interiorId) return movedNorth() || !hasMilestone('nikoli_told') ? null : 'NIKOLI_NPC';
        // act 3, Codey back: the tent of Mentoras's camp by the Panzerian outpost (its door "col,row"; the interior id is "col_row"), and whoever this
        // player's story has there (story/heroes.js); a list, placed side by side
        if (w.mentorasCamp && String(w.mentorasCamp).replace(',', '_') === interiorId) { const who = snowHouseResidents(); return who.length ? who : null; }
        if (biomeId === 'DESERT' && type === 'TENT_WORKSHOP') InteriorFactory.claimHome('strangerDesertHome', interiorId);   // a desert fort's crafting tent
        // the desert workshop: Mentoras; once the kraken is dead, Codey too (he made his own way back: story/encounters/story/codey.js), the
        // two of them face to face across the tent until the reunion (hoodedStranger.js turnin_codey3); then only the mark scratched into the anvil
        if (w.strangerDesertHome === interiorId) return movedNorth() ? 'STRANGER_MARK' : hasMilestone('kraken_slain') ? ['HOODED_STRANGER_NPC_LEFT', 'CODEY_NPC_RIGHT'] : 'HOODED_STRANGER_NPC';
        return null;
    }

    /** Whether the strip of Codey's cape lies in world.codeyCave for this player: the quest codey_cape under way and the strip not yet in the pack. */
    static codeyCapeLies() {
        const q = gameState.quests || {};
        if (!(q.active && q.active.codey_cape)) return false;
        const inv = (gameState.party && gameState.party.inventory) || [];
        return !inv.some((it) => it && it.defId === 'codey_cape_scrap');
    }

    /** Whether the Hooded Stranger waits outside world.strangerAltarCave (at its mouth, on the overworld: worldManager.js strangerAltarObjects): from the scene after the Arc Knight (stranger_to_altar)
     *  until Darius is dead (he has gone on to the desert: Darius is handed in to him there) or, an older save, handed in. */
    static strangerAtAltar() {
        const q = gameState.quests || {};
        return !!(gameState.world && gameState.world.strangerAltarCave) && hasMilestone('stranger_to_altar') && !hasMilestone('darius_slain')
            && !(Array.isArray(q.completed) && q.completed.includes('shackled8'));
    }

    /** The neighbours who are in the house `interiorId` now (map object ids): while the visit to them is on (shackled1), until each has been dealt with. */
    static neighborsIn(interiorId) {
        const w = gameState.world, q = gameState.quests;
        if (!w || !interiorId || !(q && q.active && q.active.shackled1)) return [];
        return NEIGHBORS.filter((n) => w[n.home] === interiorId && !hasMilestone(n.met)).map((n) => n.npc);
    }

    /** Whether there is anything to do at the altar for this player: only while the quest for Darius is on (from the scene after the Arc Knight,
     *  stranger_to_altar, until he is dead). At any other time it is a thing to look at. */
    static altarQuest() { return hasMilestone('stranger_to_altar') && !hasMilestone('darius_slain'); }

    /** A cave's definition with its altar for certain (the altar among its depth alternatives, always picked): the Stranger's altar cave.
     *  `as`: which altar stands there (MYSTERIOUS_ALTAR_QUEST: the one that can be walked up to; CATACOMBS_STAIRS: Darius is dead, the way down open). */
    static withAltar(config, as = 'MYSTERIOUS_ALTAR') {
        const alt = (config.depthAlternatives || []).find(a => (a.objects || []).some(o => o.id === 'MYSTERIOUS_ALTAR'));
        return alt ? { ...config, depthAlternatives: [{ chance: 1, objects: alt.objects.map(o => (o.id === 'MYSTERIOUS_ALTAR' ? { ...o, id: as } : o)) }] } : config;
    }

    /** Whether the plains cave `interiorId` (made from `seed`) has room for its altar: then it can be the Stranger's altar cave. */
    static altarFits(seed, interiorId) {
        const config = InteriorFactory.withAltar(INTERIOR_DEFINITIONS.CAVE);
        const gen = new CaveGenerator(seed, 'CAVE', config, interiorId);
        return !!(gen.depthSpot && gen.objects && [...gen.objects.values()].includes('MYSTERIOUS_ALTAR'));
    }

    static create(seed, interiorType, interiorId) {
        let type = interiorType, config = INTERIOR_DEFINITIONS[type];

        if (!config) {
            // An unknown type used to turn into a cave, so a house door with a misspelt type dropped you into a cave. Fall back to a house (and say so loudly).
            console.error(`[InteriorFactory] Unknown interior type "${interiorType}": add it to interiorDefinitions.js. Using ABANDONED_HOUSE instead.`);
            type = 'ABANDONED_HOUSE';
            config = INTERIOR_DEFINITIONS[type];
        }

        // The Hooded Stranger (the Shackled quest giver) lives in exactly one village workshop in the world: the first one the player walks
        // into is his (claimStrangerHome), wherever it is, saved with the world, and he is there on every visit; no other workshop ever has him.
        // In multiplayer the host's world decides, however many players there are: the claim goes to the host (onStrangerHome, set by
        // multiplayerSession), whose answer every player takes, and a guest who joins gets it with the world.
        // In act 2 he moves on (workshopResident): to the first desert workshop entered, with Nikoli one step behind him.
        if (WORKSHOPS.has(type) && interiorId) {
            const resident = InteriorFactory.workshopResident(interiorId, gameState.world && gameState.world.interiorBiome, type);
            if (resident) config = { ...config, questGiver: resident };
            // not met yet: two madmen are in there with him (story/encounters/story/hoodedStranger.js stranger_forge)
            if (resident === 'HOODED_STRANGER_NPC' && gameState.quests && gameState.quests.active && gameState.quests.active.shackled_stranger)
                config = { ...config, intruders: ['FORGE_MADMAN', 'FORGE_MADMAN_2'] };
        }

        // "Our Neighbors": whoever is left in this house (the furnishing is the same with them or without)
        const neighbors = config.generatorType === 'HOUSE' ? InteriorFactory.neighborsIn(interiorId) : [];
        if (neighbors.length) config = { ...config, neighbors };

        // Jaeger waits in the hoard of the first catacombs entered, for each player until they have met him (milestone jaeger_met)
        if (type === 'CATACOMBS' && interiorId) {   // (the catacombs themselves: not the sand castle's dungeon, which is built the same way)
            InteriorFactory.claimHome('jaegerCatacomb', interiorId);
            const who = gameState.world && gameState.world.jaegerCatacomb === interiorId ? catacombResidents() : [];
            if (who.length) config = { ...config, storyNpc: who };
        }

        // the cave he marked on the map after the Arc Knight: its altar always there (he waits outside, at its mouth: strangerAtAltar)
        if (type === 'CAVE' && interiorId && gameState.world && gameState.world.strangerAltarCave === interiorId)
            config = InteriorFactory.withAltar(config, InteriorFactory.altarQuest() ? 'MYSTERIOUS_ALTAR_QUEST' : hasMilestone('darius_slain') ? 'CATACOMBS_STAIRS' : 'MYSTERIOUS_ALTAR');

        // the sand cave the tracks from the desert fort lead to ("Tracks in the Sand": WorldManager.noticeCodeyTracks): a strip of Codey's cape
        // lies in it while the player is looking for him and has not picked it up
        if (type === 'DESERT_CAVE' && interiorId && gameState.world && gameState.world.codeyCave === interiorId && InteriorFactory.codeyCapeLies())
            config = { ...config, storyItem: 'CODEY_CAPE_SCRAP' };

        const Generator = GENERATORS[config.generatorType];
        if (!Generator) throw new Error(`[InteriorFactory] ${type} has unknown generatorType "${config.generatorType}" (use HOUSE, CRAFTING_HOUSE, CAVE, CATACOMBS, KEEP, ARMORY or SAND_CASTLE)`);
        return new Generator(seed, type, config, interiorId);
    }
}