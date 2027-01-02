# Shackle Breaker: story reference

The story the game and the book (*Shackle Breaker*, by Owen Walstrom, unfinished) share. Check new dialogue, quest text and encounters against
this, so the game never contradicts the book or gives a secret away early. **Secrets are marked; never let a line reveal them before the story does.**

**The book covers the 3 to 5 years leading up to the game**: the artifact, the court, the road to war. **The game takes place after it**, after the
fall, when the player breaks out of the king's chain line. This page is a living document: add to it and change it as the story and the game grow.

## The world

- **The Altus Kingdom** (Greek naming): the kingdom of the Altus dynasty. Its people are **Alterians**. Capital with the **Altus Keep**: outer walls
  around a mountain, a long climb to the inner walls, the **Great Hall** (thirty granite columns, five rows of six, open to the sky) and the palace.
  Rich and festive in the years after the artifact was found. Ruled by four regional governors and the king, each with a fifth of the vote.
- **Panzeria** (German naming): the Altus Kingdom's oldest ally, in the snowy **Panzerian mountains** to the northeast, above the **Bleached Sea**
  (milky white; pink like a pearl at sunset). **Panzerians** are big, tundra-born master engineers: armor with blades, wrist crossbows, spring
  boots, gauntlets; swords forged with the Panzerian salt geysers. Few of them are left. Their symbol is a pouncing tiger. Tensions with Altus grow
  over the artifact.
- **The Namuh** ("human" backwards): the people of Namuh, the grey land in the south that the Glass Glacier shuts in. Nobody in Altus had heard of
  them before the war. Nocturnal; they speak in sign language and the smallest body language. **The tragedy of Namuh**: in a different age the
  artifact came to two lands. **The Namuh rejected it; Infernus embraced it, and the Namuh suffered at the hands of Infernus's use of it**: it corrupted
  their land and turned its people into **literal shadows**, burnt on the walls and the ground where they stood. Some of them
  gained the power to turn into a shadow and back: it is called **casting your shadow**. Those few, the last living Namuh, are the **nightblades**,
  Codey among them. When Altus dug the artifact up they were sent to stop the kingdom from using it any further, and from suffering the fate of
  Namuh. **Most of them are good.**
  - *Added for the game, to confirm:* the way it happened: what Infernus asked of the artifact had to be paid for by somebody (as all magic must), and one
    morning it reached through the air and took it from Namuh; the same light fused the sand at the land's edge into the **Glass Glacier**; a shadow does
    not grow old, which is how Codey can come from another age and be about as old as Jacob; in the dark a shadow forgets its shape, and then whose it
    was (the **Lost Shadows**, made but not met anywhere for now). The Namuh sign of a raised open hand means **enough**: their answer to the artifact, and what they came to
    tell Altus, who took it for surrender.
- **The Infernus Kingdom**: an ancient kingdom **below the Altus Kingdom**, of the **ancestors of the Alterians**. Long before the book, in the same past age as the tragedy of Namuh, it had the
  artifact too. It embraced it, and the Namuh paid for that first; then its own people went mad with it, and the kingdom was destroyed. Altus is repeating its history without knowing it. The catacombs under the
  mysterious altar (in a cave of the plains; whoever touches the skull on it uncovers them, from Sparks of the Mad on) lead down toward it, and an **Infernus Sentinel** guards each doorway (see below).
  - **How the artifact came back**: it lay where Infernus had left it until **about 10 years before the game**, when an expedition from Altus went down into
    the ruins and brought it up (see "The stones, the artifact and magic").
- **On the game's world map** (shared/world/realms.js) there are six: the **Altus Kingdom** (the Altus Plains, the Blighted March and the Marionette
  Forest), the **Shifting Sands** (the desert), **Panzeria** (the snowy mountains), **Namuh** (the Namuh Wastes, shut in on every side, against the land and the sea, by the Glass Glacier, a sheer wall of glass nobody can cross), **Infernus** (the Craters) and the **Milky Sea** (the ocean).
