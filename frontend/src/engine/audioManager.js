/**
 * engine/audioManager.js
 * Manages all game audio playback, routing, and volume control.
 * Asset loading and decoding are handled externally by AssetLoader.js.
 */
import { events } from '../../../shared/core/eventBus.js';

// ---------------------------------------------------------------------------------------------------------------------------
// VOLUME SETTINGS (the Settings screen) -- each channel has a slider from 0 to 1, kept in localStorage (per browser, not per account).
// The channel's real gain is slider * max. The defaults are chosen so the mix sounds like the game always did before there were sliders.
// ---------------------------------------------------------------------------------------------------------------------------
const SETTINGS_KEY = 'shackle-breaker:audio';
export const AUDIO_CHANNELS = {
    master:  { label: 'Master',   max: 1.0, default: 1.0 },
    music:   { label: 'Music',    max: 1.0, default: 0.5 },   // 0.5 gain
    sfx:     { label: 'Effects',  max: 1.6, default: 0.5 },   // 0.8 gain (battle cries, attacks, interface sounds)
    ambient: { label: 'Ambience', max: 0.8, default: 0.5 },   // 0.4 gain (weather and nature loops)
    voice:   { label: 'Voices',   max: 1.4, default: 0.6 }    // 0.84 gain (the recorded encounter lines: assets/audio/voice, tools/voice)
};
const VOICE_DIR = './assets/audio/voice/';
const NIGHT_BED_LEVEL = 0.8;      // the night's sound bed (setNightBed), on the ambience slider: a little under the weather
const VOICE_STOP_FADE = 0.12;      // a line cut short fades out over this long (seconds)
const VOICE_UNDUCK_DELAY = 0.5;    // and the music waits this long after the last word before it comes back up
const VOICE_DUCK = 0.55;   // the music while someone speaks (a share of its own level)
const AMBIENT_DUCK = 0.45; // and the weather and the beds (rain, the convoy's march): they fill the same range as a voice
// Dolos speaking (a hushing voice, tools/voice "hush"): every other sound is muffled, as if through a wall
const MUFFLE_OPEN = 20000; // the world's low-pass when nothing muffles it (Hz: open)
const MUFFLE_SHUT = 280;   // and while Dolos speaks: only the deep thud of things gets through
const MUFFLE_LEVEL = 0.45; // how loud the muffled world still is (a share of its own level)
const HUSH_FALL = 0.06;    // how fast the world muffles at his first word (seconds)
const HUSH_RISE = 1.6;     // and how slowly it clears after his last

// ---------------------------------------------------------------------------------------------------------------------------
// LOUDNESS MATCHING for sound effects. The sound files were recorded at very different levels (a Panzerkamfer cry is 18 dB louder than a
// Cave Spider's, and most effects peak above full scale), so every effect is measured once, when it is first played, and turned to
// the same loudness: SFX_TARGET_RMS (the average level of its audible part, as a fraction of full scale). The turn-up is limited so a
// quiet sound (a hover tick) stays quiet, and no sound is made to clip.
// ---------------------------------------------------------------------------------------------------------------------------
const SFX_TARGET_RMS = 0.18;        // about -15 dBFS: a little above the music (music sits near -13 dBFS before its own, lower, gain)
const SFX_MAX_BOOST = 1.5;
const SFX_MAX_BOOST_CRY = 3.0;      // a quiet battle cry may be turned up further: they are the sounds that must sit evenly in a fight
const SFX_MAX_CUT = 0.2;
const SFX_PEAK_CEILING = 0.95;

class AudioManager {
    constructor() {
        this.ctx = null;
        this.loader = null; // Will hold the reference to AssetLoader

        // Routing Nodes
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.ambientGain = null; // NEW: Channel for weather/nature loops

        // State tracking
        // Music voices: every music source that is still audible (the current one, plus any that are fading out). Each voice owns its own stop timer,
        // so an old fade-out can never switch off, or forget about, a newer voice of the same track.
        this.musicVoices = new Set();
        this.currentVoice = null;
        this.currentAmbientSource = null; // NEW: Tracks active weather audio
        this.currentAmbientId = null;      // NEW
        this.isInitialized = false;

        this.settings = this._loadSettings();
        this._sfxNormalization = new WeakMap();   // AudioBuffer -> its loudness-matching gain

        this._unlockAudioContext = this._unlockAudioContext.bind(this);
        this._setupEventListeners();
    }

