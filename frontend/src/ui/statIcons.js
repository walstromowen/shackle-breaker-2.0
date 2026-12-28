// frontend/src/ui/statIcons.js
/* The pictures beside attributes, stats and damage types (drawn by ui/statDisplay.js), and the menu's badges (ui/menuTabs.js, ui/rewardsBar.js, the overworld's
   menu button). They are on the ui_icons sheet, one to the middle of each 64 px cell, drawn by the artist at the size they are shown at and never resized: a size
   asked for picks the row made for it. The sheet is put together by tools/art/interfaceIcons.py, which has the same rows. */
const ATTRIBUTES = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
export const DAMAGE_ICONS = ['blunt', 'slash', 'pierce', 'fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark', 'arcane'];
const ROWS = [
    { size: 64, names: ['menu'] },
    { size: 40, names: ['party', 'character', 'journal', 'crafting', 'system', 'map', 'levelup'] },
    { size: 28, names: ['levelup', 'journal'] },
    { size: 24, names: [...ATTRIBUTES, 'hp', 'stamina', 'insight', 'speed', 'accuracy', 'evasion', 'critical', 'atk', 'def', 'res'] },
    { size: 24, names: DAMAGE_ICONS },
    { size: 32, names: ATTRIBUTES },
    { size: 40, names: ATTRIBUTES }
];

/** Where an icon is on the sheet, { col, row, size }: the one drawn for the size nearest `size`; null when there is no such icon. */
export function iconCell(name, size) {
    let best = null;
    ROWS.forEach((r, row) => {
        const col = r.names.indexOf(name);
        if (col >= 0 && (!best || Math.abs(r.size - size) < Math.abs(best.size - size))) best = { col, row, size: r.size };
    });
    return best;
}

/** Draws an interface icon in the middle of the `size` px square at (x, y), pixel for pixel; nothing when the sheet is not loaded. */
export function drawInterfaceIcon(ctx, loader, name, x, y, size) {
    const img = loader && loader.get && loader.get('ui_icons'), cell = iconCell(name, size);
    if (img && cell) ctx.drawImage(img, cell.col * 64, cell.row * 64, 64, 64, Math.round(x + size / 2) - 32, Math.round(y + size / 2) - 32, 64, 64);
}

/** Draws one 64 px cell of an item, ability or status sheet at `size`; nothing when the sheet is not loaded. */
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
