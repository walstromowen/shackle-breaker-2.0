import { gameState } from '../core/gameState.js'; 
import { CONFIG } from '../core/constants.js';
import { biomeFactory } from './biomeFactory.js';
import { WeatherFactory } from './weatherFactory.js';
import { events } from '../core/eventBus.js'; // NEW: Import event bus
import { WeatherDefinitions } from './weatherDefinitions.js'; // NEW: Needed to look up the audio effect string
import { ActSystem } from '../story/actSystem.js';
import { Dolos } from '../story/dolos.js';

/* How likely each weather is when a new one is rolled in a biome. Only the weather a biome lists in its `allowedWeather` (biomeDefinitions.js) can ever be
   rolled there, whatever this table says, so the two can no longer disagree. A biome that is not listed here gets CLEAR 60 and 20 for every weather it allows;
   a biome that allows nothing (a house, a cave) is always CLEAR. */
const WEATHER_WEIGHTS = {
    PLAINS:          { CLEAR: 60, RAIN: 17, THUNDERSTORM: 8, FOG: 15 },   // a third of the wet weather is a storm
    DESERT:          { CLEAR: 80, SANDSTORM: 20 },
    SNOWY_MOUNTAINS: { CLEAR: 55, FOG: 20, BLIZZARD: 25 },
    CRATERS:         { CLEAR: 60, FOG: 40 },
    CRATER_POOL:     { CLEAR: 60, FOG: 40 },
    NAMUH_WASTES:    { CLEAR: 65, FOG: 35 },
    NAMUH_RAVINE:    { CLEAR: 65, FOG: 35 },
};

/* A biome with `permanentWeather` (the Blighted March's thunderstorm, the Glass Glacier's dry one, the Marionette Forest's rain) has that weather always: the least time (hours) it is
   ever left with, more than its fade-out, so it never thins either. */
const PERMANENT_HOLD = 2;

export class TimeSystem {
    /* Multiplayer (engine/multiplayerSession.js): a guest follows the host's weather instead of rolling their own. sharedWeather is the host's
       outdoor weather as last heard: { id, timeRemaining }. */
    static followsWeather = false;
    static sharedWeather = null;

    constructor() {
        // --- CONFIGURATION (Static, doesn't need saving) ---
        this.GAME_MINUTES_PER_REAL_SEC = 2; 
        this.MAX_TIME = 24 * 60; 

        // 2. SYNC ON LOAD
        // If the state is 0 (New Game), set the default starting time (CONFIG.START_TIME_MINUTES, 10:00 AM).
        // If we loaded a save file, this line skips, preserving the saved time.
        if (gameState.world.time === 0) {
            gameState.world.time = CONFIG.START_TIME_MINUTES; 
        }

        // --- COLOR PALETTE ---
        this.palette = {
            NIGHT:   { r: 15,  g: 15,  b: 20,  a: 1.0 }, 
            DAWN:    { r: 80,  g: 70,  b: 90,  a: 0.50 }, 
            DAY:     { r: 255, g: 255, b: 255, a: 0.00 }, 
            GOLDEN:  { r: 255, g: 190, b: 60,  a: 0.05 },
            DUSK:    { r: 200, g: 80,  b: 40,  a: 0.05 }  
        };

        this.keyframes = this.buildKeyframes(this.palette);
        this._keyframeAct = 1;
    }