    /**
     * Link the AudioManager to your central AssetLoader.
     * @param {AssetLoader} assetLoader
     */
    init(assetLoader) {
        this.loader = assetLoader;
    }

    /**
     * Browsers block audio until the user interacts with the page.
     * We listen for the first click or keypress to unlock the AudioContext.
     */
    _unlockAudioContext() {
        if (this.isInitialized) return;

        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();

        // Create routing graph: Source -> Category Gain -> Master Gain -> Destination
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain(); // NEW

        // Volumes: from the Settings screen's sliders (the defaults reproduce the original mix)
        this._applySettings(false);

        // Connect nodes
        this.voiceGain = this.ctx.createGain();
        this.musicDuck = this.ctx.createGain();   // the music dips under a voice (playVoice), on top of its own slider
        this.ambientDuck = this.ctx.createGain(); // and so do the weather and the beds
        this.thunderDuck = this.ctx.createGain(); // and thunder, on the effects' slider
        this.thunderDuck.connect(this.sfxGain);
        // every sound but the voice: muffled while a hushing voice speaks (Dolos: the world dulls around him, as if heard through a wall; playVoice)
        this.worldHush = this.ctx.createGain();
        this.worldMuffle = this.ctx.createBiquadFilter();
        this.worldMuffle.type = 'lowpass';
        this.worldMuffle.frequency.value = MUFFLE_OPEN;
        this.worldMuffle.Q.value = 0.7;
        this.worldHush.connect(this.worldMuffle);
        this.worldMuffle.connect(this.masterGain);
        this.musicGain.connect(this.musicDuck);
        this.musicDuck.connect(this.worldHush);
        this.voiceGain.connect(this.masterGain);
        this.sfxGain.connect(this.worldHush);
        this.ambientGain.connect(this.ambientDuck);
        this.ambientDuck.connect(this.worldHush);
        this.masterGain.connect(this.ctx.destination);

        this.isInitialized = true;
        console.log("%c[AudioManager] Web Audio API Initialized", "color: #ffaa00");
        this.voiceManifest();   // the recorded lines' index, ready before the first encounter

        // Cleanup unlock listeners once triggered
        window.removeEventListener('mousedown', this._unlockAudioContext);
        window.removeEventListener('keydown', this._unlockAudioContext);
    }

    _setupEventListeners() {
        // Wait for user interaction to start audio engine (no window outside a browser: the tests load the screens that use this)
        if (typeof window === 'undefined') return;
        window.addEventListener('mousedown', this._unlockAudioContext);
        window.addEventListener('keydown', this._unlockAudioContext);

        // Listen for global game events to trigger audio via EventBus
        events.on('PLAY_SFX', (data) => this.playSFX(data.id, data.volume, data.pitch));
        events.on('PLAY_THUNDER', (data) => this.playThunder(data.id, data));
        events.on('PLAY_MUSIC', (data) => this.playMusic(data.id, data.fadeTime));
        events.on('STOP_MUSIC', (data) => this.stopMusic(data.fadeTime));

        // NEW: Event listeners for environmental audio
        events.on('PLAY_AMBIENCE', (data) => this.playAmbience(data.id, data.fadeTime, data.volume, data.clear));
        events.on('STOP_AMBIENCE', (data) => this.stopAmbience(data.fadeTime));
    }

