import { drawLoadingScreen, pickSplash } from '../../ui/loadingScreen.js';
import { drawStudioSplash } from './studioSplash.js';

// The boot screen: the studio's screen (studioSplash.js), then, while the game's pictures and sounds download: the same loading screen as building the world (ui/loadingScreen.js), with a
// piece of the world's lore chosen once per launch.
export class BootRenderer {
    constructor(canvas, loader = null, splash = pickSplash()) {
        this.canvas = canvas;
        this.loader = loader;
        this.splash = splash;   // (chosen as the page opens, so that its picture is among the first things downloaded: main.js)
        this.startedAt = null;
    }

    render(ctx, state) {
        if (state.phase === 'studio') {
            drawStudioSplash(ctx, { W: this.canvas.width, H: this.canvas.height, t: state.studioTime, picture: state.picture });
            return;
        }
        const now = performance.now();
        if (this.startedAt === null) this.startedAt = now;
        drawLoadingScreen(ctx, {
            W: this.canvas.width, H: this.canvas.height,
            alpha: 1,
            progress: Math.max(0, Math.min(1, state.progress || 0)),
            label: 'Waking the world',
            splash: this.splash,
            loader: this.loader,
            shown: (now - this.startedAt) / 1000,
        });
    }
}
