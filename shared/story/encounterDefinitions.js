// 1. Directly import the individual encounters
import { applyEncounterTraits } from './encounterTraits.js';
import { applyEncounterPoses } from './encounterPoses.js';
import { aDisturbingSight, madmanSpotsYou } from './encounters/aDisturbingSight.js';
import { woundedMutt } from './encounters/woundedMutt.js';
import { bearPatrol } from './encounters/bearPatrol.js';
import { legionaryPatrol, legionarySpotsYou } from './encounters/legionaryPatrol.js';
import { watchmanPatrol, watchmanSpotsYou } from './encounters/watchmanPatrol.js';
import { PALUDIS_WAVES } from './encounters/story/paludis.js';
import { paludisLetter } from './encounters/story/paludisLetters.js';
import { paludisRug } from './encounters/story/paludisCellar.js';
import { PALUDIS_MAD } from './encounters/paludisMad.js';
import { houseAmbush } from './encounters/houseLurkers.js';
import { dariusLedger } from './encounters/story/dariusLedger.js';
import { frozenTrapperPatrol, frozenTrapperSpotsYou } from './encounters/frozenTrapperPatrol.js';
import { outpostSentry, outpostSentrySpotsYou } from './encounters/outpostSentry.js';
import { bonfire } from './encounters/bonfire.js';
import { wildHunt } from './encounters/wildHunt.js';
import { treasureChest } from './encounters/treasureChest.js';
import { testEncounter } from './encounters/testEncounter.js';
import { strangeObelisk } from './encounters/strangeObelisk.js';
import { suspiciousMerchant } from './encounters/suspiciousMerchant.js';
import { crazedShopkeeper } from './encounters/crazedShopkeeper.js';
import { neighborMadman, neighborMadmanWon, neighborAddict, neighborAddictWon } from './encounters/neighbors.js';
import { weepingWoman, weepingWomanWon } from './encounters/weepingWoman.js';
import { aftermath } from './encounters/aftermath.js';
import { ironChest } from './encounters/ironChest.js';
import { tracksInTheSnow } from './encounters/tracksInTheSnow.js';
import { codeyCape } from './encounters/codeyCape.js';
import { mysteriousAltar } from './encounters/story/mysteriousAltar.js';
import { catacombsAltar } from './encounters/story/catacombsAltar.js';
import { headhunter, nightmareKill, poachersNightmareLair, poachersNightmareWon } from './encounters/story/headhunter.js';
import { altarFollowers, altarFollowersWon } from './encounters/story/altarFollowers.js';
import { hoodedStranger, strangerForge, strangerForgeWon } from './encounters/story/hoodedStranger.js';
import { nikolaiCamp, nikolaiCampWon, nikolaiHunters } from './encounters/story/nikolaiCamp.js';
import { FROZEN_TOWN_SCENES } from './encounters/story/frozenTowns.js';
import { ROAD_NORTH_SCENES } from './encounters/story/roadNorth.js';
import { nikoli, nikoliAfterBattle, nikoliBrothersWon } from './encounters/story/nikoli.js';
import { mirageVortex, dryKrakenAmbush, codeyFreed } from './encounters/story/codey.js';
import { jaeger } from './encounters/story/jaeger.js';
import { amputatorOsric, amputatorGarrick, amputatorGarrickFallen } from './encounters/story/amputators.js';
import { kagerou } from './encounters/story/kagerou.js';
import { arcKnight, arcKnightFallen, arcKnightPatrol } from './encounters/story/arcKnight.js';
import { codey, strangerMark, pursuer, pursuerWon, outpostStorm, outpostBreach, outpostYard, outpostTaken, hallsHatch } from './encounters/story/heroesNorth.js';
import { jaegerBridge, jaegerBridgeWon, outpostReturn, nikoliHalls, jaegerHalls, greatForge, greatForgeWon, hallsCistern, hallsCisternWon, maulwurf,
    digKennels, digEngines, digDeep, maulwurfTunnel, maulwurfLanded } from './encounters/story/maulwurf.js';
