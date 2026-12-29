/**
 * frontend/src/ui/screenLayout.js
 *
 * The frame shared by the screens built from panels (the crafting screens, the shop, trading): a header across the top (the screen's name and
 * a line on what it is for, a flourish under them), framed panels under it, a line of keys at the bottom, and the standard Back button in the
 * bottom-left corner (UITheme.backButtonBox), so the panel above that corner stops short of it.
 *
 * SCREEN_FRAME is the box every screen's panels fill, edge to edge, in the game menu: the same on every tab, and as wide as the row of tabs
 * above it, so nothing shifts or seems to zoom from one tab to the next. (Under its foot: the Back button and the keys.)
 */
export const SCREEN_FRAME = { x: 48, right: 1872, w: 1824, top: 88, bottom: 936, h: 848 };
export const SCREEN_LAYOUT = { margin: SCREEN_FRAME.x, headerH: 120, gap: 24, hintH: 56 };
