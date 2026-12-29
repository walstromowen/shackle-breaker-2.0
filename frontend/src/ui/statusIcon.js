/* A status's icon (poison, burning, frozen...): one place that knows its sheet. The sheet has a cell of 32 px for each status (tools/art/statusIcons.py), and it
   is shown at just that size everywhere, on whole pixels: never scaled. Returns false when there is no picture (yet): the caller writes a letter instead. */
export const STATUS_ICON = 32;

export function drawStatusIcon(ctx, loader, effect, x, y) {
    const sheet = loader.get ? loader.get('statusEffects') : loader.getAsset('statusEffects'), at = effect && effect.icon;
    if (!sheet || !at || at.col === undefined) return false;
    ctx.drawImage(sheet, at.col * STATUS_ICON, at.row * STATUS_ICON, STATUS_ICON, STATUS_ICON, Math.round(x), Math.round(y), STATUS_ICON, STATUS_ICON);
    return true;
}