- **The Shackle Breakers**: runaways from the king's prisons, bound in magical chains. Rumoured to be a myth. The player is one.
- **The shackled, and the curse**: the curse of this world is **madness**, and the word for it is **"shackled"**. Before the fall, those who
  showed signs of madness were put in shackles (the king's chain lines); so a man who has gone fully mad is said to be **shackled**, chains or no
  chains. Those bound in the **unbreakable chains** are thought **doomed to go mad**: it is only a matter of time. **After the fall of Altus
  everyone began to go mad**, even those who were never bound, and so became "shackled" too. Say it this way in the game: going mad is "going
  shackled" (not "the rot", not "the way of the iron"). Iron on a wrist means a chain, not the madness itself.
  - **SECRET: the cause.** Nobody knew it at the time: the madness came from the **study of insight**, the magic the artifact brought. Never let a
    character state it as fact in the early acts (they may fear magic, or mock its users, but not know why the mad go mad).
- **The hanged of the Marionette Forest**: at first the kingdom killed the shackled **silently**, to keep the people calm, and called it a fever. It did
  not work. So in its **latter years** Altus began to **hang** them, in great numbers, in the forest south of the Blighted March, each sewn into a
  sack with a number instead of a name. They hang there still, from trees everywhere, turning on their ropes like puppets: hence the forest's name.
  The rope did not finish all of them: some **come alive** when anyone comes near (the **Hanging Shroud**; encounter `hanging_shroud`).
- **The Royal Guard and the Arc Knights**: the old **royal guard** of Altus, commanded by Mentoras, used no magic. In the year leading up to the fall
  the king came to rely on his new **Arc Knights** instead: knights who infused their weapons and armour with the artifact's magic (the fire in
  their blades and plate). The old guard was phased out. The Arc Knights are the guard of the corrupted king now, the **enforcers of his will** in
  the dark lands: they knelt to take the fire, and the king's voice came with it; bound and cursed, they serve him still, even from the ruin (in the
  game, act 1's mini boss waits in the Hooded Stranger's yard, and from act 2, after Darius, more of them patrol the plains). They mean nothing to the mad and the
  mad nothing to them: they come for whoever the king wants dead.

**The border river.** Altus and Panzeria were at war once. Wherever a way crosses the river between them, both banks still have their wooden spikes and siege weapons, half of them wrecks, each pointed at the other side (world/borderWorks.js). Three to five soldiers keep each bank: legionaries and watchmen the Altus one, frostbitten warriors and frozen trappers the Panzerian one. Nobody gives them orders any more: they are hollow, and go on fighting each other for no one. When somebody disturbs two of them at it, both stop at the same moment and turn together (story/encounters/borderDuel.js). That is how the game shows that Dolos moves both sides; nobody in it says so.

## The stones, the artifact and magic

- **SECRET, for later: the artifact is a stone tablet from another world.** Mentoras calls it "that cursed plate" in act 1 and says no more; **no character
  explains** the word before the reveal. Only the Insights tell of it (below).
- **The artifact** is the first and **brightest** stone. It fell in an age long past (most people think it came down in their own time, like the
  others) and was found **before the war, about 10 years before the game** (about 5 before the book opens). The king called it a gift and built a palace and a shrine to it.
- **Where it was found: the expedition into Infernus.** Mentoras, his son **Jacob**, the king and Governor Darius went down into what is
  left of Infernus, **ruins under the capital, older than Altus**. **The dead rose against them.** At that time magic was unheard of outside legends, and
  the undead were an utter shock to everyone. After the battle they found the artifact, lying before a **spatial rift**, and **it absorbed Jacob**. Not long before,
  Mentoras had told him he was not good enough: his last words to his son, and his deepest regret. Destroying it means taking it **back through the rift it came out of** (Codey's
  idea; Mentoras once tried to break it, and "it did not break. I did."). The way down: the capital is shut and the king sealed its stair, so the
  heroes go under it, through the **Panzerian halls** (stone pillars, rivers of lava, a steam-and-iron Panzerian city), where a Panzerian digging
  construct, the **Maulwurf** ("mole" in Alterian), can dig up into the capital.