    // ========================================================
    // VOLUME SETTINGS
    // ========================================================
    _loadSettings() {
        const settings = {};
        for (const [channel, def] of Object.entries(AUDIO_CHANNELS)) settings[channel] = def.default;
        try {
            const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
            if (saved && typeof saved === 'object') {
                for (const channel of Object.keys(settings)) {
                    const v = Number(saved[channel]);
                    if (Number.isFinite(v)) settings[channel] = Math.max(0, Math.min(1, v));
                }
            }
        } catch (e) { /* no storage, or damaged: the defaults it is */ }
        return settings;
    }

    _saveSettings() {
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) { /* storage blocked: the change lasts until the page closes */ }
    }

    /** The channel's slider, 0 to 1. */
    getVolume(channel) {
        return this.settings[channel] ?? 0;
    }

    /** Moves a channel's slider (0 to 1). Takes effect at once, even for the music that is already playing, and is remembered. */
    setVolume(channel, value) {
        if (!AUDIO_CHANNELS[channel]) return;
        this.settings[channel] = Math.max(0, Math.min(1, Number(value) || 0));
        this._applySettings(true);
        this._saveSettings();
    }

    resetVolumes() {
        for (const [channel, def] of Object.entries(AUDIO_CHANNELS)) this.settings[channel] = def.default;
        this._applySettings(true);
        this._saveSettings();
    }

    _applySettings(smooth) {
        if (!this.ctx) return;
        const nodes = { master: this.masterGain, music: this.musicGain, sfx: this.sfxGain, ambient: this.ambientGain, voice: this.voiceGain };
        const now = this.ctx.currentTime;
        for (const [channel, node] of Object.entries(nodes)) {
            if (!node) continue;
            const target = this.settings[channel] * AUDIO_CHANNELS[channel].max;
            node.gain.cancelScheduledValues(now);
            if (smooth) {                       // a short ramp: no click when a slider is dragged
                node.gain.setValueAtTime(node.gain.value, now);
                node.gain.linearRampToValueAtTime(target, now + 0.05);
            } else {
                node.gain.value = target;
            }
        }
    }

    /** The gain that brings this effect to the common loudness (measured once per sound, then remembered). */
    _sfxNormalizationFor(buffer, id = '') {
        let gain = this._sfxNormalization.get(buffer);
        if (gain !== undefined) return gain;

        gain = 1;
        try {
            let sumSquares = 0, counted = 0, peak = 0;
            for (let c = 0; c < buffer.numberOfChannels; c++) {
                const data = buffer.getChannelData(c);
                for (let i = 0; i < data.length; i++) {
                    const a = Math.abs(data[i]);
                    if (a > peak) peak = a;
                    if (c === 0 && a > 0.02) { sumSquares += a * a; counted++; }   // the audible part only: silence would drag the average down
                }
            }
            if (counted > 0) {
                const rms = Math.sqrt(sumSquares / counted);
                gain = Math.max(SFX_MAX_CUT, Math.min(/Cry$/.test(id) ? SFX_MAX_BOOST_CRY : SFX_MAX_BOOST, SFX_TARGET_RMS / rms));
                if (peak > 0) gain = Math.min(gain, SFX_PEAK_CEILING / peak);
            }
        } catch (e) { gain = 1; }

        this._sfxNormalization.set(buffer, gain);
        return gain;
    }

    /**
     * Plays a sound effect with optional pitch shifting.
     */
    playSFX(key, volume = 1.0, pitch = 1.0) {
        if (!this.isInitialized || !this.loader) return;

        // Fetch the decoded AudioBuffer from the central AssetLoader
        const buffer = this.loader.get(key);
        if (!buffer) {
            console.warn(`[AudioManager] Missing SFX buffer: ${key}`);
            return;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        // Local gain node for this specific sound
        const localGain = this.ctx.createGain();
        localGain.gain.value = volume * this._sfxNormalizationFor(buffer, key);

        // Apply pitch shift if provided (e.g., 0.9 to 1.1 for variety)
        source.playbackRate.value = pitch;

        source.connect(localGain);
        localGain.connect(this.sfxGain);

        source.start(0);
    }

    /**
     * A thunderclap, with the land throwing it back (engine/thunder.js picks the recording and draws the strike's numbers):
     * the clip itself, darker the farther it struck (a low-pass from ~9 kHz overhead to ~1 kHz on the horizon) and panned to its side of the sky;
     * two to four echoes off the hills, each later, darker, quieter and from somewhere else; and a long reverb tail, wetter for a far strike.
     * The echo taps are drawn afresh for every strike.
     */
    playThunder(key, { volume = 1, pitch = 1, pan = 0, distance = 0.5 } = {}) {
        if (!this.isInitialized || !this.loader || !this.ctx) return;
        const buffer = this.loader.get(key);
        if (!buffer) { console.warn(`[AudioManager] Missing SFX buffer: ${key}`); return; }
        const ctx = this.ctx, nodes = [];
        const node = (n) => { nodes.push(n); return n; };
        const panTo = (value, dest) => {
            if (!ctx.createStereoPanner) return dest;
            const p = node(ctx.createStereoPanner()); p.pan.value = value; p.connect(dest); return p;
        };
        const level = volume * this._sfxNormalizationFor(buffer, key);

        const src = node(ctx.createBufferSource());
        src.buffer = buffer;
        src.playbackRate.value = pitch;
        const tone = node(ctx.createBiquadFilter());
        tone.type = 'lowpass';
        tone.frequency.value = 9000 * Math.pow(0.11, Math.max(0, Math.min(1, distance)));
        src.connect(tone);

        const dry = node(ctx.createGain());
        dry.gain.value = level;
        tone.connect(dry);
        dry.connect(panTo(pan, this.thunderDuck));

        // the echoes: the same roll coming back off the land
        const taps = 2 + Math.floor(Math.random() * 3);
        let at = 0.16 + Math.random() * 0.3;
        for (let i = 0; i < taps; i++) {
            const delay = node(ctx.createDelay(5));
            delay.delayTime.value = at;
            const dull = node(ctx.createBiquadFilter());
            dull.type = 'lowpass';
            dull.frequency.value = 300 + 2200 / (i + 1.5);
            const g = node(ctx.createGain());
            g.gain.value = level * (0.5 - i * 0.09) * (0.6 + Math.random() * 0.5);
            tone.connect(delay); delay.connect(dull); dull.connect(g);
            g.connect(panTo(Math.max(-1, Math.min(1, -pan * 0.6 + (Math.random() - 0.5) * 1.2)), this.thunderDuck));
            at += 0.3 + Math.random() * 0.7;
        }

        // the tail: the storm's air ringing on
        const verb = node(ctx.createConvolver());
        verb.buffer = this._thunderImpulse();
        const wet = node(ctx.createGain());
        wet.gain.value = level * (0.3 + distance * 0.4);
        tone.connect(verb); verb.connect(wet); wet.connect(this.thunderDuck);

        src.onended = () => setTimeout(() => nodes.forEach(n => { try { n.disconnect(); } catch (e) { /* already gone */ } }), 8000);
        src.start(0);
    }

    /** One of a few made-up halls for the thunder's tail: stereo noise dying away over ~4 s, its highs going first. Made once each. */
    _thunderImpulse() {
        this._thunderImpulses = this._thunderImpulses || [];
        const k = Math.floor(Math.random() * 3);
        if (this._thunderImpulses[k]) return this._thunderImpulses[k];
        const rate = this.ctx.sampleRate, len = Math.floor(rate * (3.4 + k * 0.6));
        const ir = this.ctx.createBuffer(2, len, rate);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            let low = 0;
            for (let i = 0; i < len; i++) {
                const t = i / rate;
                low += ((Math.random() * 2 - 1) - low) * Math.max(0.02, 0.35 * Math.exp(-t * 1.5));   // darker as it dies
                d[i] = low * Math.exp(-t * (1.1 + k * 0.15)) * (t < 0.03 ? t / 0.03 : 1);
            }
        }
        return (this._thunderImpulses[k] = ir);
    }

    // What is playing (or fading out as the latest track), kept under the old names for anything that reads them.
    get currentTrackId() { return this.currentVoice ? this.currentVoice.id : null; }
    get currentMusicSource() { return this.currentVoice; }

    /**
     * Crossfades into a new music track. Only ever one track is the current one: anything else that is still sounding is faded out and then stopped.
     * Asking for a track that is already playing does nothing; asking for one that is fading out brings that same voice back (no second copy).
     */
    playMusic(key, fadeTime = 1.0) {
        if (!this.isInitialized || !this.loader) return;

        // 1. The track already has a voice: leave it (playing), or bring it back (fading out). Never start a second copy of it.
        for (const voice of this.musicVoices) {
            if (voice.id !== key) continue;
            for (const other of this.musicVoices) {
                if (other !== voice && !other.stopping) this._fadeOutVoice(other, fadeTime);
            }
            if (voice.stopping) this._reviveVoice(voice, fadeTime);
            this.currentVoice = voice;
            return;
        }

        // 2. A different track: everything that is sounding fades out.
        for (const voice of this.musicVoices) {
            if (!voice.stopping) this._fadeOutVoice(voice, fadeTime);
        }
        this.currentVoice = null;

        const localGain = this.ctx.createGain();
        localGain.gain.value = 0; // Start at 0 for fade in
        localGain.connect(this.musicGain);

        const voice = { id: key, source: null, gain: localGain, stopping: false, stopTimeout: null };
        this.musicVoices.add(voice);
        this.currentVoice = voice;

        // The track is decoded now (AssetLoader.getMusic: a moment, unless it was played lately), and sounds as soon as it is, if it is still wanted by then
        this.loader.getMusic(key).then((buffer) => {
            if (!this.musicVoices.has(voice)) return;
            if (!buffer || voice.stopping) {
                if (!buffer) console.warn(`[AudioManager] Missing Music buffer: ${key}`);
                if (voice.stopTimeout) clearTimeout(voice.stopTimeout);
                this._finishVoice(voice);
                return;
            }
            voice.source = this.ctx.createBufferSource();
            voice.source.buffer = buffer;
            voice.source.loop = true;
            voice.source.connect(localGain);
            voice.source.start(0);
            this._fadeIn(voice, fadeTime);
        });
    }

    stopMusic(fadeTime = 1.0) {
        if (!this.currentVoice) return;
        this._fadeOutVoice(this.currentVoice, fadeTime);
        // The voice stays the current one until it has faded out, so playMusic can still bring the same track back.
    }

    _fadeOutVoice(voice, fadeTime) {
        if (voice.stopping) return;
        voice.stopping = true;

        const { gain } = voice;
        gain.gain.cancelScheduledValues(this.ctx.currentTime);
        gain.gain.setValueAtTime(gain.gain.value, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + fadeTime);

        // setTimeout (not source.stop(time)) so the stop can be cancelled if the track is asked for again while it fades out.
        voice.stopTimeout = setTimeout(() => this._finishVoice(voice), fadeTime * 1000 + 50);
    }

    _reviveVoice(voice, fadeTime) {
        if (voice.stopTimeout) {
            clearTimeout(voice.stopTimeout);
            voice.stopTimeout = null;
        }
        voice.stopping = false;
        this._fadeIn(voice, fadeTime);
    }

    _fadeIn({ gain }, fadeTime) {
        gain.gain.cancelScheduledValues(this.ctx.currentTime);
        gain.gain.setValueAtTime(gain.gain.value, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(1.0, this.ctx.currentTime + fadeTime);
    }

    _finishVoice(voice) {
        try { voice.source.stop(); } catch (e) {}
        try { voice.gain.disconnect(); } catch (e) {}
        voice.stopTimeout = null;
        this.musicVoices.delete(voice);
        if (this.currentVoice === voice) this.currentVoice = null;
    }

    // =========================================================
    // NEW: Ambient Audio Methods
    // =========================================================
    /* volume: 0..1 of the ambience bus (default 1; up to 2 for a storm that is to be heard over everything). `clear`: neither it nor the thunder dips under a
       voice while it plays (the prologue's storm). Asking again for the track that is already playing only eases it to the new volume. */
    /* One whisper of the voices (shared/story/voices.js, engine/voices.js): the whispers sound at `rate` (pitch and speed), from `pan` (-1 left .. 1
       right), at `volume`, on the ambience channel (its slider sets how loud the voices can get). It fades in and out, so it never clicks. */
    playWhisper(volume = 0.5, rate = 1, pan = 0, key = 'whispers') {
        if (!this.isInitialized || !this.loader || !this.ctx) return;
        const buffer = this.loader.get(key);
        if (!buffer) return;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = Math.max(0.5, Math.min(2, rate));
        const gain = this.ctx.createGain();
        const now = this.ctx.currentTime, length = buffer.duration / source.playbackRate.value;
        const vol = Math.max(0, Math.min(1, volume));
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.6, length / 3));
        gain.gain.setValueAtTime(vol, now + Math.max(0.6, length - 0.8));
        gain.gain.linearRampToValueAtTime(0, now + length);
        let out = gain;
        if (this.ctx.createStereoPanner) {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-1, Math.min(1, pan));
            gain.connect(panner);
            out = panner;
        }
        source.connect(gain);
        out.connect(this.ambientGain);
        source.start(now);
        source.stop(now + length + 0.05);
    }

    playAmbience(key, fadeTime = 2.0, volume = 1.0, clear = false) { // Longer default fade for weather
        if (!this.isInitialized || !this.loader) return;
        const vol = Number.isFinite(volume) ? Math.max(0, Math.min(2, volume)) : 1.0;
        this._ambientClear = !!clear && !!key && key !== 'none';
        if (this.currentAmbientId === key) {
            if (this.currentAmbientSource && this.currentAmbientVolume !== vol) {
                const g = this.currentAmbientSource.gain.gain;
                g.setValueAtTime(g.value, this.ctx.currentTime);
                g.linearRampToValueAtTime(vol, this.ctx.currentTime + Math.max(0.05, fadeTime));
                this.currentAmbientVolume = vol;
            }
            return;
        }

        if (this.currentAmbientSource) {
            this.stopAmbience(fadeTime, true);   // (`clear` is the new one's now)
        }

        // If 'none' or missing key is passed, we just stop the current track (handled above)
        if (!key || key === 'none') return;

        const buffer = this.loader.get(key);
        if (!buffer) {
            console.warn(`[AudioManager] Missing Ambient buffer: ${key}`);
            return;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true; // Ambient tracks should loop

        const localGain = this.ctx.createGain();
        localGain.gain.value = 0; // Start silent

        source.connect(localGain);
        localGain.connect(this.ambientGain);

        source.start(0);

        // Fade in
        localGain.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + fadeTime);

        this.currentAmbientSource = { source, gain: localGain };
        this.currentAmbientId = key;
        this.currentAmbientVolume = vol;
    }

    // ========================================================
    // VOICE (recorded encounter lines)
    // ========================================================
    /** The voice manifest (line key -> clip file), loaded once; {} until it arrives or when there is none. */
    voiceManifest() {
        if (!this._voiceManifestPromise) {
            this._voiceManifest = {};
            this._voiceManifestPromise = fetch(VOICE_DIR + 'manifest.json')
                .then(r => (r.ok ? r.json() : {}))
                .then(m => { this._voiceManifest = m || {}; return this._voiceManifest; })
                .catch(() => this._voiceManifest);
        }
        return this._voiceManifest;
    }

    async _voiceBuffer(file) {
        if (!this._voiceBuffers) this._voiceBuffers = new Map();
        if (!this._voiceBuffers.has(file)) {
            const loading = fetch(VOICE_DIR + file).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).catch(() => null);
            this._voiceBuffers.set(file, loading);
            loading.then(() => (this._voiceIn = this._voiceIn || new Set()).add(file));
        }
        return this._voiceBuffers.get(file);
    }

    /** A line's clip: { f: file, d: seconds } (an older manifest held only the file name), or null. */
    voiceClip(key) {
        const e = this.voiceManifest()[key];
        if (!e) return null;
        return typeof e === 'string' ? { f: e, d: 0 } : e;
    }

    /** Loads clips ahead of time (an encounter's lines when it starts), so the first words are not late. */
    preloadVoice(files) {
        if (!this.isInitialized) return;
        for (const f of files) this._voiceBuffer(f);
    }

    /** Can these items (playVoice) be heard from the first word on: every clip loaded, and the browser letting sound out? Asks for what is missing.
     *  The encounter's words wait for this (a while), so the voice is never behind them. */
    voiceReady(items) {
        if (!this.isInitialized) return false;
        const files = (items || []).filter(i => i.file).map(i => i.file);
        this.preloadVoice(files);
        return this.ctx.state === 'running' && files.every(f => this._voiceIn && this._voiceIn.has(f));
    }

    /** Seconds into the lines being spoken (their pauses counted), or null when nobody speaks: what the words on screen keep time with. */
    voiceElapsed() {
        const v = this._voiceAt;
        return v ? v.before + Math.max(0, Math.min(v.length, this.ctx.currentTime - v.from)) : null;
    }

    /** Plays one stage's lines in order: items are { file, hush } (a clip; hush: its manifest "h", [[start, end], ...] seconds in it when
     *  every other sound falls silent) or { pause: seconds }, starting after `delay` seconds (when the first word appears). Stops whatever
     *  voice was playing first. */
    async playVoice(items, delay = 0) {
        this.stopVoice();
        if (!this.isInitialized || !items || !items.length) return;
        const token = this._voiceToken = (this._voiceToken || 0) + 1;
        if (delay > 0) await new Promise(r => setTimeout(r, delay * 1000));
        if (token !== this._voiceToken) return;
        this._duck(true);
        let before = 0;   // seconds of it already said
        const saying = (length) => { this._voiceAt = { before, from: this.ctx.currentTime, length }; before += length; };
        try {
            for (const item of items) {
                if (token !== this._voiceToken) return;
                if (item.pause) { saying(item.pause); await new Promise(r => setTimeout(r, item.pause * 1000)); continue; }
                const buffer = await this._voiceBuffer(item.file);
                if (!buffer || token !== this._voiceToken) continue;
                await new Promise((resolve) => {
                    const src = this.ctx.createBufferSource();
                    src.buffer = buffer;
                    // its own gain, so a line cut short (the player moves on) fades out instead of stopping dead (stopVoice)
                    const gain = this.ctx.createGain();
                    src.connect(gain);
                    gain.connect(this.voiceGain);
                    src.onended = () => { try { gain.disconnect(); } catch (e) { /* gone */ } resolve(); };
                    this._voiceSource = { src, gain };
                    const t0 = this.ctx.currentTime;
                    src.start(t0);
                    saying(buffer.duration);
                    if (item.hush) this._hushDuring(t0, item.hush);
                });
            }
        } finally {
            // the music comes back up a moment after the last word, not on it
            if (token === this._voiceToken) { this._voiceSource = null; this._voiceAt = null; this._duck(false, VOICE_UNDUCK_DELAY); }
        }
    }

    /** Stops the voice (the stage changed, the encounter ended): a quick fade (VOICE_STOP_FADE), never a click. */
    stopVoice() {
        this._voiceToken = (this._voiceToken || 0) + 1;
        this._voiceAt = null;
        if (this._voiceSource) {
            const { src, gain } = this._voiceSource, now = this.ctx.currentTime;
            try {
                gain.gain.cancelScheduledValues(now);
                gain.gain.setValueAtTime(gain.gain.value, now);
                gain.gain.linearRampToValueAtTime(0, now + VOICE_STOP_FADE);
                src.stop(now + VOICE_STOP_FADE + 0.02);
            } catch (e) { /* already done */ }
            this._voiceSource = null;
        }
        this._duck(false);
        this._unhush();
    }

    /* The world muffled around a hushing voice (tools/voice: voices.json "hush", Dolos): for each [start, end] (seconds into the clip that started
       at t0: his first word to his last) every sound but the voice dulls at once, as if heard through a wall (a low-pass closing, the level
       dropping), stays so while he speaks, and clears after. */
    _hushDuring(t0, ranges) {
        if (!this.worldHush) return;
        const g = this.worldHush.gain, f = this.worldMuffle.frequency, now = this.ctx.currentTime;
        for (const p of [g, f]) { p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); }
        for (const [a, b] of ranges) {
            const start = t0 + Math.max(0, a), end = t0 + Math.max(a, b);
            g.setValueAtTime(1, start); g.linearRampToValueAtTime(MUFFLE_LEVEL, start + HUSH_FALL);
            f.setValueAtTime(MUFFLE_OPEN, start); f.exponentialRampToValueAtTime(MUFFLE_SHUT, start + HUSH_FALL);
            g.setValueAtTime(MUFFLE_LEVEL, end); g.linearRampToValueAtTime(1, end + HUSH_RISE);
            f.setValueAtTime(MUFFLE_SHUT, end); f.exponentialRampToValueAtTime(MUFFLE_OPEN, end + HUSH_RISE);
        }
    }

    /** The world clear again at once (the voice was stopped mid-hush). */
    _unhush() {
        if (!this.worldHush) return;
        const g = this.worldHush.gain, f = this.worldMuffle.frequency, now = this.ctx.currentTime;
        for (const p of [g, f]) { p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); }
        g.linearRampToValueAtTime(1, now + 0.4);
        f.exponentialRampToValueAtTime(MUFFLE_OPEN, now + 0.4);
    }

    _duck(on, delay = 0) {
        if (!this.musicDuck) return;
        const now = this.ctx.currentTime, weather = this._ambientClear ? 1 : AMBIENT_DUCK;
        for (const [{ gain }, low] of [[this.musicDuck, VOICE_DUCK], [this.ambientDuck, weather], [this.thunderDuck, weather]]) {
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(gain.value, now + delay);
            gain.linearRampToValueAtTime(on ? low : 1, now + delay + (on ? 0.25 : 1.2));
        }
    }

    /** A biome's night sound bed (the plains' crickets), its own loop under the weather's ambience: `key` starts it (fading in, or out of the one
     *  before), null or 'none' fades it out. Asking for the one already playing does nothing. */
    setNightBed(key, fadeTime = 3.0) {
        if (!this.isInitialized || !this.loader) return;
        const want = key && key !== 'none' ? key : null;
        if ((this.nightBed ? this.nightBed.id : null) === want) return;
        const now = this.ctx.currentTime;
        if (this.nightBed) {
            const { source, gain } = this.nightBed;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0, now + fadeTime);
            try { source.stop(now + fadeTime + 0.05); } catch (e) { /* already stopped */ }
            this.nightBed = null;
        }
        const buffer = want && this.loader.get(want);
        if (!buffer) return;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(this.ambientGain);
        source.start(0, Math.random() * buffer.duration);   // somewhere in the loop: not the same chirp every night
        gain.gain.linearRampToValueAtTime(NIGHT_BED_LEVEL, now + fadeTime);
        this.nightBed = { id: want, source, gain };
    }

    stopAmbience(fadeTime = 2.0, keepClear = false) {
        if (!this.currentAmbientSource) return;
        if (!keepClear) this._ambientClear = false;

        const { source, gain } = this.currentAmbientSource;

        // Fade out
        gain.gain.setValueAtTime(gain.gain.value, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + fadeTime);

        // We capture the source in a closure so it stops the correct node
        // even if a new ambient track starts playing before the fade finishes
        const sourceToStop = source;
        setTimeout(() => {
            try {
                sourceToStop.stop();
            } catch (e) {}
        }, fadeTime * 1000);

        this.currentAmbientSource = null;
        this.currentAmbientId = null;
    }
}

// Export as a singleton
export const audioManager = new AudioManager();