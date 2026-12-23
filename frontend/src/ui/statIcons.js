// frontend/src/ui/statIcons.js
/* The pictures beside stat numbers (drawn by ui/statDisplay.js): [sheet, [col, row]] of 64 px cells. */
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

/* a golden heart, a fist, a bow, an open book, a star in its orbit */
export const ATTRIBUTE_ICONS = {
    vigor: ['statusEffects', [10, 0]], strength: ['abilities', [0, 12]], dexterity: ['abilities', [9, 2]],
    intelligence: ['abilities', [9, 15]], attunement: ['statusEffects', [6, 1]]
};

export const HEADER_ICONS = { atk: ['abilities', [2, 0]], def: ['abilities', [3, 1]], res: ['abilities', [5, 4]] };

/** Draws one 64 px cell of an icon sheet at `size`; nothing when the sheet is not loaded. */
export function drawCellIcon(ui, loader, [key, [col, row]], x, y, size) {
    const img = loader && loader.get(key);
    if (!img) return;
    const ctx = ui.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = size < 64;   // (made smaller: smoothed, or every other pixel is simply dropped and the picture turns to noise)
    ctx.imageSmoothingQuality = 'high';
    ui.drawSprite(img, col * 64, row * 64, 64, 64, x, y, size, size);
    ctx.restore();
}
