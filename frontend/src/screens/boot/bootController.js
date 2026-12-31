import { BaseController } from '../../engine/baseController.js';
import { events } from '../../../../shared/core/eventBus.js';
import { STUDIO, STUDIO_TIMES, CELL } from './studioSplash.js';

// The boot: first the studio's screen (studioSplash.js), while everything downloads behind it; then, only if that is not done yet, the loading
// screen (ui/loadingScreen.js), which stays up at least this long (seconds) so its piece of lore can be read.
const BOOT_MIN_SHOWN = 1.4;
const PICTURE_WAIT = 2;      // how long the studio's picture is waited for (it is the first to download) before the game goes on without it
const MAX_STEP = 0.1;        // a hitch while the pictures unpack does not swallow a piece of the studio's screen

export class BootController extends BaseController {
    constructor(input, assetLoader) {
        super(input);
        this.loader = assetLoader;
        this.hasTransitioned = false;
        this.phase = 'studio';     // 'studio' | 'loading'
        this.studioTime = 0;
        this.waited = 0;
        this.shown = 0;
        this.music = false;        // the title's music has been started
        this.cancelSfxOnRightClick = false;
    }

    /* The studio's picture, or null when it is not in (or could not be loaded) */
    _picture() {
        const img = this.loader.assets && this.loader.assets[STUDIO.picture];
        return img && img.width === CELL * 2 ? img : null;
    }

    update(dt) {
        if (this.hasTransitioned) return;
        if (this.phase === 'studio') this._updateStudio(Math.min(dt, MAX_STEP));
        else {
            this.shown += dt;
            if (this.loader.isDone() && this.shown >= BOOT_MIN_SHOWN) this._toTitle(250);   // (a moment, so that the full bar is seen)
        }
    }

    _updateStudio(dt) {
        if (this.studioTime === 0 && !this._picture()) {
            this.waited += dt;
            if (this.waited >= PICTURE_WAIT) this.phase = 'loading';
            return;
        }
        const before = this.studioTime;
        this.studioTime += dt;
        if (before < STUDIO_TIMES.GONG && this.studioTime >= STUDIO_TIMES.GONG) events.emit('PLAY_SFX', { id: STUDIO.gong, volume: 0.9 });
        // the title's music comes up with the studio's name, and goes on into the title (which asks for the same track)
        if (!this.music && this.studioTime >= STUDIO_TIMES.WORDS) { this.music = true; events.emit('PLAY_MUSIC', { id: STUDIO.music, fadeTime: 0.8 }); }
        if (this.studioTime < STUDIO_TIMES.END) return;
        if (this.loader.isDone()) this._toTitle(0);
        else this.phase = 'loading';
    }

    _toTitle(delay) {
        this.hasTransitioned = true;
        setTimeout(() => events.emit('CHANGE_SCENE', { scene: 'title' }), delay);
    }

    /* Any key or click: the studio's screen goes dark at once */
    _skip() {
        if (this.phase === 'studio' && this.studioTime > 0) this.studioTime = Math.max(this.studioTime, STUDIO_TIMES.OUT);
    }
    handleKeyDown(keyCode, e) { if (!e || !e.repeat) this._skip(); }
    handleMouseDown() { this._skip(); }
    handleRightClick() { this._skip(); }

    getState() {
        return {
            phase: this.phase,
            studioTime: this.studioTime,
            picture: this._picture(),
            progress: this.loader.getProgress ? this.loader.getProgress() : 0   // 0..1
        };
    }
}