import { glassHands } from './encounters/glassHands.js';
import { hangingShroud } from './encounters/hangingShroud.js';
import { meadHearth } from './encounters/meadHearth.js';
import { outpostGarrisonDown } from './encounters/outpostGarrison.js';
import { patrolDown } from './hunts.js';
import { ruinedCarriage, ruinedCarriageCleared } from './encounters/ruinedCarriage.js';
import { borderDuel } from './encounters/borderDuel.js';
import { skirmish, skirmishAllWon, skirmishAlterianWon, skirmishPanzerianWon } from './encounters/skirmish.js';
import { quicksand, cyclone, cycloneHeart } from './encounters/desertHazards.js';
import { prologue } from './encounters/story/prologue.js';
import { actTwo } from './encounters/story/actTwo.js';
import { peculiarScarecrow } from './encounters/peculiarScarecrow.js';
import { oldGravestone } from './encounters/oldGravestone.js';
import { caveIn } from './encounters/caveIn.js';
import { hermitsFire, icedPatrol, underTheIce, lampInTheDark, webbedChest, webbedChestWon } from './encounters/snowAndCaves.js';
import { arrowTrap, pitTrap, swingingAxes } from './encounters/catacombTraps.js';
import { catacombVaultDoor, infernusSentinel, infernusSentinelFallen } from './encounters/catacombDepths.js';
import { sandKing, sandKingFallen } from './encounters/sandCastle.js';
import { shackledBetrayal, shackledBetrayalEnd } from './encounters/story/shackledBetrayal.js';

// <-- Import your new encounter here