- **The other stones kept falling all through the war**, one here, one there, year after year. (Not all on one night.)
- **Magic** came with the artifact; before it, magic was only a legend. It is like a science, neither good nor bad: the energy for a spell must come **from the caster or from someone
  else**. In the game, what a character learns of it (each Insight read) and the cruelty of their choices take a piece of them (corruption, the shackles). Casting itself costs nothing of it.
- Those who use the artifact's power go wild-eyed and laugh without end. People who never use it are mocked as **"lightweights"**.
- **SECRET: Dolos**, an ancient being **from another world**, is trapped inside the artifact and slowly working his way out. He subtly manipulates the king, and
  he pulled the strings of the war (below).

## The truth the Insights tell

Every Insight that is **let in** is heard as an incantation, and under it the next line of the true story is told (shared/abilities/forbiddenTruths.js `THE_TRUTH`,
ui/revelation.js). Always in this order, whichever Insight it is and whoever of the party takes it in; each player's own count is saved (`gameState.truths`). This is the one
place where the secrets of the artifact, the madness and Dolos may be told before the story's own scenes come to them: **characters still do not know, and do not say, any of it**.
Jacob is never named: "the stone kept the son" is as near as it comes. The last line turns on the listener: it was Dolos speaking all along.

1. It did not begin here.
2. There is another world. It has another sky.
3. Something was shut away there, in a plate of stone.
4. The stone fell out of that world, and into yours.
5. Two lands saw it come down.
6. One raised an open hand to it, and said: enough.
7. The other knelt. Its name was Infernus.
8. Infernus asked, and the stone gave. It always gives.
9. Someone must always pay. The land that refused paid first.
10. Its people are shadows now, burnt where they stood.
11. Then Infernus began to laugh, and could not stop.
12. The dead kept the stone, in the dark under Altus.
13. Ten years ago, a king went down and took it from them.
14. A son went down with him. The stone kept the son.
15. The king called it a gift, and built a palace for it.
16. Every Insight is a piece of it, let into you.
17. That is the madness. It was never a fever.
18. There is someone inside the stone.
19. He spoke to the king, in the king's own voice.
20. No one wanted the war. He did.
21. Now every side of it moves when he moves.
22. His name is Dolos.
23. The stone will not break. But the door it fell through is still open.
24. He is almost out. Every Insight has helped him.
25. Who did you think was telling you this?

## People

- **Cornelius Mentoras**: commander of the royal guard, a royal adviser. Early 40s, observant, disciplined, blunt, guilt-stricken. Broadsword;
  later a chained sword bound to his wrist. His refrain: **"Good enough"** / "Not good enough". Husband of Gwen, father of Jacob and a younger son.
  Friend of the king (once). Rival of Jaeger, friend of Nikolai.
  - **SECRET: he is the Hooded Stranger** of the game (to be revealed later). Shackled, further along, slowly losing his mind; he hears voices.
    Genuine, never cruel, very hard on himself; tells only what is needed and nothing of his own story outright (the player pieces it together).
    Not overconfident. A dry, dark humour, always at his own expense. His grief for Jacob stays hidden until the very end of the desert questline.
- **Gwen Mentoras**: his wife. Joyful, wise, a hunter and healer, later a ranger; bow and arrows. After the Namuh attack she flees with their
  younger son to the rangers, and becomes one of them. **She is alive when the game begins, the King's captive**: he found her among the rangers, and keeps her in the capital beside the artifact.
  She is why Mentoras hunts Darius: whoever the King holds, Darius was told where. To the player he says only that he is looking for someone important to him. The King's letter in the dead man's sleeve
  (the end of act 1: story/encounters/story/actTwo.js) tells him where she is; he reads it himself, and still does not say who she is. **That she is Gwen, his wife, is for him to tell later.**
  (On the old road, for older saves, the player read the letter: gwenLetter.js, heroes.js `oldRoad`.)
