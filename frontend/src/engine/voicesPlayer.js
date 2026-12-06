// frontend/src/engine/voicesPlayer.js
//
// The voices, heard (shared/story/voices.js has the rules): on the overworld, now and then, a whisper from one side or the other, at a pitch of its
// own. The louder Dolos makes them (Voices.level), the more often and the louder. Silent while he has looked away. Sound only: nothing is drawn.

import { gameState } from '../../../shared/core/gameState.js';
import { Voices } from '../../../shared/story/voices.js';
import { Dolos } from '../../../shared/story/dolos.js';
import { ActSystem } from '../../../shared/story/actSystem.js';
import { audioManager } from './audioManager.js';

export const WHISPER_CLIPS = ['whisper1', 'whisper2', 'whisper3', 'whisper4', 'whisper5', 'whisper6'];   // main.js

export class VoicesPlayer {
    constructor({ rand = Math.random, play = (v, r, p, key) => audioManager.playWhisper(v, r, p, key) } = {}) {
        this.rand = rand;
        this.play = play;
        this.wait = null;          // seconds until the next whisper
        this.heard = 0;
        this.wokeAt = null;        // the Dolos.wake already answered
    }

    /** Called every frame while the party walks the overworld. */
    update(dt) {
        const level = Voices.level(gameState, ActSystem.isBloodMoon((gameState.world.time || 0) / 60));
        if (level <= 0) { this.wait = null; return; }
        // he has just woken (the first Arc Knight dead, Dolos.wake): the first whisper comes within seconds, not a minute or more
        const wokeAt = Dolos.state(gameState).wokeAt;
        if (typeof wokeAt === 'number' && wokeAt !== this.wokeAt) {
            this.wokeAt = wokeAt;
            if ((gameState.world.time || 0) - wokeAt < 60) this.wait = 2 + 2 * this.rand();
        }
        if (this.wait === null) this.wait = Voices.nextWhisper(level, this.rand);
        this.wait -= dt;
        if (this.wait > 0) return;
        this.wait = Voices.nextWhisper(level, this.rand);
        this.whisper(level);
    }

    /** One whisper: from one side or the other, at a pitch of its own, louder the louder the voices are. */
    whisper(level) {
        const pan = (this.rand() < 0.5 ? -1 : 1) * (0.35 + 0.65 * this.rand());
        const clip = WHISPER_CLIPS[Math.floor(this.rand() * WHISPER_CLIPS.length) % WHISPER_CLIPS.length];
        // the clips are levelled faint already (about -31 dB); this sets how far above the edge of hearing a whisper rises
        this.play(0.25 + 0.65 * level, 0.9 + 0.2 * this.rand(), pan, clip);
        this.heard++;
    }
}
