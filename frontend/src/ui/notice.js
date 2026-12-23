// ui/notice.js: the short popup message every screen shows ("You light the torch.", "Not enough to upgrade: 2 more Iron Ingot."). One look and
// one behaviour everywhere: a dark plate with an icon and a coloured line for its kind, that fades in, stays a few seconds and fades out.
//   'success'  it worked            'error'    it did not, and why
//   'info'     something to know    'warning'  something bad is coming
// A controller keeps one (makeNotice), puts noticeView(it) in its state, and its renderer draws that with drawNotice.
import { UITheme } from './UITheme.js';

const FADE_IN = 140, FADE_OUT = 400;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function makeNotice(text, kind = 'info', ms = 3000) {
    const at = now();
    return { text, kind, at, until: at + ms };
}

/* What a renderer needs of a notice, or null when there is none or its time is over. */
export function noticeView(notice, t = now()) {
    if (!notice || !notice.text || t >= notice.until) return null;
    const alpha = Math.min(1, (t - notice.at) / FADE_IN, (notice.until - t) / FADE_OUT);
    return { text: notice.text, kind: notice.kind, alpha: Math.max(0, alpha) };
}

/* Draws it centred on cx. On the map its bottom edge is at `bottom`, over the hotbar (a long one wraps and grows upward). The menu screens leave
   `bottom` out: there it is at the same place on all of them, at the top under the tabs, where it hides no button. Returns the plate. */
export function drawNotice(ui, view, cx, bottom = null) {
    if (!view) return null;
    ui.ctx.save();
    ui.ctx.globalAlpha *= view.alpha ?? 1;
    const box = ui.drawMessageBox(view.text, cx, bottom ?? UITheme.messageBox.menuTop,
        { kind: view.kind, bottom: bottom !== null, top: bottom === null, maxWidth: UITheme.messageBox.maxWidth });
    ui.ctx.restore();
    return box;
}
