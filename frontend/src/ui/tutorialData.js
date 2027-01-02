/**
 * First-visit cards, one per screen. Shown once by TutorialOverlay the first time a screen opens after the prologue
 * (Settings > Replay Tips shows them all again), and kept as the pages of Settings > Controls.
 *
 * Each card has a `label` (the short name on its Settings page), a `title`, an `intro` line, its controls and its notes, and an `icon` where the game's menu
 * has one for the screen (ui/statIcons.js).
 *   rows    the controls: { keys: ['W', 'A', 'S', 'D'], text: 'Walk' }. The keys are drawn as key caps; '-', '/' and 'or' between two keys as plain text.
 *           Mouse actions use the words 'Click', 'Right-click', 'Hover', 'Wheel', 'Drag'. No more than 5 keys and 6 rows, a line or two of text each.
 *   notes   what the screen is good for, or how the thing it shows works: { title, text }, 3 or 4 of them, two or three lines each.
 * The key names here must match the controllers' bindings (overworldController MENU_KEYS, battleController BATTLE_KEYS, characterSummaryController,
 * worldMapController, baseController INTENT_BINDINGS). backend/test/tipsnewgame.test.js checks the shape.
 */

export const TIPS = {
    overworld: {
        label: 'World',
        title: 'Exploring the World',
        intro: 'The road stretches on. Where it ends, you do not yet know.',
        rows: [
            { keys: ['W', 'A', 'S', 'D'], text: 'Walk' },
            { keys: ['Shift'], text: 'Hold to run' },
            { keys: ['Space'], text: 'Talk to, open or use what is in front of you' },
            { keys: ['1', '-', '0'], text: 'Use the item or ability in that hotbar slot' },
            { keys: ['Esc'], text: 'Open the menu' }
        ],
        notes: [
            { title: 'Follow the diamond', text: 'It marks where your quest leads, on the minimap and on the map.' },
            { title: 'Mind your stamina', text: 'Running and wading spend it. Walking and standing still bring it back.' },
            { title: 'Patrols see what they face', text: 'Stay out of the cone in front of them, or come at them from behind.' },
            { title: 'Straight to a screen', text: 'P party, C character, J journal, M map, B crafting, O\u00a0system.' }
        ]
    },

    encounter: {
        label: 'Encounters',
        title: 'Encounters',
        intro: 'Not every meeting on the road ends in blood. Choose with care: the road remembers.',
        rows: [
            { keys: ['Space'], text: 'Show all the words at once, then pick the lit choice' },
            { keys: ['W', 'S'], text: 'Move between the choices' },
            { keys: ['Click'], text: 'Do either with the mouse' },
            { keys: ['Hover'], text: 'Point at an attribute to see what it does' }
        ],
        notes: [
            { title: 'It happens where you stand', text: 'Whoever you meet walks up and talks to you on the map itself.' },
            { title: 'Some choices are rolled', text: 'The attribute named on the choice is added to the roll. Reach the number and it works.' },
            { title: 'Send the right one', text: 'Where you can switch party member, let the one with the best attribute try.' }
        ]
    },

    battle: {
        label: 'Battle',
        title: 'Battle',
        intro: 'Turns fall to the quick. Spend carelessly and the road collects.',
        rows: [
            { keys: ['A', 'D'], text: 'Choose an ability' },
            { keys: ['Space'], text: 'Confirm it, then confirm its target' },
            { keys: ['Esc'], text: 'Step back, or take back the last pick' },
            { keys: ['Shift'], text: 'Show or hide what the lit ability does' },
            { keys: ['P'], text: 'Swap in a member from the reserve' },
            { keys: ['I'], text: 'Open your items' }
        ],
        notes: [
            { title: 'Two things to spend', text: 'Weapon skills cost Stamina, spells cost Insight.' },
            { title: 'Every blow has a type', text: 'Its icon and colour tell you which. Enemies shrug off some types and dread others.' },
            { title: 'Point at a status', text: 'Hover over the small icons beside a fighter to read what they do.' },
            { title: 'Retreat together', text: 'When one retreats, all who have not picked go too. There is no retreat from patrols or standing enemies.' }
        ]
    },

    party: {
        label: 'Party',
        icon: 'party',
        title: 'Your Party',
        intro: 'You were not the only one in chains.',
        rows: [
            { keys: ['Click'], text: 'Open a member\u2019s choices: Summary, Move, Exile, Spend Skill Points' },
            { keys: ['Drag'], text: 'Drag a card to change the order' },
            { keys: ['W', 'A', 'S', 'D'], text: 'Move between the cards, Space to open one' },
            { keys: ['Tab'], text: 'Go to the next menu screen (Shift + Tab goes back)' },
            { keys: ['Esc'], text: 'Back to the world' }
        ],
        notes: [
            { title: 'Three fight, the rest wait', text: 'The first three stand in battle. Those behind them are the reserve.' },
            { title: 'The first one leads', text: 'You walk the map as them, and they speak in encounters.' },
            { title: 'Tools are shared', text: 'An axe or pickaxe carried by anyone is enough for a tree or a rock.' },
            { title: 'Falling is not the end', text: 'Beaten, you wake where you last rested. Your bag waits in a grave where you fell.' }
        ]
    },

    character_summary: {
        label: 'Character',
        icon: 'character',
        title: 'Character',
        intro: 'Take stock of what the iron has left you.',
        rows: [
            { keys: ['V'], text: 'Switch between Stats, Insight and Skills' },
            { keys: ['Q', 'E'], text: 'Previous or next character' },
            { keys: ['Drag'], text: 'Drag an item onto a slot to equip it' },
            { keys: ['Space'], text: 'Open an item\u2019s choices: use, equip, hotbar, salvage, drop' },
            { keys: ['X'], text: 'Take off the lit item' },
            { keys: ['Hover'], text: 'Point at any number or item to read about it' }
        ],
        notes: [
            { title: 'Fill the hotbar', text: 'Items and field skills set here answer to the number keys on the map.' },
            { title: 'Some skills work on the map', text: 'Healing, light, wind and hiding do. The Field filter under Skills shows them.' },
            { title: 'Weapons have a temper', text: 'A temper is the weapon\u2019s own bonus. A trait belongs to the character.' }
        ]
    },

    level_up: {
        label: 'Level Up',
        icon: 'levelup',
        title: 'Level Up',
        intro: 'Every trial leaves its mark. Choose what keeps you whole.',
        rows: [
            { keys: ['W', 'S'], text: 'Choose an attribute' },
            { keys: ['A', 'D'], text: 'Take a point off, or put one on' },
            { keys: ['Q', 'E'], text: 'Previous or next character' },
            { keys: ['Hover'], text: 'Point at an attribute to see what each point does' },
            { keys: ['Enter'], text: 'Confirm. Nothing is final before that' }
        ],
        notes: [
            { title: 'Points are worth less later', text: 'Full worth up to 25, less past 40, less again past 60. NEXT shows what the next one gives.' },
            { title: 'Encounters use them too', text: 'The same attributes are added to your rolls.' },
            { title: 'A new level mends you', text: 'It also clears whatever harmful effects you carry.' }
        ]
    },

    journal: {
        label: 'Journal',
        icon: 'journal',
        title: 'Journal',
        intro: 'What you remember is little. Here is what you have learned since.',
        rows: [
            { keys: ['A', 'D'], text: 'Switch between Active Quests, the Chronicle and the Bestiary' },
            { keys: ['W', 'S'], text: 'Move through the list' },
            { keys: ['Space'], text: 'Read the lit entry' },
            { keys: ['Wheel'], text: 'Scroll a long page' },
            { keys: ['Esc'], text: 'Back to the world' }
        ],
        notes: [
            { title: 'Keep a quest in sight', text: 'A tracked quest stays on the screen while you walk.' },
            { title: 'Know your enemies', text: 'The Bestiary fills in as you fight: their numbers, and what they fear.' },
            { title: 'Hand it in', text: 'Some quests end by themselves. Others end with whoever gave them to you.' }
        ]
    },

    world_map: {
        label: 'World Map',
        icon: 'map',
        title: 'The World Map',
        intro: 'Only the land you have seen is drawn. The rest is still a rumour.',
        rows: [
            { keys: ['W', 'A', 'S', 'D'], text: 'Move the map, or drag it' },
            { keys: ['Q', 'E'], text: 'Zoom out or in, or use the wheel' },
            { keys: ['C'], text: 'Back to your party' },
            { keys: ['K'], text: 'Pin a marker under the pointer' },
            { keys: ['T'], text: 'Pick a waypoint, Enter to travel to it' },
            { keys: ['R'], text: 'Rename the picked marker or waypoint' }
        ],
        notes: [
            { title: 'Plant waypoints', text: 'Cut a waypoint stone, set it on open ground, and you can come back to it from anywhere for a fee.' },
            { title: 'Quests are on it', text: 'The gold diamond is where your quest leads.' },
            { title: 'Zoom all the way out', text: 'Far enough back, every land shows its name.' },
            { title: 'From indoors, too', text: 'V turns from the world to the place you are in, once you have read an Interior Map there.' }
        ]
    },

    shop: {
        label: 'Shop',
        title: 'Shop',
        intro: 'Coins are coins, even to the cursed.',
        rows: [
            { keys: ['W', 'A', 'S', 'D'], text: 'Move through the wares and your bag' },
            { keys: ['Space'], text: 'Open an item\u2019s choices: buy or sell, one or many' },
            { keys: ['Q', 'E'], text: 'Switch between the tabs of a bag' },
            { keys: ['Hover'], text: 'Point at an item to read about it' },
            { keys: ['Esc'], text: 'Leave the shop' }
        ],
        notes: [
            { title: 'Stock grows with the story', text: 'Each act, merchants carry more, and better.' },
            { title: 'Selling is not the only way', text: 'Gear you do not need can be salvaged for materials instead, from the Character screen.' },
            { title: 'Trust is earned', text: 'Not every shopkeeper opens for a stranger. Some want something done first.' }
        ]
    },

    workshop: {
        label: 'Crafting',
        icon: 'crafting',
        title: 'Crafting',
        intro: 'The shackles stay locked, but the hands are still your own.',
        rows: [
            { keys: ['W', 'S'], text: 'Move through the list' },
            { keys: ['Space'], text: 'Choose a recipe, then craft or upgrade' },
            { keys: ['Click'], text: 'Pick a recipe, an item of your own, or a tab' },
            { keys: ['Esc'], text: 'Step back, or close' }
        ],
        notes: [
            { title: 'Recipes are found', text: 'You can make only a few things at first. Chests and shops have more recipes: read one to learn it for good.' },
            { title: 'Choose the temper', text: 'Every weapon you make is offered three tempers. Pick one before it is made.' },
            { title: 'Each station has its trade', text: 'Anvil, forge, carpenter\u2019s bench, tailor\u2019s bench, stone cutter and enchanter\u2019s table.' },
            { title: 'Upgrade anywhere', text: 'Your own bag makes supplies and upgrades gear, wherever you are. Crafting gives a little experience.' }
        ]
    },

    saves: {
        label: 'System',
        icon: 'system',
        title: 'System',
        intro: 'Mark your place on the road, or leave it for now.',
        rows: [
            { keys: ['W', 'S'], text: 'Move through the saves' },
            { keys: ['Space'], text: 'Pick one' },
            { keys: ['Click'], text: 'Switch between Save and Load, or open the Settings' },
            { keys: ['Esc'], text: 'Close this screen' }
        ],
        notes: [
            { title: 'The game saves too', text: 'It keeps an autosave of its own as you play.' },
            { title: 'Your saves follow you', text: 'Logged in, they are kept with your account as well as in this browser.' },
            { title: 'Leaving for now', text: 'Quit to Title takes you back to the first screen.' }
        ]
    },

    settings: {
        label: 'Settings',
        title: 'Settings',
        intro: 'Quiet the world, or let it roar.',
        rows: [
            { keys: ['W', 'S'], text: 'Choose a setting' },
            { keys: ['A', 'D'], text: 'Lower or raise a volume, or drag its slider' },
            { keys: ['Q', 'E'], text: 'Switch between the pages' },
            { keys: ['Esc'], text: 'Back to the screen before' }
        ],
        notes: [
            { title: 'A slow computer', text: 'Light graphics, under Display, leaves out shadows and smoke.' },
            { title: 'Every key in one place', text: 'Controls has a page like this one for each screen.' },
            { title: 'See the cards again', text: 'Replay Tips, on the same page, shows each of them once more.' }
        ]
    }
};

export const TIP_SCENES = Object.keys(TIPS);
