// shared/core/devFlags.js: what the developer console (devCommands.js) has switched on. Kept for as long as the page is open, never saved.
import { gameState } from './gameState.js';

export const DEV_FLAGS = {
    showPullRadius: false,   // /radius: the overworld draws the party pull radius
    autowin: false,          // /autowin: a battle is won as it begins (BattleController.start)
    god: false,              // /god: the party loses no health in a battle (CombatantModel.modifyResource)
};

/** Whether one of the battle's cheats holds in this game: only in one made with Cheats on, whatever was switched on in another before it. */
export const cheating = (flag) => gameState.cheats === true && DEV_FLAGS[flag] === true;