    /** The clock's colours over the day for a palette (NIGHT, DAWN, DAY, GOLDEN, DUSK). The evening is long and has a twilight between the dusk
     *  and the night (half one, half the other), so the sunset comes on gradually and the dark does not drop all at once; the morning likewise. */
    buildKeyframes(palette) {
        const mix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a + (b.a - a.a) * t });
        return [
            { time: 0,     color: palette.NIGHT },
            { time: 4.5,   color: palette.NIGHT },
            { time: 5.5,   color: mix(palette.NIGHT, palette.DAWN, 0.5) },
            { time: 6.5,   color: palette.DAWN  },
            { time: 9,     color: palette.DAY   },
            { time: 15.5,  color: palette.DAY   },
            { time: 17,    color: palette.GOLDEN },
            { time: 18.5,  color: palette.DUSK   },
            { time: 19.75, color: mix(palette.DUSK, palette.NIGHT, 0.5) },
            { time: 21,    color: palette.NIGHT  },
            { time: 24,    color: palette.NIGHT }
        ];
    }

    /** The keyframes of the current act: an act with a blood moon swaps the black night for its red sky (story/actDefinitions.js `lighting`). Rebuilt only when the act changes. */
    getKeyframes() {
        const act = ActSystem.getAct();
        if (act !== this._keyframeAct) {
            const L = ActSystem.getLighting();
            this._keyframeAct = act;
            this.keyframes = this.buildKeyframes({
                NIGHT:  L.night  || this.palette.NIGHT,
                DAWN:   L.dawn   || this.palette.DAWN,
                DAY:    this.palette.DAY,
                GOLDEN: L.golden || this.palette.GOLDEN,
                DUSK:   L.dusk   || this.palette.DUSK
            });
        }
        return this.keyframes;
    }

    update(dt) {
        // Calculate the game minutes that passed this frame
        const addedMinutes = dt * this.GAME_MINUTES_PER_REAL_SEC;
        gameState.world.time += addedMinutes;
        Dolos.tick(gameState, ActSystem.isBloodMoon(gameState.world.time / 60));   // the hours feed his attention (story/dolos.js)

        // --- WEATHER LIFECYCLE MANAGEMENT ---
        
        // 1. Initialize weather if none exists at all
        if (!gameState.world.currentWeather) {
            this.generateNewWeather(); 
        } 
        
        // 2. Process active weather (ALL weather, including CLEAR, needs to tick down!)
        if (gameState.world.currentWeather) {
            // Decrement the weather timer (converting minutes to hours)
            gameState.world.currentWeather.timeRemaining -= (addedMinutes / 60);
            
            // Update the fade intensity! (0.5 = 30 in-game minutes of fading)
            if (typeof gameState.world.currentWeather.updateIntensity === 'function') {
                gameState.world.currentWeather.updateIntensity(0.5);
            }
        }
        
        // 3. Weather the player's biome does not allow (rain in a desert, anything in a house) is cleared at once, not only when a step ends
        TimeSystem.syncBiomeWeather();

        // 4. Roll for new weather when the timer runs out
        if (gameState.world.currentWeather && gameState.world.currentWeather.timeRemaining <= 0) {
            this.generateNewWeather();
        }
        // -----------------------------------------
        
        // If we pass 24 hours (1440 minutes)
        if (gameState.world.time >= this.MAX_TIME) {
            gameState.world.time -= this.MAX_TIME;
            gameState.world.day++; 
        }
    }

    /** The light of the hour: { r, g, b, a } (the colour of the dark and how strongly it shows). The keyframes joined by straight lines would
     *  change pace at every keyframe (the dusk "kicking in"), so the curve is averaged over SMOOTH_HOURS either side of the hour: every change
     *  starts and ends gently. Each colour is weighted by how strongly it shows, so a tint that is only just appearing is already its own colour,
     *  faint, not a washed-out mix that changes hue as it deepens. */
    getCurrentColorData() {
        const hour = gameState.world.time / 60;
        const keyframes = this.getKeyframes();
        const SMOOTH_HOURS = 0.75, N = 7;
        let r = 0, g = 0, b = 0, a = 0;
        for (let i = 0; i < N; i++) {
            const c = this._colorAt(keyframes, hour + SMOOTH_HOURS * ((2 * i) / (N - 1) - 1));
            r += c.r * c.a; g += c.g * c.a; b += c.b * c.a; a += c.a;
        }
        if (a <= 1e-9) { const c = this._colorAt(keyframes, hour); return { r: Math.floor(c.r), g: Math.floor(c.g), b: Math.floor(c.b), a: 0 }; }
        return { r: Math.floor(r / a + 1e-9), g: Math.floor(g / a + 1e-9), b: Math.floor(b / a + 1e-9), a: a / N };
    }

    /** The keyframes joined by straight lines (premultiplied by alpha) at an hour (any hour: it wraps round the day). */
    _colorAt(keyframes, hour) {
        hour = ((hour % 24) + 24) % 24;
        let i = 0;
        while (i < keyframes.length - 2 && hour >= keyframes[i + 1].time) i++;
        const s = keyframes[i].color, e = keyframes[i + 1].color;
        const t = Math.max(0, Math.min(1, (hour - keyframes[i].time) / (keyframes[i + 1].time - keyframes[i].time)));
        const ws = s.a * (1 - t), we = e.a * t, wt = ws + we;
        const ch = (k) => (wt > 1e-9 ? (s[k] * ws + e[k] * we) / wt : this.lerp(s[k], e[k], t));
        return { r: ch('r'), g: ch('g'), b: ch('b'), a: this.lerp(s.a, e.a, t) };
    }

    getFormattedTime() {
        const h = Math.floor(gameState.world.time / 60);
        const m = Math.floor(gameState.world.time % 60);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 || 12;
        const mStr = m < 10 ? `0${m}` : m;
        return `${h12}:${mStr} ${ampm}`;
    }

    lerp(start, end, t) {
        return start + (end - start) * t;
    }

    /**
     * Move the clock forward by a number of in-game minutes in one jump (a bedroll's sleep): rolls over midnight into the next day and uses up the same
     * amount of the current weather's time, as the encounters' ADVANCE_TIME does. The lighting, the music and the timed buffs all read the clock, so they follow.
     * Returns the minutes actually added.
     */
    static advance(minutes) {
        const add = Math.max(0, Number(minutes) || 0);
        if (!gameState.world || !add) return 0;
        gameState.world.time = (gameState.world.time || 0) + add;
        while (gameState.world.time >= 24 * 60) {
            gameState.world.time -= 24 * 60;
            gameState.world.day = (gameState.world.day || 1) + 1;
        }
        if (gameState.world.currentWeather) gameState.world.currentWeather.timeRemaining -= add / 60;
        return add;
    }

    /**
     * The weather ids (upper case, always including CLEAR) that the biome allows. Read from the biome's `allowedWeather`, the same list the
     * overworld uses to clear weather, so rolling and clearing agree. An unknown biome id counts as "CLEAR only".
     */
    static allowedWeatherFor(biomeId) {
        const allowed = new Set(['CLEAR']);
        if (!biomeId) return allowed;
        const biome = biomeFactory.getBiome(biomeId);
        for (const w of (biome && biome.allowedWeather) || []) {
            const key = String(w).toUpperCase();
            if (WeatherDefinitions[key]) allowed.add(key);
        }
        return allowed;
    }

    /** The one weather a biome always has (its `permanentWeather`), upper case, or null for a biome whose weather changes. */
    static permanentWeatherFor(biomeId) {
        const biome = biomeId ? biomeFactory.getBiome(biomeId) : null;
        const key = biome && biome.permanentWeather ? String(biome.permanentWeather).toUpperCase() : null;
        return key && WeatherDefinitions[key] ? key : null;
    }

    /**
     * Replace the current weather with a new one AND tell the audio about it. Every change of weather goes through here, so the rain / fog / sand loop
     * always matches the weather (before, only a freshly rolled weather touched the audio: a weather cleared because the biome changed left its loop playing,
     * and "no sound" was sent as PLAY_AMBIENCE 'none', which is not a sound).
     */
    static setWeather(weatherKey, { flash = true } = {}) {
        const key = String(weatherKey).toUpperCase();
        const prev = gameState.world.currentWeather ? String(gameState.world.currentWeather.id).toUpperCase() : null;
        gameState.world.currentWeather = WeatherFactory.createWeather(key);
        // the sky stutters with a light flash when the weather turns (WeatherRenderer draws it); not when the very first weather is set
        if (flash && prev && prev !== key) events.emit('WEATHER_CHANGED', { from: prev, to: key });
        const def = WeatherDefinitions[key];
        const audioAssetId = def && def.audioEffect ? def.audioEffect : 'none';
        if (audioAssetId === 'none') events.emit('STOP_AMBIENCE', { fadeTime: 2.0 });
        else events.emit('PLAY_AMBIENCE', { id: audioAssetId, fadeTime: 3.0 });
    }

    /**
     * Make the weather fit the biome the player is in: if the current weather is not one the biome allows, it becomes CLEAR (with the sound stopped).
     * Pass the biome id when it just changed (a step, a warp); without it the last known one (gameState.world.currentBiome) is used.
     * Returns true when it cleared the weather. Called every update by the TimeSystem and by the OverworldController (every frame, and after every warp).
     */
    static syncBiomeWeather(biomeId) {
        if (biomeId) gameState.world.currentBiome = biomeId;
        // a land with a weather of its own has it always, for everyone who stands in it (a multiplayer guest too, whatever the host's sky)
        const always = TimeSystem.permanentWeatherFor(gameState.world.currentBiome);
        if (always) { TimeSystem._holdWeather(always); return false; }
        if (TimeSystem.permanentWeatherFor(gameState.world.weatherBiome) && gameState.world.weatherBiome !== gameState.world.currentBiome) {
            TimeSystem._leaveHeldWeather();
        }
        // a multiplayer guest out in the open has the host's weather, whatever the biome (everyone in the world sees the same sky); indoors it
        // clears like anyone's
        if (TimeSystem.followsWeather && !gameState.world.isInterior) {
            const sw = TimeSystem.sharedWeather;
            const cur = gameState.world.currentWeather;
            // no flash when the change only comes from stepping back outside (out of a house: the host's sky was there all along)
            const stepped = gameState.world.weatherBiome !== gameState.world.currentBiome;
            gameState.world.weatherBiome = gameState.world.currentBiome;
            if (sw && (!cur || String(cur.id).toUpperCase() !== sw.id)) {
                TimeSystem.setWeather(sw.id, { flash: !stepped });
                if (Number.isFinite(sw.timeRemaining)) gameState.world.currentWeather.timeRemaining = sw.timeRemaining;
            }
            return false;
        }
        const w = gameState.world;
        const weather = w.currentWeather;
        const biome = w.currentBiome;
        if (!weather) { if (biome && !w.weatherBiome) w.weatherBiome = biome; return false; }
        // Each biome keeps its own weather. Crossing into another biome (or a house, or back out) remembers the weather of the one left behind,
        // and coming back finds it again, as long as it has not run out in the meantime (it keeps ticking while you are away).
        if (biome && w.weatherBiome && w.weatherBiome !== biome) {
            TimeSystem._rememberWeather(w.weatherBiome);
            const allowed = TimeSystem.allowedWeatherFor(biome);
            const id = String(weather.id).toUpperCase();
            const back = TimeSystem._recallWeather(biome);
            // walking into or out of a house or cave changes the sky without a flash; crossing between two outdoor biomes flashes like any change of weather
            const flash = !/_INTERIOR$/.test(w.weatherBiome) && !/_INTERIOR$/.test(biome);
            w.weatherBiome = biome;
            if (id !== 'CLEAR' && allowed.has(id)) return false;          // the same sky carries on over a border both sides allow
            if (back && back.id !== 'CLEAR' && allowed.has(back.id)) {    // this biome's own weather, where it was left
                if (back.id !== id) TimeSystem.setWeather(back.id, { flash });
                w.currentWeather.timeRemaining = back.timeRemaining;
                return false;
            }
            if (id === 'CLEAR') return false;
            console.log(`[Weather] Clearing skies. ${id} invalid in ${biome}.`);
            TimeSystem.setWeather('CLEAR', { flash });
            return true;
        }
        if (biome && !w.weatherBiome) w.weatherBiome = biome;
        const id = String(weather.id).toUpperCase();
        if (id === 'CLEAR') return false;
        if (TimeSystem.allowedWeatherFor(biome).has(id)) return false;
        console.log(`[Weather] Clearing skies. ${id} invalid in ${biome || 'an unknown biome'}.`);
        TimeSystem.setWeather('CLEAR');
        return true;
    }

    /** The weather of a land that always has it: put up on the way in (what the sky was doing outside is remembered), and never let run out. */
    static _holdWeather(key) {
        const w = gameState.world, from = w.weatherBiome;
        if (from && from !== w.currentBiome && !TimeSystem.permanentWeatherFor(from)) TimeSystem._rememberWeather(from);
        w.weatherBiome = w.currentBiome;
        if (!w.currentWeather || String(w.currentWeather.id).toUpperCase() !== key) {
            TimeSystem.setWeather(key);
            // stepping out of a house or a cave there, the storm was overhead all along: at full strength at once
            if (from && /_INTERIOR$/.test(from)) w.currentWeather.timeRemaining = Math.max(PERMANENT_HOLD, w.currentWeather.totalDuration - 1);
        }
        w.currentWeather.timeRemaining = Math.max(w.currentWeather.timeRemaining, PERMANENT_HOLD);
    }

    /** Out of such a land its weather stays behind: the sky is what the biome walked into was left with, or clear (a guest's is the host's). */
    static _leaveHeldWeather() {
        const w = gameState.world, biome = w.currentBiome;
        w.weatherBiome = biome;
        if (TimeSystem.followsWeather && !w.isInterior && TimeSystem.sharedWeather) return;   // (the host's sky goes up just after)
        const back = TimeSystem._recallWeather(biome);
        const keep = back && TimeSystem.allowedWeatherFor(biome).has(back.id) ? back : null;
        TimeSystem.setWeather(keep ? keep.id : 'CLEAR');
        if (keep) w.currentWeather.timeRemaining = Math.min(keep.timeRemaining, w.currentWeather.totalDuration);
    }

    /** Minutes since the world began (day 1, 00:00): what the remembered weathers are timed against. */
    static _absMinutes() {
        return ((gameState.world.day || 1) - 1) * 24 * 60 + (gameState.world.time || 0);
    }

    /** Keep the current weather as the remembered weather of a biome (gameState.world.biomeWeather, saved with the game). */
    static _rememberWeather(biomeId) {
        const w = gameState.world, cur = w.currentWeather;
        if (!biomeId || !cur) return;
        if (!w.biomeWeather || typeof w.biomeWeather !== 'object') w.biomeWeather = {};
        w.biomeWeather[biomeId] = { id: String(cur.id).toUpperCase(), timeRemaining: cur.timeRemaining, at: TimeSystem._absMinutes() };
    }

    /** The weather a biome was left with, aged by the time since: { id, timeRemaining } or null when there is none or it has run out. */
    static _recallWeather(biomeId) {
        const rec = gameState.world.biomeWeather && gameState.world.biomeWeather[biomeId];
        if (!rec || !rec.id) return null;
        const left = (Number(rec.timeRemaining) || 0) - Math.max(0, TimeSystem._absMinutes() - (Number(rec.at) || 0)) / 60;
        return left > 0 ? { id: String(rec.id).toUpperCase(), timeRemaining: left } : null;
    }

    /**
     * Determines new weather based on the player's current biome
     */
    generateNewWeather() {
        // a multiplayer guest does not roll weather of their own: the host's comes with the clock (TimeSystem.sharedWeather)
        if (TimeSystem.followsWeather) {
            if (!gameState.world.currentWeather) TimeSystem.setWeather((TimeSystem.sharedWeather && TimeSystem.sharedWeather.id) || 'CLEAR');
            else gameState.world.currentWeather.timeRemaining = Math.max(gameState.world.currentWeather.timeRemaining, 0.1);
            return;
        }
        const biomeId = gameState.world.currentBiome; // kept up to date by the OverworldController; unknown (first frame) = CLEAR only

        // 1. Identify the weather we are currently experiencing
        const activeWeatherId = gameState.world.currentWeather ? String(gameState.world.currentWeather.id).toUpperCase() : null;

        // 2. The pool: only weather this biome allows, weighted by WEATHER_WEIGHTS
        const table = WEATHER_WEIGHTS[biomeId];
        let pool = [];
        for (const key of TimeSystem.allowedWeatherFor(biomeId)) {
            const weight = table ? (table[key] || 0) : (key === 'CLEAR' ? 60 : 20);
            if (weight > 0) pool.push({ id: key, weight });
        }
        if (pool.length === 0) pool.push({ id: 'CLEAR', weight: 1 });

        // 3. Filter out the active weather to prevent repeats (unless it is the only option, e.g. CLEAR in a house)
        if (activeWeatherId) {
            const filteredPool = pool.filter(item => item.id !== activeWeatherId);
            if (filteredPool.length > 0) pool = filteredPool;
        }

        // 4. Weighted roll
        const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
        let roll = Math.random() * totalWeight;
        let selectedWeatherId = pool[pool.length - 1].id;
        for (const item of pool) {
            roll -= item.weight;
            if (roll <= 0) {
                selectedWeatherId = item.id;
                break;
            }
        }

        // 5. Same weather again (only possible when it is the sole option): a fresh timer, but no new sound event
        if (selectedWeatherId === activeWeatherId) {
            gameState.world.currentWeather = WeatherFactory.createWeather(selectedWeatherId);
            return;
        }

        // 6. New weather: saves it and syncs the audio (the AudioManager crossfades)
        TimeSystem.setWeather(selectedWeatherId);
    }
}
