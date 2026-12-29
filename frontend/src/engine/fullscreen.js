/* engine/fullscreen.js: the game takes the whole screen once the player is through the login, and keeps it.
 *
 * Browsers only allow fullscreen from a click or a key press ("user activation", which lasts a few seconds), so:
 *   - if the player has just clicked (the CONTINUE / LOG IN / PLAY OFFLINE button) it goes fullscreen straight away;
 *   - if that click is too old (a sleeping server can take a minute to answer a login), it goes on the very next click or key press.
 *
 * KEPT (Settings > Display > Full screen; on unless the player turns it off, remembered in this browser):
 *   - where the browser lets a page have the Escape key (Chrome, Edge, Opera: the Keyboard Lock API) one press of it is the game's "back" and no
 *     longer drops out of fullscreen. The browser's own way out stays, as it must: holding Escape down for two seconds, or F11.
 *   - left in any way, on purpose or not, fullscreen comes back on the next click or key press. In browsers with no such lock (Firefox, Safari)
 *     that is all a page can do: there Escape still leaves it.
 * FREE: it goes fullscreen after the login, Escape leaves it, and it stays left. */
const KEY = 'shackle-breaker:keep-fullscreen';
const GESTURES = ['pointerdown', 'keydown'];
const read = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };

const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const request = () => { const r = document.documentElement; return r.requestFullscreen || r.webkitRequestFullscreen; };   // (none: Safari on an iPhone)

let waiting = false, watched = false;

/** Asks for fullscreen. Resolves true when the browser went fullscreen, false when it refused or there is no API. */
async function enterFullscreen() {
    if (isFullscreen()) return true;
    if (!request()) return false;
    try {
        await request().call(document.documentElement, { navigationUI: 'hide' });
        return true;
    } catch (e) {
        return false;   // refused (no recent click or key press, or it was the Escape key, which does not count as one): the next one is waited for
    }
}
const onGesture = async () => { if (await enterFullscreen()) stopWaiting(); };
function stopWaiting() {
    waiting = false;
    for (const name of GESTURES) window.removeEventListener(name, onGesture, true);
}
function waitForGesture() {
    if (waiting || !request()) return;
    waiting = true;
    for (const name of GESTURES) window.addEventListener(name, onGesture, true);
}
function holdEscape(on) {
    const kb = navigator.keyboard;
    if (!kb || !kb.lock) return;
    if (on) kb.lock(['Escape']).catch(() => {}); else kb.unlock();
}
function onChange() {
    if (isFullscreen()) { stopWaiting(); holdEscape(fullscreen.kept); }
    else if (fullscreen.kept) waitForGesture();
}

export const fullscreen = {
    kept: read(),
    /** does one press of Escape stay with the game here? */
    get holdsEscape() { return !!(navigator.keyboard && navigator.keyboard.lock); },
    /** Settings: from a click or a key press, so turning it on can go fullscreen there and then. */
    setKept(on) {
        this.kept = !!on;
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode: lasts until the tab closes */ }
        if (!on) { stopWaiting(); holdEscape(false); }
        else if (isFullscreen()) holdEscape(true);
        else enterFullscreen().then((ok) => { if (!ok) waitForGesture(); });
    },
};

export function goFullscreenWhenAllowed() {
    if (!watched) {
        watched = true;
        for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, onChange);
    }
    if (isFullscreen()) return onChange();
    const activeNow = navigator.userActivation ? navigator.userActivation.isActive : true;
    if (activeNow) enterFullscreen().then((ok) => { if (!ok) waitForGesture(); });
    else waitForGesture();
}
