// shared/world/interiorFactory.js
import { INTERIOR_DEFINITIONS } from './interiorDefinitions.js';
import { HouseGenerator } from './generators/houseGenerator.js';
import { CaveGenerator } from './generators/caveGenerator.js';
import { OvergrownCaveGenerator } from './generators/overgrownCaveGenerator.js';
import { CraftingHouseGenerator } from './generators/craftingHouseGenerator.js';
import { CatacombGenerator } from './generators/catacombGenerator.js';
import { nightmareWaits } from './headhunter.js';
import { hasWorldFlag } from '../story/worldStory.js';
import { paludisPlan, paludisMode, lettersFound, PALUDIS_LETTERS } from './paludis.js';
import { QuietHouseGenerator } from './generators/quietHouseGenerator.js';
import { KeepGenerator, ArmoryGenerator, MansionGenerator } from './generators/castleInteriorGenerator.js';
import { SandCastleGenerator } from './generators/sandCastleGenerator.js';
import { CellarGenerator } from './generators/cellarGenerator.js';
import { TentGenerator } from './generators/tentGenerator.js';
import { MeadHallGenerator } from './generators/meadHallGenerator.js';
import { HallsGenerator } from './generators/hallsGenerator.js';
import { gameState } from '../core/gameState.js';
import { ActSystem } from '../story/actSystem.js';
import { movedNorth, oldRoad, snowHouseResidents, catacombResidents } from '../story/heroes.js';

const GENERATORS = { HOUSE: HouseGenerator, QUIET_HOUSE: QuietHouseGenerator, CRAFTING_HOUSE: CraftingHouseGenerator, CAVE: CaveGenerator, OVERGROWN_CAVE: OvergrownCaveGenerator, CATACOMBS: CatacombGenerator, KEEP: KeepGenerator, MANSION: MansionGenerator, CELLAR: CellarGenerator, ARMORY: ArmoryGenerator, SAND_CASTLE: SandCastleGenerator, TENT: TentGenerator, MEAD_HALL: MeadHallGenerator, PANZERIAN_HALLS: HallsGenerator };

/* The places in a world that a story character takes as theirs the first time the player comes upon one (saved with the world; in multiplayer
   the host's world decides, see multiplayerSession):
     strangerHome          the Hooded Stranger's workshop: the first workshop the player walks into (an interior id, the door's cell "col_row")
     strangerDesertHome    where he goes in act 2: the first desert workshop the player walks into in act 2 (a desert fort's crafting tent)
     nikoliCampfire        Nikolai's camp: the first campfire of the snowy mountains the world puts down near the player ("col,row", WorldManager)
     nikolaiCamp           where Nikolai camps at the edge of the snow, the cell of his fire, picked in act 1 as the player comes near it ("col,row", WorldManager.noticeNikolaiFire, noticeNikolaiCamp;
                           world/nikolaiCamp.js)
     frozenTowns           the three frozen towns he was dragged through ("gx,gy|gx,gy|gx,gy": world/frozenTowns.js)
     jaegerCatacomb        where Jaeger waits, posing as Nikolai: the first catacombs the player walks into (an interior id); he stands in its hoard until met
     strangerSnowHome      (old saves only: the snowy house act 3 used before Mentoras's camp; nobody lives there now)
     mentorasCamp          act 3: Mentoras's camp, a crafting tent with a campfire outside a Panzerian outpost's walls, "col,row" of its door
     outpostHatch          act III: the hatch into the Panzerian halls in that outpost's yard, "col,row" of its anchor (WorldManager.noticeCampOutpost)
                           (WorldManager.noticeMentorasCamp); Mentoras, Codey and, unless he was killed, Nikolai (story/heroes.js)
     amputatorGraveyard    Senior Surgeon Osric's seat: the cell he sits on, in the first small graveyard the player comes near in act 1 ("col,row", WorldManager)
     amputatorQuarry       where Surgeon Garrick is, picked when Osric's quest starts ("col,row", WorldManager.pickAmputatorQuarry)
     neighborHouse1, neighborHouse2   the houses of the other two neighbours ("Our Neighbors"): interior ids of the two houses nearest the workshop that are not
                           the shopkeeper's (WorldManager.noticeNeighbors); who is in them: neighborsIn
     weepingWoman          the madwoman near where the game begins, picked as the player first stands on the map of a new game ("col,row", WorldManager.noticeWeepingWoman)
     strangerGrave         the old gravestone the Stranger buried his stone under, picked once his quest is given ("col,row", WorldManager.noticeStrangerGrave)
     strangerAltarCave     the plains cave with the altar over the catacombs, where two of Darius's followers meet: the nearest to the workshop, picked as the hooded man
                           tells of it (Sparks of the Mad: WorldManager.noticeAltarCave), an interior id, its mouth's anchor cell "col_row" (altarCave, below; in an old
                           save, the cave whose altar Darius used to kneel at)
     paludis               the middle of Vicus Paludis, the walled town in the Marionette Forest, and with it the hooded man's camp and the governor's mansion
                           ("col,row", WorldManager.claimPaludis; world/paludis.js): founded after the Arc Knight
     kagerouBones          Kagerou's seat: the cell before the first great skeleton of the desert the player comes near ("col,row", WorldManager.noticeKagerouBones)
     headhunterCamp        the camp of Ignacio Cuervo of the Headhunters in the Marionette Forest and the places his quarry's trail goes by ("col,row|gx,gy|...":
                           world/headhunter.js, WorldManager.noticeHeadhunter)
     codeyCave             the sand cave Codey's tracks lead to from the desert fort's gate, where a strip of his cape lies ("Tracks in the Sand": the
                           nearest desert cave mouth to the gate that can be walked to; an interior id, its mouth's anchor "col_row", WorldManager.noticeCodeyTracks) */