// 2. Map them by their explicit system IDs
export const encounterDefinitions = {
    [woundedMutt.id]: woundedMutt,
    [bearPatrol.id]: bearPatrol,   // a grizzly keeping to its patch of the plains or the snowy mountains (BEAR_PATROL)
    [aDisturbingSight.id]: aDisturbingSight,
    [madmanSpotsYou.id]: madmanSpotsYou,   // a madman who sees you coming (front or sides): the fight
    [legionaryPatrol.id]: legionaryPatrol,       // a legionary on patrol in a village or a castle, walked up to from behind (LEGIONARY_PATROL)
    [legionarySpotsYou.id]: legionarySpotsYou,   // one who sees you coming: the fight
    [watchmanPatrol.id]: watchmanPatrol, [watchmanSpotsYou.id]: watchmanSpotsYou,   // the watch in the streets of Vicus Paludis (WATCHMAN_PATROL)
    ...Object.fromEntries(PALUDIS_WAVES.map((e) => [e.id, e])),   // the gate and the square of Vicus Paludis, and the storming of its mansion, group by group
    ...Object.fromEntries(PALUDIS_MAD.map((e) => [e.id, e])),   // the mad in its streets (PALUDIS_MADMAN, PALUDIS_MADWOMAN)
    [paludisRug.id]: paludisRug,   // the rugs the cellar may be under (PALUDIS_RUG)
    [houseAmbush.id]: houseAmbush,   // whoever waits in the corners of a house (HOUSE_LURKER_*)
    [paludisLetter.id]: paludisLetter,   // the governor's letters, in the houses that are searched (PALUDIS_TABLE_LETTER)
    [dariusLedger.id]: dariusLedger,   // the book in the hall of its governor's mansion (DARIUS_LEDGER)
    [frozenTrapperPatrol.id]: frozenTrapperPatrol,       // a frozen trapper on the prowl in the snowy mountains, walked up to from behind (FROZEN_TRAPPER_PATROL)
    [frozenTrapperSpotsYou.id]: frozenTrapperSpotsYou,   // one who sees you coming: the fight
    [outpostSentry.id]: outpostSentry,                   // a frozen warrior of a Panzerian outpost's garrison, walked up to from behind (FROSTBITTEN_WARRIOR_PATROL)
    [outpostSentrySpotsYou.id]: outpostSentrySpotsYou,   // one who sees you coming: the fight
    [bonfire.id]: bonfire,
    [wildHunt.id]: wildHunt,
    [treasureChest.id]: treasureChest,
    [testEncounter.id]: testEncounter,
    [strangeObelisk.id]: strangeObelisk,
    [suspiciousMerchant.id]: suspiciousMerchant,
    [crazedShopkeeper.id]: crazedShopkeeper,     // the shopkeeper in one house of each village (SHOPKEEPER_HOUSE_DOOR): madder every act
    [aftermath.id]: aftermath,
    [ironChest.id]: ironChest,
    [tracksInTheSnow.id]: tracksInTheSnow,
    // met by chance in the snowy mountains and in the caves (biomeDefinitions.js encounters)
    [hermitsFire.id]: hermitsFire,
    [icedPatrol.id]: icedPatrol,
    [underTheIce.id]: underTheIce,
    [lampInTheDark.id]: lampInTheDark,
    [webbedChest.id]: webbedChest,
    [webbedChestWon.id]: webbedChestWon,
    [codeyCape.id]: codeyCape,
    [mysteriousAltar.id]: mysteriousAltar,
    [altarFollowers.id]: altarFollowers, [altarFollowersWon.id]: altarFollowersWon,   // Darius's followers before it ("Sparks of the Mad")
    [catacombsAltar.id]: catacombsAltar,   // the altar in a plains cave, over the catacombs (CATACOMBS_ALTAR)
    [hoodedStranger.id]: hoodedStranger,   // the Shackled quest giver, in one village workshop
    ...Object.fromEntries([neighborMadman, neighborMadmanWon, neighborAddict, neighborAddictWon].map((e) => [e.id, e])),   // "Our Neighbors": the other two, in the houses by his workshop
    [weepingWoman.id]: weepingWoman, [weepingWomanWon.id]: weepingWomanWon,   // the madwoman near where a new game begins
    [strangerForge.id]: strangerForge,         // the first meeting with him: two madmen in his workshop
    [strangerForgeWon.id]: strangerForgeWon,
    [nikoli.id]: nikoli,   // Nikolai, the Panzerian general, hunting for Commander Mentoras (story/encounters/story/nikoli.js)
    [nikoliAfterBattle.id]: nikoliAfterBattle,
    [amputatorOsric.id]: amputatorOsric,   // the Amputators' Senior Surgeon Osric, in the first small graveyard of act 1 (story/encounters/story/amputators.js)
    [arcKnight.id]: arcKnight,   // an Arc Knight, act 1's mini boss, outside the Hooded Stranger's workshop (story/encounters/story/arcKnight.js)
    [arcKnightFallen.id]: arcKnightFallen,
    [arcKnightPatrol.id]: arcKnightPatrol,   // act 2: Arc Knights on patrol in the plains, rare
    [amputatorGarrick.id]: amputatorGarrick,   // Surgeon Garrick, going mad: Osric's quest
    [amputatorGarrickFallen.id]: amputatorGarrickFallen,
    [kagerou.id]: kagerou,   // Kagerou, by the great bones in the desert: the Sand Castle's two quests (story/encounters/story/kagerou.js)
    [mirageVortex.id]: mirageVortex,   // act 2: the miragewright dies, its sand gathers in the distance (story/encounters/story/codey.js)
    [dryKrakenAmbush.id]: dryKrakenAmbush,   // act 2: the Dry Kraken rises out of the desert, holding Codey (story/encounters/story/codey.js, story/storyAmbush.js)
    [codeyFreed.id]: codeyFreed,
    [jaeger.id]: jaeger,
    // act 3: the three heroes' stories come together (story/heroes.js, story/encounters/story/heroesNorth.js)
    [codey.id]: codey,
    [strangerMark.id]: strangerMark,
    [pursuer.id]: pursuer,
    [pursuerWon.id]: pursuerWon,
    // act III: the way below (story/encounters/story/heroesNorth.js): the outpost stormed, the hatch to the Panzerian halls (the council is the
    // Hooded Stranger's own: hoodedStranger.js)
    [outpostStorm.id]: outpostStorm,
    [outpostBreach.id]: outpostBreach,                   // through the gate: the siege of the garrison (encounters/outpostGarrison.js)
    [outpostGarrisonDown.id]: outpostGarrisonDown,       // one of the garrison beaten: off the map for good
    [patrolDown.id]: patrolDown,                         // a hunted patrol beaten (a madman for "Knock, Knock", the desert fort's legionaries): counted, off the map
    [outpostYard.id]: outpostYard,
    [outpostTaken.id]: outpostTaken,
    [hallsHatch.id]: hallsHatch,
    // in the halls (story/encounters/story/maulwurf.js): Jaeger on the Great Bridge, the waking of the Maulwurf, the dig
    [jaegerBridge.id]: jaegerBridge,
    [jaegerBridgeWon.id]: jaegerBridgeWon,
    [outpostReturn.id]: outpostReturn,
    [nikoliHalls.id]: nikoliHalls,
    [jaegerHalls.id]: jaegerHalls,
    [greatForge.id]: greatForge,
    [greatForgeWon.id]: greatForgeWon,
    [hallsCistern.id]: hallsCistern,
    [hallsCisternWon.id]: hallsCisternWon,
    [maulwurf.id]: maulwurf,
    [digKennels.id]: digKennels,
    [digEngines.id]: digEngines,
    [digDeep.id]: digDeep,
    [maulwurfTunnel.id]: maulwurfTunnel,
    [maulwurfLanded.id]: maulwurfLanded,
    [meadHearth.id]: meadHearth,   // in the mead hall of a village of the snow (MEAD_HEARTH)
    [hangingShroud.id]: hangingShroud,   // in the trees of the Marionette Forest (AWAKE_MARIONETTE_TREE)
    [glassHands.id]: glassHands,   // in the hollows of the Glass Glacier (encounters/glassHands.js)
    [nikoliBrothersWon.id]: nikoliBrothersWon,   // Jaeger, posing as his brother Nikolai, in the hoard of the first catacombs (story/encounters/story/jaeger.js)
    ...Object.fromEntries([headhunter, nightmareKill, poachersNightmareLair, poachersNightmareWon].map((e) => [e.id, e])),   // Ignacio Cuervo of the Headhunters, and the hunt he sets (story/encounters/story/headhunter.js)
    ...Object.fromEntries(FROZEN_TOWN_SCENES.map((e) => [e.id, e])),   // the three towns of Panzeria he was dragged through
    ...Object.fromEntries(ROAD_NORTH_SCENES.map((e) => [e.id, e])),   // and the outpost and the halls at the end of that road, with Mentoras
    ...Object.fromEntries([nikolaiCamp, nikolaiCampWon, nikolaiHunters].map((e) => [e.id, e])),   // the camp Nikolai left, and the order his brother's men died with
    [quicksand.id]: quicksand,   // the desert's hazards (encounters/desertHazards.js): quicksand any time, a cyclone only in a sandstorm
    [cyclone.id]: cyclone,
    [cycloneHeart.id]: cycloneHeart,
    [borderDuel.id]: borderDuel,   // the two still fighting at a crossing of the border river (encounters/borderDuel.js)
    [skirmish.id]: skirmish,   // an Alterian legion's assault on a Panzerian outpost: take them all on, join a side, or watch (encounters/skirmish.js)
    [skirmishAllWon.id]: skirmishAllWon,
    [skirmishAlterianWon.id]: skirmishAlterianWon,
    [skirmishPanzerianWon.id]: skirmishPanzerianWon,
    [ruinedCarriage.id]: ruinedCarriage,   // a broken merchant carriage on the plains: loot, or the shackled steeds (encounters/ruinedCarriage.js)
    [ruinedCarriageCleared.id]: ruinedCarriageCleared,   // ... and searched at leisure once its herd is beaten
    [prologue.id]: prologue,
    [actTwo.id]: actTwo,
    [peculiarScarecrow.id]: peculiarScarecrow,
    [oldGravestone.id]: oldGravestone,
    [caveIn.id]: caveIn,
    [arrowTrap.id]: arrowTrap,       // the catacombs' traps (map objects TRAP_ARROW / TRAP_PIT / TRAP_AXES)
    [pitTrap.id]: pitTrap,
    [swingingAxes.id]: swingingAxes,
    [catacombVaultDoor.id]: catacombVaultDoor,   // the catacombs' locked vault, its boss and the boss's end (story/encounters/catacombDepths.js)
    [infernusSentinel.id]: infernusSentinel,
    [infernusSentinelFallen.id]: infernusSentinelFallen,
    [sandKing.id]: sandKing,   // the Sand Castle's boss, on his throne (story/encounters/sandCastle.js)
    [sandKingFallen.id]: sandKingFallen,
    [shackledBetrayal.id]: shackledBetrayal,
    [shackledBetrayalEnd.id]: shackledBetrayalEnd,

    
    // <-- Add your new encounter here
    
    // When you make a new encounter, it's just two quick steps:
    // 1. Import it at the top.
    // 2. Add `[yourEncounter.id]: yourEncounter,` right here.
};

// The moments that sometimes teach a trait, good or bad (story/encounterTraits.js): put into the stages above, once.
export const MISSING_TRAIT_STAGES = applyEncounterTraits(encounterDefinitions);
// each stage's picture: the character at the angle and in the pose of what is being said, a scene as it unfolds (encounterPoses.js)
applyEncounterPoses(encounterDefinitions);
