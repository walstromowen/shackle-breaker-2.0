/*
 * engine/assetLoader.js: every picture and sound of the game.
 *
 * A few hundred files asked for at once made some of them fail (a browser gives up on requests that wait too long, and a small server refuses
 * a flood of them), so they go through a queue: PARALLEL at a time, the ones named first at the front, and one that fails or hangs is asked for again.
 * Music is only fetched, in the background, once everything else is in, and decoded when it is about to be played: a track decoded is some 80 MB, all of them
 * would take more memory than the rest of the game together.
 */
const PARALLEL = 16;
const TRIES = 4;                 // how often a file is asked for before the game goes on without it
const RETRY_MS = 600;            // before the second time; twice as long before each one after
const HANGS_MS = 45000;          // a request that has taken this long is given up (and made again)
const TRACKS_KEPT = 3;           // decoded music kept in memory: what plays, what it came from, and one more
const isAudio = (url) => /\.(mp3|wav|ogg)$/.test(url);
export const isMusic = (url) => isAudio(url) && url.includes('/audio/music/');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class AssetLoader {
    constructor() {
        this.assets = {};
        this.totalToLoad = 0;
        this.loadedCount = 0;
        this.failed = [];   // urls that could not be loaded (see loadImage / loadAudio)
        this.music = {};    // key -> { url, bytes (a promise of its file, once asked for), buffer (a promise of it decoded) }
        this._used = [];    // the decoded tracks, the one asked for last at the end

        // Create an AudioContext specifically for decoding audio data during the load phase
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioContext();
    }

    /** Loads the whole manifest ({ key: url }): the keys of `first` alone, before anything else (their promise is `this.firstReady`), then the rest (those of `soon` at
     *  the front; music among them is fetched and decoded at once), then the music in the background. Resolves when all but the music is in. */
    async loadAll(manifest, first = [], soon = []) {
        const keys = Object.keys(manifest), rest = [];
        for (const key of keys) {
            if (isMusic(manifest[key])) this.music[key] = { url: manifest[key], bytes: null, buffer: null };
            else if (!first.includes(key)) rest.push(key);
        }
        const place = (key) => (soon.includes(key) ? soon.indexOf(key) : soon.length);
        rest.sort((a, b) => place(a) - place(b));   // (stable: the others keep the manifest's order)
        const ahead = first.filter((key) => manifest[key]);
        this.totalToLoad = ahead.length + rest.length;
        this.loadedCount = 0;
        const load = (key) => (isAudio(manifest[key]) ? this.loadAudio(key, manifest[key]) : this.loadImage(key, manifest[key]));
        this.firstReady = Promise.all(ahead.map(load));
        await this.firstReady;
        for (const key of soon) if (this.music[key]) this.getMusic(key);
        await this._queue(rest, load, PARALLEL);
        // (a few at a time, so that a save or a voice line is never kept waiting behind them)
        this.musicReady = this._queue(Object.keys(this.music), (key) => this._musicBytes(key).catch(() => null), 2);
    }

    /* `work` done for every key, `lanes` at a time, in order */
    async _queue(keys, work, lanes) {
        let next = 0;
        const lane = async () => { while (next < keys.length) await work(keys[next++]); };
        await Promise.all(Array.from({ length: lanes }, lane));
    }

    /* `once()` until it works, TRIES times at most */
    async _tries(once) {
        for (let n = 1; ; n++) {
            try { return await once(); } catch (error) {
                if (n >= TRIES) throw error;
                await wait(RETRY_MS * 2 ** (n - 1) * (0.75 + Math.random() * 0.5));
            }
        }
    }

    async loadImage(key, url) {
        try {
            this.assets[key] = await this._tries(() => new Promise((resolve, reject) => {
                const img = new Image(), late = setTimeout(() => { img.src = ''; reject(new Error('timed out')); }, HANGS_MS);
                img.onload = () => {
                    clearTimeout(late);
                    // unpacked now, not the first time it is drawn in the middle of a walk
                    if (img.decode) img.decode().then(() => resolve(img), () => resolve(img)); else resolve(img);
                };
                img.onerror = () => { clearTimeout(late); reject(new Error('could not be loaded')); };
                img.src = url;
            }));
        } catch (error) {
            // One missing file must not freeze the boot screen at 99% for everyone (the loader only finishes when EVERY asset has been counted).
            // The game gets a visible "missing texture" tile instead, and the url is listed in the console and in this.failed.
            console.warn(`[AssetLoader] Failed to load image at: ${url} (using a placeholder)`);
            this.failed.push(url);
            this.assets[key] = this._placeholderImage();
        }
        this.loadedCount++;
        return this.assets[key];
    }

    _bytes(url) {
        return this._tries(async () => {
            const stop = new AbortController(), late = setTimeout(() => stop.abort(), HANGS_MS * 2);
            try {
                const response = await fetch(url, { signal: stop.signal });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return await response.arrayBuffer();
            } finally { clearTimeout(late); }
        });
    }

    async loadAudio(key, url) {
        try {
            // Decode the raw binary into a playable AudioBuffer
            this.assets[key] = await this.audioCtx.decodeAudioData(await this._bytes(url));
        } catch (error) {
            console.warn(`[AssetLoader] Failed to load audio at: ${url} (playing silence instead)`, error);
            this.failed.push(url);
            this.assets[key] = this.audioCtx.createBuffer(1, 1, 22050);   // a silent one-sample buffer
        }
        this.loadedCount++;
        return this.assets[key];
    }

    // ---- music ----
    _musicBytes(key) {
        const m = this.music[key];
        if (!m.bytes) { m.bytes = this._bytes(m.url); m.bytes.catch(() => { m.bytes = null; }); }   // (asked for again the next time it is wanted)
        return m.bytes;
    }

    /** A track ready to play: a promise of its AudioBuffer, or of null when it cannot be had. */
    getMusic(key) {
        const m = this.music[key];
        if (!m) return Promise.resolve(this.assets[key] || null);
        this._used = [...this._used.filter((k) => k !== key), key];
        for (const k of this._used.splice(0, Math.max(0, this._used.length - TRACKS_KEPT))) this.music[k].buffer = null;   // (one that is still sounding keeps its own)
        if (!m.buffer) {
            m.buffer = this._musicBytes(key).then((bytes) => this.audioCtx.decodeAudioData(bytes.slice(0))).catch((error) => {   // (decoding empties what it is given)
                console.warn(`[AssetLoader] Failed to load music at: ${m.url}`, error);
                m.buffer = null;
                return null;
            });
        }
        return m.buffer;
    }

    /** A magenta / black checker, drawn in place of an image that did not load. */
    _placeholderImage() {
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        const g = c.getContext('2d');
        g.fillStyle = '#000000'; g.fillRect(0, 0, 32, 32);
        g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16);
        return c;
    }

    get(key) {
        return this.assets[key];
    }

    getProgress() {
        if (this.totalToLoad === 0) return 0;
        return this.loadedCount / this.totalToLoad;
    }

    isDone() {
        return this.totalToLoad > 0 && this.loadedCount === this.totalToLoad;
    }
}
