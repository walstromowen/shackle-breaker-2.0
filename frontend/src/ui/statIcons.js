// frontend/src/ui/statIcons.js
/* The pictures beside stat numbers (the character screen and the bestiary): [sheet, [col, row]] of 64 px cells. */
export const TYPE_ICONS = {
    blunt: ['abilities', [0, 1]], slash: ['abilities', [0, 0]], pierce: ['abilities', [0, 2]], fire: ['statusEffects', [3, 0]],
    ice: ['statusEffects', [2, 0]], lightning: ['statusEffects', [6, 0]], water: ['statusEffects', [5, 0]], earth: ['abilities', [2, 6]],
    wind: ['abilities', [0, 14]], light: ['abilities', [3, 10]], dark: ['abilities', [1, 11]], arcane: ['abilities', [7, 9]]
};
export const STAT_ICONS = {
    hp: ['abilities', [5, 8], 'HP'], stamina: ['abilities', [6, 8], 'STM'], insight: ['abilities', [7, 8], 'INS'],
    speed: ['statusEffects', [3, 1], 'SPD'], accuracy: ['abilities', [5, 9], 'ACC'], evasion: ['abilities', [1, 13], 'EVA'],
    critical: ['abilities', [1, 5], 'CRT']
};

export const HEADER_ICONS = { atk: ['abilities', [2, 0]], def: ['abilities', [3, 1]], res: ['abilities', [5, 4]] };

/** Draws one 64 px cell of an icon sheet at `size`; nothing when the sheet is not loaded. */
export function drawCellIcon(ui, loader, [key, [col, row]], x, y, size) {
    const img = loader && loader.get(key);
    if (!img) return;
    ui.ctx.imageSmoothingEnabled = false;
    ui.drawSprite(img, col * 64, row * 64, 64, 64, x, y, size, size);
}