export const STORY_HOMES = ['strangerHome', 'strangerDesertHome', 'nikoliCampfire', 'nikolaiCamp', 'frozenTowns', 'jaegerCatacomb', 'strangerSnowHome', 'amputatorGraveyard', 'amputatorQuarry', 'strangerGrave', 'strangerAltarCave', 'paludis', 'kagerouBones', 'codeyCave', 'mentorasCamp', 'outpostHatch', 'neighborHouse1', 'neighborHouse2', 'weepingWoman', 'headhunterCamp'];

/* the rooms with every crafting station, where the Hooded Stranger can live: a village's blacksmith house, and a desert fort's crafting tent */
export const WORKSHOPS = new Set(['ABANDONED_WORKSHOP', 'TENT_WORKSHOP', 'TENT_WORKSHOP_SNOW', 'TENT_WORKSHOP_MARSH']);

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
     *    act 1             the Hooded Stranger, in his workshop (the first one entered is claimed for him); after the Arc Knight, in the tent of his camp
     *                      by Vicus Paludis
     *    act 2             he has gone to the first crafting tent of a desert fort entered in act 2 (`type` TENT_WORKSHOP; `biomeId` is the
     *                      biome its door stands in); his old workshop holds Nikolai if the player told Nikolai where to look, and otherwise
     *                      nothing at all (he left no word: did he trick you?), until he has gone north in act 3. Never both in one place.
     *    act 3             once Codey is back: Mentoras's camp (world.mentorasCamp), its tent holding story/heroes.js snowHouseResidents */
    static workshopResident(interiorId, biomeId = null, type = null) {
        const w = gameState.world;
        if (!w || !interiorId) return null;
        if (!hasMilestone('darius_slain')) {
            // after the Arc Knight (stranger_to_altar) he has left the workshop for his tent in the Marionette Forest, by Vicus Paludis (world/paludis.js)
            const town = paludisPlan(), camp = town && town.tentDoor.join('_');
            // (the houses searched, he comes into the town to hear what was found: world/paludis.js MEET; the way in chosen, he is back in his tent)
            if (camp === interiorId) return hasMilestone('stranger_to_altar') && !(paludisMode() === 'search' && lettersFound() >= PALUDIS_LETTERS) ? 'HOODED_STRANGER_NPC' : null;
            InteriorFactory.claimStrangerHome(interiorId);
            return w.strangerHome === interiorId && !(camp && hasMilestone('stranger_to_altar')) ? 'HOODED_STRANGER_NPC' : null;
        }
        // his old workshop: Nikolai waits there once told, until he goes north to find Mentoras (act 3)
        if (w.strangerHome === interiorId) return movedNorth() || !oldRoad() || !hasMilestone('nikoli_told') ? null : 'NIKOLI_NPC';
        // act 3, Codey back: the tent of Mentoras's camp by the Panzerian outpost (its door "col,row"; the interior id is "col_row"), and whoever this
        // player's story has there (story/heroes.js); a list, placed side by side
        if (w.mentorasCamp && String(w.mentorasCamp).replace(',', '_') === interiorId) { const who = snowHouseResidents(); return who.length ? who : null; }
        if (!oldRoad()) return null;   // (parted ways over the King's letter: he has gone ahead to Nikolai's camp)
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
     *  `as`: which altar stands there. */
    static withAltar(config, as = 'MYSTERIOUS_ALTAR') {
        const alt = (config.depthAlternatives || []).find(a => (a.objects || []).some(o => o.id === 'MYSTERIOUS_ALTAR'));
        return alt ? { ...config, depthAlternatives: [{ chance: 1, objects: alt.objects.map(o => (o.id === 'MYSTERIOUS_ALTAR' ? { ...o, id: as } : o)) }] } : config;
    }

    /** Whether the plains cave `interiorId` is the one with the altar over the catacombs (CATACOMBS_ALTAR; story/encounters/story/catacombsAltar.js). He marks it on the
     *  map (WorldManager.noticeAltarCave); in a world that has none yet, the first one walked into from then on is it, for good; but never one the player has already changed (its
     *  walls mined, its chest opened). */
    static altarCave(interiorId) {
        const w = gameState.world, q = gameState.quests || {};
        if (!w || !interiorId) return false;
        if (!w.strangerAltarCave && w.interiorBiome === 'PLAINS' && ((q.active && q.active.shackled3) || (q.completed || []).includes('shackled3') || hasMilestone('darius_slain'))
            && !Object.keys(w.changes || {}).some((key) => key.startsWith(`INT_${interiorId}_`))) InteriorFactory.claimHome('strangerAltarCave', interiorId);
        return w.strangerAltarCave === interiorId;
    }

    /** Who is before that altar: two of Darius's followers while the player is to put them down (story/encounters/story/altarFollowers.js), then the dead; or nobody. */
    static altarFollowers() {
        const quest = gameState.quests && gameState.quests.active && gameState.quests.active.shackled3, slain = hasMilestone('altar_followers_slain');
        // (another player of this world may have put them down without this one, whose quest still asks for it: they are there for this one)
        if (quest && (!slain || ((quest.progress || {}).obj_kill_magic_addicts || 0) < 2)) return ['DARIUS_FOLLOWER', 'DARIUS_FOLLOWER_2'];
        return slain ? ['DARIUS_FOLLOWER_DEAD', 'DARIUS_FOLLOWER_DEAD'] : null;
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
        // In act 2 he moves on (workshopResident): to the first desert workshop entered, with Nikolai one step behind him.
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
        if (config.dead && interiorId && NEIGHBORS.some((n) => gameState.world && gameState.world[n.home] === interiorId)) config = { ...config, dead: false, lurkers: 0 };   // (whose dead, and whose company, are their own story's)
        // the rugs of Vicus Paludis are looked under only while the cellar is looked for
        if (config.rug && !(paludisMode() === 'sneak' && !hasWorldFlag('paludis_cellar_found'))) config = { ...config, rug: 'PALUDIS_RUG_STILL' };

        // Jaeger waits in the hoard of the first catacombs entered, until he has been met (milestone jaeger_met) or, on the new road, Darius is dead (heroes.js catacombResidents)
        if (type === 'CATACOMBS' && interiorId) {   // (the catacombs themselves: not the sand castle's dungeon, which is built the same way)
            InteriorFactory.claimHome('jaegerCatacomb', interiorId);
            const who = gameState.world && gameState.world.jaegerCatacomb === interiorId ? catacombResidents() : [];
            if (who.length) config = { ...config, storyNpc: who };
        }

        // the plains cave with the altar over the catacombs
        // (about one cave in a hundred has no room for it on its floor: that one is dug again from the next seed, the same one on every visit)
        if (type === 'CAVE' && InteriorFactory.altarCave(interiorId)) {
            config = { ...InteriorFactory.withAltar(config, 'CATACOMBS_ALTAR'), gathered: InteriorFactory.altarFollowers() };
            for (let i = 0; i < 6; i++) { const cave = new GENERATORS[config.generatorType](seed + i, type, config, interiorId); if (i === 5 || [...cave.objects.values()].includes('CATACOMBS_ALTAR')) return cave; }
        }
        // the overgrown cave: the beast before its nest while the hunt is on, and lying there once it is dead (dug again from the next seed if there is no room for it)
        if (type === 'FOREST_CAVE') {
            const beast = nightmareWaits() ? 'POACHERS_NIGHTMARE_NPC' : hasMilestone('nightmare_slain') ? 'POACHERS_NIGHTMARE_DEAD' : null;
            if (beast) config = { ...config, depthObjects: [...config.depthObjects, { id: beast, dx: 0, dy: 1 }] };
            for (let i = 0; i < 6; i++) { const cave = new GENERATORS[config.generatorType](seed + i, type, config, interiorId); if (i === 5 || [...cave.objects.values()].includes('NIGHTMARE_NEST')) return cave; }
        }
        // the governor's mansion in Vicus Paludis: the throne at the head of its hall, a thing to look at, and before it, while the quest for him is on, Darius; once he is
        // beaten he lies there
        if (type === 'MANSION_INTERIOR') {
            const quest = InteriorFactory.altarQuest();
            config = { ...config, darius: quest ? 'DARIUS_KNEELING' : hasMilestone('darius_slain') ? 'DARIUS_DEAD' : null,
                cellar: !!(gameState.world && gameState.world.savedOverworld && gameState.world.savedOverworld.front) };   // (come up into it by the cellar: SceneManager)
        }

        // the sand cave the tracks from the desert fort lead to ("Tracks in the Sand": WorldManager.noticeCodeyTracks): a strip of Codey's cape
        // lies in it while the player is looking for him and has not picked it up
        if (type === 'DESERT_CAVE' && interiorId && gameState.world && gameState.world.codeyCave === interiorId && InteriorFactory.codeyCapeLies())
            config = { ...config, storyItem: 'CODEY_CAPE_SCRAP' };

        const Generator = GENERATORS[config.generatorType];
        if (!Generator) throw new Error(`[InteriorFactory] ${type} has unknown generatorType "${config.generatorType}" (use HOUSE, CRAFTING_HOUSE, CAVE, CATACOMBS, KEEP, MANSION, CELLAR, ARMORY or SAND_CASTLE)`);
        return new Generator(seed, type, config, interiorId);
    }
}