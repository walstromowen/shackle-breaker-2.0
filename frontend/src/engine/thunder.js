import { events } from '../../../shared/core/eventBus.js';

/* A thunderclap for a lightning strike (the overworld's storms: WeatherRenderer.updateLightning; a fight in one: battleWeather.js).
   Three recordings for each distance (tools/voice/makeThunder.sh), one drawn at random, and the strike's own pitch, side of the sky and echo
   (AudioManager.playThunder), so no two claps sound alike. Now and then a strike's thunder rolls on into a second, fainter peal.
   distance 0 (overhead) .. 1 (on the horizon); x where it struck across the screen, 0 .. 1; indoors: heard through the walls, dull and low.
   clear: a storm right over them: the thunder is hard on the flash's heels, and sharp (the prologue's). */
export const THUNDER_VARIANTS = 3;
export const THUNDER_KEYS = ['Close', 'Mid', 'Far'].flatMap(d => Array.from({ length: THUNDER_VARIANTS }, (_, i) => `thunder${d}${i + 1}`));

const pick = (band) => `thunder${band}${1 + Math.floor(Math.random() * THUNDER_VARIANTS)}`;

/** The sound(s) of one strike: [{ in: seconds from now, id, volume, pitch, pan, distance }] */
export function thunderFor({ distance = Math.random(), x = 0.5, indoors = false, volume = 1, clear = false } = {}) {
    const band = distance < 0.3 ? 'Close' : distance < 0.7 ? 'Mid' : 'Far';
    const heard = indoors ? Math.max(distance, 0.85) : clear ? distance * 0.35 : distance;   // through walls the crack is gone: only the low roll comes in
    const loud = volume * (indoors ? 0.5 : 1) * (1 - distance * 0.5) * (0.85 + Math.random() * 0.3);
    const pan = Math.max(-0.9, Math.min(0.9, (x - 0.5) * 1.6));
    const out = [{ in: 0.15 + distance * (clear ? 1.4 : 3.2) + Math.random() * (clear ? 0.2 : 0.4), id: pick(band), volume: loud, pitch: 0.86 + Math.random() * 0.24, pan, distance: heard }];
    // a second peal rolling in after the first, farther and fainter (more often for the far ones, whose thunder carries along the hills)
    if (Math.random() < (band === 'Close' ? 0.15 : 0.35)) {
        out.push({ in: out[0].in + 2.5 + Math.random() * 3, id: pick(band === 'Close' ? 'Mid' : 'Far'), volume: loud * (0.45 + Math.random() * 0.25),
            pitch: 0.82 + Math.random() * 0.2, pan: Math.max(-0.9, Math.min(0.9, pan + (Math.random() - 0.5) * 0.8)), distance: Math.min(1, heard + 0.25) });
    }
    return out;
}

/** Plays a thunder sound now (the AudioManager listens for PLAY_THUNDER). */
export const playThunder = (t) => events.emit('PLAY_THUNDER', t);