- **The Mentoras sons**: two. **Jacob** is the elder; the **younger son** has no name yet (he flees with Gwen to the rangers).
- **Jacob Mentoras**: their elder son, dead five years when the book opens. On the expedition that brought the artifact back (about 10 years before the game),
  the artifact **absorbed** him, after the battle with the undead. Mentoras's last words to him were harsh: "Not good enough."
  - **SECRET: Dolos is Jacob** (revealed at the end).
- **The king**: called **Saul** in the book's chapters and **Belshazzar Altus** in the outline (the game never names him yet). Kind at first, slowly
  corrupted by the artifact and Dolos. Uses its magic (lights and quells fire). Turns on Mentoras after the attack on the capital; goes mad; the
  kingdom falls. **SECRET: he becomes Dolos's puppet.**
- **Darius**: **regional governor** of the central province and **one of the king's advisers**. Arrogant, entitled, a flatterer of the powerful,
  loves dramatic entrances and name-calling ("Lightweight"). The artifact's eager champion. In the game: before he shut himself in the
  capital the king gave him **the people** to keep: *"Keep them safe until I return."* They went mad all the same, and laughed, and never stopped. He put the
  laughing ones to rest, and in the quiet after it he understood that **the dead do not laugh**: so he saved everyone, the sane with the mad. That is the massacre
  of **Vicus Paludis**; its dead hang from the trees of the square. His decline is told by six letters to the town, found by the player in the houses Mentoras has them search
  for survivors (there are none; each household lies side by side, hands folded): bread for any house that goes without; the laughing will pass; the King's order to put the mad
  down, which he carries out himself; there are more every day, and he cannot kill it; the mad are lost, but those who have not begun can still be saved; "I will come to your
  house tonight. Then you will be safe." What is left of the legion stands guard before his mansion: it is stormed there, or entered by its cellar. He has the accursed who still have their wits brought to him, so as not to come too late. His guilt is
  that he failed the king; that it was his own artifact that drove them mad he only comes near to on the last page of his ledger ("Mind what you give. It always counts."). He
  kneels before the king's empty throne in the hall of his mansion, sees that the player's eyes are still clear, and means to save them too. His last words: *"I kept them safe, my king. Didn't I?"*
  (Darius the Groveler, the end of act 1. He no longer has anything to do with a stone. He is fought twice over: cut down on his knees, he gets off them, *"On my knees... All these
  years, on my knees for him"*, and fights on in a rage: shared/battle/bossPhases.js.)
- **Jaeger Ironson**: Panzerian general, Mentoras's analytical rival; ruthless (a hunt where his four companions froze to death).
  Spring boots, gauntlets. Later corrupted, sent to hunt the escaped Mentoras.
  - *In act 1* (story/encounters/story/jaeger.js) he sits among the hoard of the first catacombs the player walks into, **posing as Nikolai**, and asks where Mentoras is. Told, he gives an Insight of Darkness,
    his own corruption held out like a present. Told or not, he walks out as the talk ends. Mentoras tells the player who that was at the end of act 1, if they speak of him. It changes nothing after that:
    **he is met again in the Panzerian halls, on the Great Bridge, keeping them from the Maulwurf**.
- **Nikolai Ironson**: Jaeger's brother, Panzerian general. Witty, boyish grin, missing teeth, speaks in the third person in broken Alterian, yet
  educated at both a Panzerian and an Alterian university. Mentoras's friend. Later joins him and Codey.
  - *In act 1* (story/encounters/story/nikoli.js) he can be found at his camp, in the first clearing of the snow the player comes near (shared/world/nikolaiCamp.js), three starving snow leopards closing in on
    his fire. Helped, he thanks the player, asks after Commander Mentoras, an old friend he did not always agree with (told, he gives an Insight of Ice), and sets them on the Panzerkamfer. He stays by his fire
    until Darius is dead, told or not: the snow does not let him leave. He and Mentoras have **not met again yet**.
  - *In act 2* he is gone. He is asked for by Mentoras at the end of act 1 (*"An old friend."* ... *"An acquaintance, by the end."*): friends who differed over the artifact before Altus and Panzeria went to war, and the
    one man who could get them into the capital. At the same camp he is not by his fire any more (story/encounters/story/nikolaiCamp.js): three of Jaeger's men lie
    dead by a fire cold for days, snow leopards at them, and on one of them is Jaeger's order to hunt him down and kill him as a traitor to Panzeria. Mentoras meets the player there, and reads the rest from the
    snow: Nikolai killed those three, and others dragged him off alive, along a road with three towns on it. Mentoras goes over the ridge to find out where it ends; the player takes the towns.
  - **The three frozen towns** (quest "Nobody Goes Inside"; shared/world/frozenTowns.js, story/encounters/story/frozenTowns.js). Panzeria went mad as Altus did, laughing; its people went on with what they
    were doing, and when the cold came nobody went inside. They are not in ice: they stand where it took them, at the chopping block, with the broom, around the ashes. Not all of them are dead.
    *Holzheim* split firewood up to the roofs and never lit any. *Aschfeld* burnt its houses, one after another, to keep warm. In *Hohenfest* a wedding is still being danced. Nikolai left a joke in each, and
    General Jaeger an order on each square, from *"Light your hearths, bar your doors"* to *"Nobody is to go inside. Nobody is cold."* In Hohenfest Mentoras comes back: the road ends at the Panzerian outpost
    and the old halls under it, and they will go in together.
  - Every village of the snow has its frozen townsfolk, its own houses, and, instead of a stable, a **mead hall**: tables laid, the hearth laid and never lit, nobody in it. The player can light it. (He was spelled Nikoli until now: the ids in the code, and the recordings, still are.)
- **Elsali / El Shadi, "Codey"**: a Namuh nightblade, about the age Jacob would be now had he lived. Mute, empathetic, quick, and a formidable
  warrior: he was sent to attack Mentoras in the attack on the capital and fought him to a standstill. The king imprisoned them together; after many
  years they were forced to work together to escape. A cautious, hesitant bond built on necessity and respect: they slowly learn to talk (his hand
  signs; Mentoras nicknamed him "Codey" for them) and earn each other's respect. At the very end, in one of the few words he ever speaks, he calls
  Mentoras "Dad", and heals his grief. Protagonist 2.
  - *In the game* (act 2, "The Hands That Speak": questDefinitions.js codey1 to codey3, story/encounters/story/hoodedStranger.js and codey.js): the
    Hooded Stranger, now in a desert workshop, sends the player after Codey (sand stalkers, the old road's calcified crusaders, the miragewrights),
    until the Dry Kraken rises out of the sand with Codey in its grip. The reunion is the only time Mentoras's grief slips out ("One of you did.").
- **General Sekrav**: general of the Alterian legion. Young, never defeated, popular.
- **Director Kokul**: director of Artifact Affairs.
- **Shmindolyn** and **Kurtucus**: legends. (The game's Kurtus' Brew nods to Kurtucus; Shmindolyn's Draught, which cures a bad trait, to Shmindolyn.)

## The story, in order

1. About 10 years before the game, an expedition (Mentoras, Jacob, the king, Darius) goes down into the ruins of Infernus under the capital, fights the
   undead there, and finds the artifact before a rift. It absorbs Jacob. They bring it home, and magic with it.
2. Years of plenty and festivity in Altus; magic spreads; the first madness. Tensions with Panzeria over the artifact (the book's chapters 1 and 2).
3. The war. The nightblades are sent to Altus to stop it from using the artifact. The Panzerian army comes to the same meeting, at the same time, to demand equal
   use of it. **No side truly wants to fight.** Dolos, through the king, sees to it that they do, and the meeting ends in a battle ("the battle beneath no
   banner"): the war between the ancient allies Altus and Panzeria, and the newly discovered Namuh. Mentoras and a
   nightblade fight to a standstill; the king breaks it up with the artifact's magic and binds the nightblade and a Panzerian general in magical
   chains. Mentoras scolds the king and tries to destroy the artifact; the king stops him and sends him to prison with them.
4. The king sends Jaeger after Gwen and her younger son; they escape to the rangers. Years later the King finds her there, and takes her to the capital. Mentoras hears nothing of her until the King's letter to Darius.
5. **The fall of the Altus Kingdom**: the people go mad from gluttony and magic; the mad fill the prisons, then the kingdom becomes mindless
   hollows. Dolos rules through the king.
6. Years later, Mentoras breaks out with Codey (the Shackle Breakers). Jaeger hunts them. Nikolai joins them.
7. The end: Dolos is revealed as Jacob, blames Mentoras for everything; a last battle; Mentoras offers his son redemption, Dolos uses it to wound
   him mortally, and is defeated. Codey finds Mentoras and calls him Dad; Mentoras calls him son and dies at peace.

## How the game follows it

- The player is a nameless prisoner in the king's chain line who breaks free (the prologue): a Shackle Breaker, after the fall.
- The madmen, magic addicts, rotters and hollows are the people of Altus gone mad; the legionaries and watchmen in "the old colors" still march as
  if the war never ended (Darius's soldiers, still holding his town).
- The catacombs (act 2) end in a dark round hall where an **Infernus Sentinel** stands (one in every catacomb, so never "the"): a living stone statue of a cosmic knight, cracks in its armour
  open onto a moving night sky. It guards the doorway down to Infernus. What the game says so far is short and cryptic: waking, *"Again the light. Again the fall."*; broken, *"Below, they remember."* That Infernus were the Alterians' own ancestors, driven mad by the same
  artifact, is **not stated yet**: keep it for when the story goes down there.
- The acts: act 1 runs until Darius dies (the voices start inside it, when the first of the King's Arc Knights dies: Dolos turns his eye to the party); act 2 begins with Darius's death (the world a little harder). Over his body the hooded man reads the King's letter: the one he was looking for is alive, in the capital. He tells the player no more than that she is important to him, gives his true name, and thanks them. They want to get to the same place, he for her and the player for the artifact; the capital is shut, and the one man who could get them in is an old friend, Nikolai Ironson. He goes ahead, and they are to meet in Panzeria. The quest "An Old Acquaintance" shows a wide ring on the map; in it is Nikolai's camp, with snow leopards at the bodies of Jaeger's men, and Jaeger's order; there Mentoras joins the player again. **The main story of a new game stops there for now** (what is meant to come next: "The plan for acts 2 to 5", below). What follows is the old road, walked only by saves that were on it already (heroes.js `oldRoad`): the party regroups in the Shifting Sands and looks for Codey; act 3 begins when the Dry Kraken dies and the heroes go north; from the council around the fire at Mentoras's camp the world is a step harder, still in act 3; act 4 begins when the dig ends in Namuh (story/actDefinitions.js). The blood moon is held back for a later act. The main quest never pauses: each step is handed in to someone in person, or finishes by itself and puts the next in the journal. The quests keep their own pace. Corruption is the cost of learning magic (Insights) and of cruel choices; the shackles take those who give too much. The game never explains it outright: Darius's last words and the warm shackles hint at it.
- **Act 3, second half: the way below** (story/encounters/story/heroesNorth.js, hoodedStranger.js): once the camp's story is settled (the reunion, the brothers,
  or Mentoras freed from Jaeger, in which case Nikolai has tracked Jaeger to the camp and arrives first), the three heroes sit around the fire
  (quest "Around the Fire"). They plan to take the stone back through the rift; Nikolai lets slip who was on the expedition ("And the boy. Jacob.")
  and Mentoras goes quiet. He tells of Infernus, ten years ago, and of the dead getting up, but not what became of his son. The way under the capital is under the Panzerian outpost by the camp: "Storm the
  Outpost" (the gate's sentries, then its war beast, a Panzerkamfer; the player fights alone, the three are busy with the rest of the garrison),
  then "The Halls Below": a hatch in the yard. Nikolai picks it; he and Mentoras stay up top to hold the yard ("You go down first. Find the
  Maulwurf."), and the player goes down alone.
- **The Panzerian halls** (world/generators/hallsGenerator.js, world/hallsPuzzle.js; quest "The Maulwurf"): a buried city as big as a biome. Its
  districts stand like castles on rock islands in a sea of flowing, glowing lava, linked by long walled bridges with windows onto the lava. Inside
  their walls they are packed tight with houses and blocks of basalt, narrow alleys between them, like a city of its own: the landing, the ward,
  the barracks, the great hall of pillars, the foundry, the works, the clan halls and, past the great gate, the hangar. The puzzles are the
  sand castle's, in steam and iron. A lever in the barracks raises the ward gate. Slag blocks pushed onto pressure plates raise gates. Slag pushed
  into the lava of a channel sinks and cools to a crust you can walk on, and two in the right column bridge it. Three valves (foundry, works, clan
  halls) send steam to three gauges at the great gate, and when all three are lit it opens. A reset lever stands at every puzzle room. In the
  hangar the Maulwurf sleeps cold on its treads: "It will take Nikolai's hands to wake it." What comes after is
  below. Regular tigers, the beast handlers who still work them, cursed Panzerian armor (steam-driven warlord harness with nobody inside, which nobody told to stop), and slag fiends (Panzerian smiths the curse
  has grown into their own slag and forge) walk its streets.
- **Jaeger on the Great Bridge** (encounters/story/maulwurf.js): between the great gate and the hangar he stands with an Arc Knight on either side,
  his eyes white from edge to edge. The Arc Knights are the king's own, who broke Panzeria's armies, and the player can ask why they stand with
  him: "They stop when I stop. I also found it strange. At first." One voice, in all of them, and he thought it was his. **SECRET: the voice is
  Dolos, and it holds every side of this war; Jaeger is going shackled.** Nobody names it. Beaten, the knights go out with him like one breath, he
  is himself for a while, and he has the Maulwurf's heart: told to burn it, he kept it.
- **The Mole Wakes**: Nikolai is fetched down from the yard, and the brothers face each other. Jaeger asks Nikolai to finish it "while it is me who
  asks"; the player decides (spared, he holds the hangar's gateway against the voice and everything else; or he is given to the fire). A living
  coal from the great forge, whose master has grown into it, and water from the old cistern, which a suit of it guards: "Nobody drinks." The
  Maulwurf wakes, screaming; Mentoras and Codey come running down. The outpost is lost: "All of them in step."
- **Only Down**: the dig. Three fights with no rest between them (the old kennels, a suit of cursed Panzerian armor still digging, and dressed black stone far
  older than Panzeria, carved with a kneeling crowd covering their ears). Then the quiet stop: Nikolai asks about Jacob, once. "The last thing I
  ever said to him was that he was not good enough." At the end of the
  tunnel the drill turns in open air: a ledge of black dressed stone, steps as tall as a man, one low hum. They never reach the steps. The
  Maulwurf has broken into the rift from the side; the ledge goes, the levers do nothing, and the four of them fall "in a direction that has no
  name", past violet that streams up the other way. (A world begun before there was a world map has no Namuh: there they stop at the steps.)
- **Act 4, Namuh: still to be written.** The dig puts the party down in the Namuh Wastes beside the Maulwurf (encounters/story/maulwurf.js
  `dig_deep`, world/namuhSites.js), and the main quest stops there: no quest is given, and nobody is met. The Maulwurf takes the party back up to
  the outpost whenever they like, and its tunnel in the hangar leads down again. Nobody can walk into Namuh, or sail to it: the **Glass Glacier**
  closes it on every side, coast and all. Its hollows can be explored from outside, and in some there are the shadows of open hands in the glass,
  small ones too, but none leads through. The world is a little harder from the landing on (story/actDefinitions.js, act 4).

## Act 2, the one trip (built: encounters/story/roadNorth.js, story/companions.js)

Where the road of the three frozen towns ends, by the Panzerian outpost nearest the last of them, Mentoras has his tent and a fire.

- **Where the Road Ends.** He is waiting under the wall by the gate: "Nikolai sings when he is cold, and when he is hungry, and when he is asked not to. I have listened for two nights." Jaeger's own order held up
  to the sentries, the horn-blower reached over the wall, or knocked off it with a stone: two to fight, not three. Then the garrison, every one of them, and the war beast. The key to the halls is on its collar.
- **Mentoras goes along** from the gate on, and Nikolai from his cage on: they walk at the end of the party's line, fight in every fight (one of them on the field beside two of the party, both beside one), and are
  in every scene. Out of the gate they wait there.
- **The City Under the Ice.** Nikolai is in the barracks, in a tiger's cage ("Tiger was very upset"), by the lever of the ward's gate. The bars bent or the keys taken, he fights too; the tiger stared down, it walks off and only
  its keeper fights. Jaeger signed the order to kill him, then came himself and caged him instead, and stands there every night without saying why. Nikolai knows what the Maulwurf wants: fire, water, and its heart,
  which is in Jaeger's coat.
- **The Mole Wakes.** Jaeger on the Great Bridge with two Arc Knights, his brother and Mentoras before him. What was told him in act 1 comes back ("You told me where he sleeps. I went there, and he was gone. I put
  everything back where it was"). Nikolai's voice, or his own order read to him, reaches him for a moment, and he fights weaker. Beaten, he is himself; the brothers, the heart, and the player decides (spared, he stands at the
  end of the bridge; or Nikolai does what he asks). The Maulwurf wakes, and must eat coal for days before it can dig. **The main quest stops there for now**; next is the dig.
- The old road (fetching Nikolai down from the yard, Codey with them) is only for saves that were on it.

## The plan for acts 2 to 5 (a draft: of it, act 2 is built up to the waking of the Maulwurf)

What pulls it all along: **Mentoras wants to get into the capital for Gwen, the player for the artifact**, and the King has shut it. Every act is the next way in, or what stood in it.

1. **Act 2, Panzeria.** The player meets Mentoras at Nikolai's camp; Nikolai was taken alive to the halls under the outpost. The two of them storm the outpost **together** and go down together: **one trip to
   the halls**, at the end of which Nikolai is free and the Maulwurf awake. Nikolai was hunted because he would not wake it for the King; he was kept alive because nobody else can. Jaeger waits on the Great Bridge.
   They dig for the capital. (The scenes of the old road are there to be reused: the siege, the bridge, the waking of the Maulwurf, the dig. Codey is not with them yet.)
2. **Act 3, Namuh.** The dig breaks into the rift and throws them out in Namuh, shut in by the Glass Glacier, the Maulwurf broken. There they learn what the artifact did to a whole people, and that it cannot be
   broken, only sent back through the door it came out of. Codey finds them, and knows the one way out: the tunnels the **Dry Kraken** bores under the glacier to reach the desert.
   As they come up into the sand it takes Codey, and they fight it to get him back.
3. **Act 4, Infernus.** Codey leads them under the capital, to the place where the expedition found the artifact. The truth of it comes out there, where it happened: another world, Infernus that
   embraced it, Namuh that paid; and Mentoras says at last who he left behind, both of them: Jacob, and Gwen. A voice out of the rift answers him.
4. **Act 5, the capital.** Up from below, into the keep: Gwen freed, the King, the artifact taken, and carried back down to the rift. Dolos (see "The story, in order", 7).

Open: whether Gwen is freed before Infernus, so that she is there for the truth; what became of the younger son.
