import { BaseController } from '../../engine/baseController.js';
import { patrolResults } from '../../../../shared/world/patrols.js';
import { ScrollManager } from '../../ui/scrollManager.js';
import { EncounterFactory } from "../../../../shared/story/encounterFactory.js";
import { gameState } from "../../../../shared/core/gameState.js";
import { events } from "../../../../shared/core/eventBus.js";
import { PartyManager } from "../../../../shared/characters/partyManager.js";
import { abilityOfChoice, wayOf } from "../../../../shared/abilities/abilityUses.js";
import { EncounterLogic } from './encounterLogic.js';
import { LootTableFactory } from "../../../../shared/items/lootTableFactory.js";
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { NARRATION, STAGE_START_TIMER, narrationPlan, textEndTimer, decisionAlpha, decisionsDoneTimer, actionPadding, setVoiceTiming, clearVoiceTiming } from '../../ui/narration.js';
import { seedRandom, unseedRandom, withoutSeed } from '../../../../shared/core/random.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';
import { hydrateEntity, serializeEntity } from '../../engine/saveManager.js';
import { multiplayerSession } from '../../engine/multiplayerSession.js';
import { worldSync } from '../../../../shared/world/worldManager.js';
import { audioManager } from '../../engine/audioManager.js';
import { segmentsOf, lineKey, VOICED, shownText, speakerOf } from '../../../../shared/story/voiceLines.js';
import { speakingSide } from '../../../../shared/story/encounterPoses.js';
import { encounterDefinitions } from '../../../../shared/story/encounterDefinitions.js';
import { Covenants } from '../../../../shared/story/covenants.js';
import { ActSystem } from '../../../../shared/story/actSystem.js';
import { huntResults } from '../../../../shared/story/hunts.js';
import { REWARDS_MIN_SECONDS, REWARDS_SHARED_SECONDS } from '../../ui/rewardsBar.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { MapScene } from './mapScene.js';
import { rollActStock } from '../../../../shared/items/actStock.js';

/* A party of several players shares an encounter: every member's browser plays it from the same seed. A choice is a vote (the leader's
   too); when everyone has voted, or VOTE_SECONDS after the first vote, the most votes win and a tie goes the leader's way. The leader
   announces the choice and every screen plays it. "Switch party member" and shops are the leader's own (they are not voted on). */
const VOTE_SECONDS = 20;
const COMPANIONS_MAX = 4;   // a shared encounter: how many of the line-up stand behind the one it is about (_companions)
const OPTS_RESEND = 1;   // seconds: how often the leader repeats what can be chosen (_leaderTick)
const LEADER_OWN = new Set();   // decisions one player makes alone in a shared encounter: none now, switching and shops are voted on too

/* The whole party down: the banner a lost battle ends on (ui/titleStage.js drawCinematicBanner), fading in, held, fading out (seconds). */
const DEFEAT_BANNER = { IN: 0.4, HOLD: 1.6, OUT: 1.0 };
const DEFEAT_STAGE = 'game_over_stage';
const DEFEAT_SECONDS = DEFEAT_BANNER.IN + DEFEAT_BANNER.HOLD + DEFEAT_BANNER.OUT;

const PROLOGUE_HOLD = 1.2;     // seconds the "skip the prologue" button (or Escape) is held
const VOICE_WAIT = 4;          // seconds the first word waits for its recording to load (_keepVoiceTime)
const VOICE_DRIFT = 0.12;      // seconds the words may be off the voice before they are put right

const MAP_START = 1.2;   // an encounter on the map has no curtain to wait for: its first words come sooner (seconds on the text's clock, of NARRATION.TEXT_START)
const STRAGGLE = 5;     // the longest a watched stage waits for people still walking (seconds)
const PLAIN = {};        // a stage with nothing of its own to watch

export class EncounterController extends BaseController {
  constructor(input, config, worldManager) {
    super(input);
    events.on('MP_PLAYER_AWAY', ({ id }) => { if (this.mp && id === this.mp.leader) this._dropPlayer(id); });   // the leader's connection dropped: the next player leads
    events.on('MP_ENCOUNTER', (d) => this._onRemote(d));   // a shared encounter's votes and choices (engine/multiplayerSocial.js)
    this.config = config;
    this.worldManager = worldManager;
    this.scrollManager = new ScrollManager();
    this.scrollManager.registerZone('decision_list', { thumbIds: ['SCROLL_THUMB_DECISIONS'] });
    this.scrollManager.registerZone('text_content', { thumbIds: ['SCROLL_THUMB_TEXT'] });

    this.model = null;
    this.selectedIndex = 0;
    this.actionPhase = 'none';
    this.pendingDecision = null;
    this.pendingLogicResponse = null;
    this.actionMessage = "";
    this.rollTimer = 0;
    this.rollTicks = [];       // when the dice tick while rolling (EncounterLogic.rollTickSchedule), the last one is the landing
    this.rollTickIndex = 0;
    this.rollElapsed = 0;
    this.rollData = { displayVal: "?", d20: 0, mod: 0, total: 0, dc: 0, isSuccess: false };
    this.lastText = "";
    this.textTimer = 0;
    this.hasDoneIntro = false;
    this.skipMessageAnimation = false;
    this.inputCooldown = 0.15;
    // Nothing is skipped by clicking. Skipping ahead takes a deliberate HOLD (NARRATION.HOLD_TO_SKIP) of the button, Enter or Space.
    this.holdTimer = 0;               // seconds the skip button has been held (0..HOLD_TO_SKIP)
    this.prologueHold = 0;            // seconds the "skip the prologue" button (or Escape) has been held
    this.prologueHint = 0;            // a click on that button makes it flare
    this._holdArmed = false;          // this press began while something was skippable
    this._wasDown = false;
    this._swallowClick = false;       // the release of a hold that has just skipped must not also click whatever is under the mouse
    this._swallowTimer = 0;
    this.hintPulse = 0;               // a click that did nothing makes the "hold to skip" hint flare for a moment
    this.imageTransition = { active: false, timer: 0, duration: 0.4, previousInfo: null, previousPartyMember: null };
    this.rewardQueue = [];
    this.gains = null;                // what the last choice earned, on one screen (encounterGains.js, ui/rewardsBar.js): waiting to be shown, or up
    this.gainsEnd = null;             // the encounter ends when it is closed: { payload, tempering }
    this.gainsAge = 0;                // seconds it has been up
    this.pendingEnd = null;           // how the encounter ends after its last page: { payload, tempering }
    this.rewardsEndEncounter = false;
    this.pendingSceneChange = null;
    this.rewardReturnStageId = null;
    // An encounter is never "backed out of": right-click / Esc only let go of a dragged scrollbar, and are silent otherwise
    this.cancelSfxOnRightClick = false;
    this.updateBGM();
  }

  /* The recorded voice of the words now on screen (tools/voice: only the voiced encounters have clips; anything else is silent). */
  // The words appear in step with the voice: the reveal follows the clips' lengths (setVoiceTiming), and the voice starts with the first word.
  _speak(text) {
    this._hushVoice();
    if (!this.model || !text) return;
    const parts = [], items = [];
    let complete = true;
    // the words as written (with their pauses and acting cues) are what is voiced; `text` is what the screen shows (_shown)
    const written = (this._written && this._written.get(text)) || text;
    for (const s of segmentsOf(this.model.id, this.model.currentStageId, written)) {
      if (s.pause) { parts.push({ pause: s.pause }); items.push({ pause: s.pause }); continue; }
      const clip = audioManager.voiceClip(lineKey(s.speaker, s.text));
      if (!clip) { complete = false; continue; }
      parts.push({ text: s.text, dur: clip.d || 0, w: clip.w });   // w: when each word is said, if the clip was timed
      items.push({ file: clip.f, hush: clip.h });   // h: when every other sound is muffled around Dolos (tools/voice "hush")
    }
    if (items.some(i => i.file)) {
      // keep time with the recording only when every spoken line of it has a clip with a known length
      const paced = complete && parts.every(p => p.pause || p.dur > 0);
      setVoiceTiming(text, paced ? parts : null);
      this._pendingVoice = { items, text, paced, waited: 0 };   // played by _keepVoiceTime() when the first word appears
    } else {
      clearVoiceTiming(text);
    }
    this._preloadAhead();
  }

  /* Nobody speaks any more, and nobody is about to: the player has skipped the words or made a choice, the dice are coming, the encounter is over. */
  _hushVoice() {
    this._pendingVoice = null;
    this._voicePaced = false;
    audioManager.stopVoice();
  }

  /* The words and the voice kept together; true: the encounter's clock waits this frame. The first word waits for its recording to be loaded
     (VOICE_WAIT seconds at most; then this text is only read, not said late). While it is said, the clock follows the sound: it catches up after a slow
     frame or a hidden tab, and waits when it is ahead. */
  _keepVoiceTime(dt) {
    const p = this._pendingVoice;
    if (p) {
      if (this.textTimer + dt < NARRATION.TEXT_START) return false;
      if (!audioManager.voiceReady(p.items)) {
        p.waited += dt;
        if (p.waited < VOICE_WAIT) return true;
        this._pendingVoice = null;
        clearVoiceTiming(p.text);
        return false;
      }
      this._pendingVoice = null;
      this._voicePaced = p.paced;
      this.textTimer = NARRATION.TEXT_START - dt;   // (the first word, on this frame)
      audioManager.playVoice(p.items);
      return false;
    }
    if (!this._voicePaced) return false;
    const said = audioManager.voiceElapsed();
    if (said === null) return false;
    const behind = NARRATION.TEXT_START + said - this.textTimer;
    if (behind > VOICE_DRIFT) this.textTimer += behind;
    return behind < -VOICE_DRIFT;
  }

  /* What the screen shows of written words: no pauses or acting cues (voiceLines.shownText). The written words are kept for _speak. */
  _shown(written) {
    const shown = shownText(written);
    if (shown !== written) {
      if (!this._written) this._written = new Map();
      this._written.set(shown, written);
      if (this._written.size > 50) this._written.delete(this._written.keys().next().value);
    }
    return shown;
  }

  /* The clips of the stages one choice away (and the lines the choices say), loaded while this one plays: never the whole encounter. */
  _preloadAhead() {
    const def = this.model && encounterDefinitions[this.model.id];
    const stage = this.model && this.model.getCurrentStage && this.model.getCurrentStage();
    if (!def || !stage || !VOICED[this.model.id]) return;
    const files = [];
    const add = (stageId, text) => { for (const s of segmentsOf(this.model.id, stageId, text)) { const c = s.text && audioManager.voiceClip(lineKey(s.speaker, s.text)); if (c) files.push(c.f); } };
    for (const d of stage.decisions || []) {
      if (d.customActionText) add(this.model.currentStageId, d.customActionText);
      for (const o of [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]) {
        for (const r of o.results || []) if (r.type === 'ADVANCE_STAGE' && def.stages[r.payload.stageId]) add(r.payload.stageId, def.stages[r.payload.stageId].text);
      }
    }
    audioManager.preloadVoice(files);
  }

  start(encounterId, context = {}, mp = null) {
    // (its recorded lines load a stage ahead as it goes: _speak / _preloadAhead)
    // a shared encounter (see the note at the top): the dice, and who keeps what (EncounterLogic.shared)
    multiplayerSocial.encounterState = () => this;   // (a player who walks up can ask to join it, even one of my own: makeShared)
    this.mp = null;
    if (mp) this._setupShared(mp);
    else { unseedRandom(); EncounterLogic.shared = null; }

    if (!mp && gameState.party && gameState.party.members && gameState.party.members.length > 0) {   // (a line-up has only the living)
      const members = gameState.party.members;
      if (members[0].hp <= 0) {
        const firstLivingIndex = members.findIndex(m => m.hp > 0);
        if (firstLivingIndex > 0) {
          const livingMember = members.splice(firstLivingIndex, 1)[0];
          members.unshift(livingMember);
        } else if (firstLivingIndex === -1) {
          events.emit('CHANGE_SCENE', { scene: 'game_over' });
          return;
        }
      }
    }
    
    // a shared encounter opens on its leader's stage (the Hooded Stranger's opening depends on the leader's quests); a player let in while it
    // plays opens on the stage it has reached
    const def = encounterDefinitions[encounterId];
    // (the console may open one part of the way in: /encounter <id> stage=...; only this one, not what comes of it)
    const { openAt, ...rest } = context || {};
    if (openAt) context = rest;
    const at = [mp && mp.stage, openAt].find((id) => id && def && def.stages && def.stages[id]) || null;
    this.model = EncounterFactory.create(encounterId, context, at);
    this._encounterId = encounterId;
    this.placeBackground = EncounterLogic.placeBackground(this.worldManager, context);   // the place behind the scene, the same one a fight here would have
    this.prologueHold = 0;
    if (!this.model) {
      events.emit('CHANGE_SCENE', { scene: 'overworld' });
      return;
    }
    this.selectedIndex = 0;
    this.actionPhase = 'none';
    this.pendingDecision = null;
    this.pendingLogicResponse = null;
    this.actionMessage = "";
    this.rollTimer = 0;
    this.lastText = "";
    this.textTimer = 0;
    this._hushVoice();   // a voice still speaking, or waiting for its first word, belongs to the encounter that ended
    this.hasDoneIntro = false;
    this.skipMessageAnimation = false;
    this.inputCooldown = 0.15;
    this.holdTimer = 0; this._holdArmed = false; this._wasDown = false; this._swallowClick = false; this._swallowTimer = 0; this.hintPulse = 0;
    this._cueKey = null;              // the stage whose sound cues (sfx / ambience) have been played
    this._sceneKey = this._wentOn = null; this.sceneTime = 0;   // the stage that is watched (_openScene), and for how long
    this._entry = null;               // what the stage on screen did to the party as it appeared (EncounterLogic.entryResults)
    this.rewardQueue = [];
    this.gains = null;                // what the last choice earned, on one screen (encounterGains.js, ui/rewardsBar.js): waiting to be shown, or up
    this.gainsEnd = null;             // the encounter ends when it is closed: { payload, tempering }
    this.gainsAge = 0;                // seconds it has been up
    this.pendingEnd = null;           // how the encounter ends after its last page: { payload, tempering }
    this.rewardsEndEncounter = false;
    this.pendingSceneChange = null;
    this.rewardReturnStageId = null;
    this.imageTransition = { active: false, timer: 0, duration: 0.4, previousInfo: null, previousPartyMember: null };
    this.defeatTimer = 0;
    this._allLost = false;
    this._standing = new Set((gameState.party?.members || []).filter(m => m && m.hp > 0));   // who has not fallen yet (_newlyFallen)
    this._hpSent = null;
    // where it is acted out: on the map, as the party stands there (mapScene.js; the prologue has a march of its own)
    if (this.map) this.map.close();
    const host = !def.ownMap && this.mapHost ? this.mapHost() : null;
    this.map = host ? new MapScene({ ...host, shared: !!this.mp }, def, { ...context, betrayer: this._betrayer() }, (g) => this._groupOf(g) !== g.not) : null;
    if (this.map) this.textTimer = MAP_START;
    this.updateBGM();
  }

  update(dt) {
    if (super.update) super.update(dt);
    if (this.mp && this.actionPhase === 'none') this._shareHealth();
    if (this.mp && this.mp.isLeader) this._leaderTick(dt);
    // the leader is gone from the world (dropped out): the next player leads (_dropPlayer)
    else if (this.mp && multiplayerSocial.partyHere([this.mp.leader]).length === 0) this._dropPlayer(this.mp.leader);
    if (this.inputCooldown > 0) this.inputCooldown -= dt;
    this._playStageCues();
    this.scrollManager.update(dt);
    if (!this.model) return;
    
    const holding = !this.covered && this._runScene(dt);
    if (this.map && !this.covered) this._runMap(dt);
    if (this.covered) return;   // a loading screen or a fade still hides it (SceneManager): nothing is told, or said, before it can be seen
    // the voice starts with the first word, on the encounter's own clock (so it waits behind a fade-in or a paused tip card, as the words do)
    if (!this._keepVoiceTime(dt)) this.textTimer += dt;
    if (holding) this.textTimer = Math.min(this.textTimer, textEndTimer(this._currentText()));
    if (this.textTimer >= NARRATION.TEXT_START) {
      this.hasDoneIntro = true;
    }
    this._updateHold(dt);
    this._updatePrologueHold(dt);
    
    if (this.imageTransition.active) {
      this.imageTransition.timer += dt;
      if (this.imageTransition.timer >= this.imageTransition.duration) {
        this.imageTransition.active = false;
        this.imageTransition.previousInfo = null;
        this.imageTransition.previousLeft = null;
        this.imageTransition.previousPartyMember = null;
        this.imageTransition.timer = this.imageTransition.duration;
      }
    }
    
    if (this.actionPhase === 'message') {
      // A line said after a choice waits for "Continue." (or a hold) before the story moves on. In a shared encounter it moves on by itself,
      // so nobody waits on one player.
      const timedOut = this.mp && this.textTimer >= textEndTimer(this.actionMessage) + actionPadding(this.actionMessage);
      if (this.skipMessageAnimation || this._continuePressed || timedOut) {
        this.skipMessageAnimation = false;
        this._continuePressed = false;
        if (this.pendingDecision && this.pendingDecision.type === 'skill_check') {
          this.rollData = this._takeRoll(this.pendingDecision);
          this.actionPhase = 'wait_for_roll';
          this._hushVoice();   // the dice are coming: the words stop
        } else {
          this._hushVoice();   // (the story goes on: the next words are not the ones being said)
          this.applySceneChanges();
        }
      }
    } else if (this.actionPhase === 'rolling') {
      // The numbers flash by with a tick each, slow down, and the last slow tick lands on the roll (EncounterLogic.rollTickSchedule)
      this.rollElapsed += dt;
      const ticks = this.rollTicks;
      const landing = ticks.length - 1;
      if (this.rollElapsed >= ticks[landing] || this.skipMessageAnimation) {
        this.rollData.displayVal = this.rollData.d20;
        this.actionPhase = 'hold_base';
        this.rollTimer = 1.0;
        this.skipMessageAnimation = false;
        events.emit('PLAY_SFX', { id: 'dice_land', volume: 0.7 });
        events.emit('PLAY_SFX', { id: 'coinsJingle', volume: 0.35, pitch: 0.8 });   // (the coin comes to rest)
      } else if (this.rollTickIndex < landing && this.rollElapsed >= ticks[this.rollTickIndex]) {
        // one number per frame: ticks a slow frame skipped are dropped, not played on top of each other
        while (this.rollTickIndex + 1 < landing && this.rollElapsed >= ticks[this.rollTickIndex + 1]) this.rollTickIndex++;
        const lastBeforeLanding = this.rollTickIndex === landing - 1;
        const prev = this.rollData.displayVal;
        let n;
        do { n = Math.floor(Math.random() * 20) + 1; } while (n === prev || (lastBeforeLanding && n === this.rollData.d20));
        this.rollData.displayVal = n;
        const progress = this.rollTickIndex / landing;
        events.emit('PLAY_SFX', { id: 'diceTick', volume: 0.3, pitch: 1.05 - progress * 0.15 + (Math.random() * 0.08) });
        this.rollTickIndex++;
      }
    } else if (this.actionPhase === 'hold_base') {
      this.rollTimer -= dt;
      if (this.rollTimer <= 0 || this.skipMessageAnimation) {
        this.actionPhase = 'apply_mod';
        this.rollTimer = 2.5;
        this.skipMessageAnimation = false;
      }
    } else if (this.actionPhase === 'apply_mod') {
      this.rollTimer -= dt;
      let progress = Math.min(Math.max(1.0 - (this.rollTimer / 2.5), 0), 1);
      this.rollData.displayVal = this.rollData.d20 + Math.round(this.rollData.mod * progress);
      if (this.rollTimer <= 0 || this.skipMessageAnimation) {
        this.rollData.displayVal = this.rollData.total;
        this.actionPhase = 'result';
        this.rollTimer = 3.5;
        this.skipMessageAnimation = false;
        this.executeLogic();
      }
    } else if (this.actionPhase === 'result') {
      this.rollTimer -= dt;
      if (this.rollTimer <= 0 || this.skipMessageAnimation) {
        this.applySceneChanges();
      }
    } else if (this.actionPhase === 'reward_delay') {
      this.rollTimer -= dt;
      // like a line after a choice: it waits for "Continue." (by itself only in a shared encounter)
      if ((this.mp && this.rollTimer <= 0) || this.skipMessageAnimation || this._continuePressed) {
        this.skipMessageAnimation = false;
        this._continuePressed = false;
        this.showNextReward();
      }
    } else if (this.actionPhase === 'gains') {
      // what the choice earned: up once the words are told, until the player goes on (by itself only in a shared encounter)
      if (this._gainsReady()) {
        if (this.gainsAge === 0 && (this.gains.items.length || this.gains.currency)) events.emit('PLAY_SFX', { id: UI_SFX.pickup, volume: 0.8, pitch: 1.0 });
        this.gainsAge += dt;
        if (this.mp && this.gainsAge >= REWARDS_SHARED_SECONDS) this._dismissGains();
      }
    } else if (this.actionPhase === 'defeat') {
      this.defeatTimer += dt;
      if (this.defeatTimer >= DEFEAT_SECONDS) this._afterDefeatBanner();
    } else if (this.actionPhase === 'ending_delay') {
      this.rollTimer -= dt;
      if (this.rollTimer <= 0 || this.skipMessageAnimation) {
        this.endEncounter(this.pendingDecision ? this.pendingDecision.payload : null);
      }
    }
  }

  // ================================================================ THE FALLEN
  /** My party members who have fallen since this was last asked. (A shackled one is not fallen: the line about their corruption says it.) */
  _newlyFallen() {
    const members = (gameState.party?.members || []).filter(Boolean);
    const before = this._standing || new Set();
    this._standing = new Set(members.filter(m => m.hp > 0));
    return members.filter(m => m.hp <= 0 && before.has(m) && !m.shackled);
  }

  /** Nobody at 0 HP leads: the next member standing steps to the front. Returns { fallen, next }: who fell (names), and who took over, if anyone. */
  _replaceFallenLeader() {
    const fallen = this._newlyFallen().map(m => m.name);
    const members = gameState.party?.members || [];
    let next = null;
    if (members[0] && members[0].hp <= 0 && members.some(m => m && m.hp > 0)) {
      this._triggerImageTransition();
      PartyManager.ensureLivingLeader();
      this.selectedIndex = 0;
      next = members[0];
    }
    return { fallen, next };
  }

  /** The party is down, as in a lost battle: the red banner, then what is left to say, then the game over (or, in a multiplayer world, the grave). */
  _startDefeat(messages = []) {
    this.gains = null;
    this.gainsEnd = null;
    this.defeatWords = messages;
    this.defeatTimer = 0;
    this.actionPhase = 'defeat';
    this.selectedIndex = 0;
    this._hushVoice();
  }

  _afterDefeatBanner() {
    if (this.mp) {   // (nobody waits on one player)
      if (!this._allLost) multiplayerSocial.sendEncounter(this.mp, { k: 'enc_decline' });   // only my own party is down: the others go on without it
      this.actionPhase = 'ending';
      events.emit('GAME_OVER');
      return;
    }
    this.model.stages = this.model.stages || {};
    this.model.stages[DEFEAT_STAGE] = {
      displayText: 'Defeat',
      image: this.model.getImage ? this.model.getImage() : { sheet: 'bg_default_black', col: 0, row: 0 },
      text: [...(this.defeatWords || []), 'The party has fallen...'].join('\n\n'),
      decisions: [{ text: 'Continue.', outcomes: [{ weight: 100, results: [{ type: 'TRIGGER_GAME_OVER' }] }] }]
    };
    this.model.advanceToStage(DEFEAT_STAGE);
    this.actionPhase = 'none';
    this.lastText = '';
    this.textTimer = STAGE_START_TIMER;
    this.skipMessageAnimation = false;
    this.inputCooldown = 0.3;
  }

  _defeatAlpha() {
    if (this.actionPhase !== 'defeat') return 0;
    const { IN, HOLD } = DEFEAT_BANNER, t = this.defeatTimer;
    return Math.max(0, t < IN ? t / IN : t < IN + HOLD ? 1 : 1 - (t - IN - HOLD) / DEFEAT_BANNER.OUT);
  }

  /** A shared encounter: how my characters in the line-up are doing (health, stamina and insight: what a choice made with an ability costs is
   *  judged by the leader's copy of them), to the others when it changes (their copies of them take it over). */
  _shareHealth() {
    const mp = this.mp;
    if (!mp || !mp.lineup) return;
    const hp = {}, stamina = {}, insight = {};
    for (const e of mp.lineup) if (e.owner === mp.me) { hp[e.idx] = e.entity.hp; stamina[e.idx] = e.entity.stamina; insight[e.idx] = e.entity.insight; }
    const key = JSON.stringify([hp, stamina, insight]);
    if (key === this._hpSent) return;
    this._hpSent = key;
    multiplayerSocial.sendEncounter(mp, { k: 'enc_hp', hp, stamina, insight });
  }

  _onHealth(d) {
    for (const e of this.mp.lineup || []) {
      if (e.owner !== d.from) continue;
      for (const stat of ['hp', 'stamina', 'insight']) {
        const now = d[stat] && d[stat][e.idx];
        if (typeof now === 'number') e.entity[stat] = now;
      }
    }
  }

  /** A shared encounter: the rest of the line-up, who stand behind the one it is about: the first standing character of every other player,
   *  then whoever is left, as many as there is room for. [{ id, entity, owner }], owner the player's name. */
  _companions() {
    const mp = this.mp;
    if (!mp || !mp.lineup || mp.players.length < 2) return [];
    const shown = this._shownMembers()[0];
    const rest = mp.lineup.filter((e, k) => k !== mp.active && e.entity !== shown);
    const activeOwner = mp.lineup[mp.active]?.owner;
    const first = mp.players.filter(id => id !== activeOwner).map(id => rest.find(e => e.owner === id && e.entity.hp > 0) || rest.find(e => e.owner === id)).filter(Boolean);
    return [...first, ...rest.filter(e => !first.includes(e))].slice(0, COMPANIONS_MAX)
      .map(e => ({ id: `${e.owner}#${e.idx}`, entity: e.entity, owner: multiplayerSocial.nameOf(e.owner) }));
  }

  /** The leader of a shared encounter, between choices: a character at 0 HP does not choose. The next one standing steps forward on every
   *  screen, or, with none left, the party is beaten. True when it did either. */
  _leaderReplacesFallen() {
    const mp = this.mp, active = mp.lineup && mp.lineup[mp.active];
    if (!active || active.entity.hp > 0) return false;
    // struck down by the stage on screen as it appeared: its words are still about them, and its one way on is nobody's decision
    const e = this._entry;
    if (e && e.results.length && !e.consumed && e.key === `${this.model.instanceId}:${this.model.currentStageId}`) return false;
    const n = mp.lineup.length;
    let raw = 'lost';
    for (let i = 1; i < n; i++) if (mp.lineup[(mp.active + i) % n].entity.hp > 0) { raw = `sw:${(mp.active + i) % n}`; break; }
    const go = { k: 'enc_go', step: mp.step, raw, roller: null, rollData: null, fell: active.entity.name, seed: (Math.random() * 0xffffffff) >>> 0 };
    multiplayerSocial.sendEncounter(mp, go);
    this._onGo({ ...go, eid: mp.eid });
    return true;
  }

  /* The party column of the screen: the leader, or in a betrayal encounter the shackled member it is about (drawn cursed, at 0 health). */
  _betrayer() {
    const members = gameState.party?.members || [];
    const ctx = this.model?.context || {};
    const byIndex = members[ctx.betrayerIndex];
    return (byIndex && byIndex.shackled) ? byIndex : (ctx.betrayerName ? members.find(m => m.name === ctx.betrayerName && m.shackled) : null);
  }
  _shownMembers() {
    const shown = this._betrayer() || EncounterLogic.rollerEntity();
    return shown ? [shown] : [];
  }

  /** A shared encounter: which line-up character it is about now (EncounterLogic.shared.active). */
  _setActive(k) {
    const mp = this.mp;
    const e = mp && mp.lineup && mp.lineup[k];
    if (!e) return;
    mp.active = k;
    EncounterLogic.shared.active = { owner: e.owner, idx: e.idx, entity: e.entity };
  }

  /** A shared encounter: the line-up as cards to pick the next active character from (the party screen), each vote 'sw:<index>'. */
  _pickFromLineup() {
    const mp = this.mp;
    this.inputCooldown = 0.5;
    events.emit('CHANGE_SCENE', {
      scene: 'party',
      data: {
        mode: 'ENCOUNTER_SELECT', title: 'Vote: Who Steps Forward',
        activeIndices: [mp.active], members: mp.lineup.map(e => e.entity), owners: mp.lineup.map(e => multiplayerSocial.nameOf(e.owner)),
        callback: (k) => { if (k !== null && k >= 0 && k < mp.lineup.length && k !== mp.active) this._castVote(`sw:${k}`); }
      }
    });
  }

  _triggerImageTransition(duration = 0.4) {
    if (!this.model) return;
    const outgoingInfo = this.model.getImage ? this.model.getImage() : null;
    const outgoingMember = EncounterLogic.rollerEntity();
    this.imageTransition.active = true;
    this.imageTransition.timer = 0;
    this.imageTransition.duration = duration;
    this.imageTransition.previousInfo = outgoingInfo;
    this.imageTransition.previousLeft = this.model.getLeft ? this.model.getLeft() : null;
    if (outgoingMember) {
      this.imageTransition.previousPartyMember = {
        name: outgoingMember.name,
        hp: outgoingMember.hp,
        maxHp: outgoingMember.maxHp,
        stamina: outgoingMember.stamina,
        maxStamina: outgoingMember.maxStamina,
        insight: outgoingMember.insight || 0,
        maxInsight: outgoingMember.maxInsight || 100,
        statusEffects: outgoingMember.statusEffects ? [...outgoingMember.statusEffects] : [],
        spritePortrait: outgoingMember.spritePortrait,
        shackled: !!outgoingMember.shackled,
        sheet: outgoingMember.sheet,
        col: outgoingMember.col,
        row: outgoingMember.row
      };
    } else {
      this.imageTransition.previousPartyMember = null;
    }
  }

  _getValidDecisions() {
    if (!this.model) return [];
    const rawDecisions = this.model.getAvailableDecisions() || [];
    // a party member votes on what the leader can do (the leader's party decides what is open), not on what their own party could
    if (this.mp && !this.mp.isLeader) {
      const o = this.mp.opts;
      if (!o || o.step !== this.mp.step || o.stage !== this.model.currentStageId) return [];
      return o.allowed.map(i => rawDecisions[i]).filter(Boolean);
    }
    return rawDecisions.filter((decision, i) => EncounterLogic.checkConditions(decision, this.model.context || {}) && this._isOffered(decision, i));
  }

  /* `offerChance: 0.2` on a decision: this particular object (a chest at its spot on the map) offers that choice only that often. It is rolled the
     first time the object is looked at and kept in the world's changes (saved, and shared with the other players in a multiplayer world), so
     walking away and coming back offers the same choices. An encounter that is not about an object on the map rolls once per visit. */
  /* `offerGroup: { id, variant, weights }` on decisions: this object is ONE of the group's variants, picked once (by `weights`, { variant: weight },
     a variant no decision has meaning "none of them") and kept, and only the decisions of that variant are offered, in every stage of the
     encounter. One carriage has a dead man whose ring will not come off, another one whose ring slips free, another no dead man at all. */
  _groupOf(g) {
    return this._kept(`group:${g.id}`, () => {
      const entries = Object.entries(g.weights || {});
      const total = entries.reduce((s, [, w]) => s + w, 0);
      let r = withoutSeed(() => Math.random()) * total;
      for (const [v, w] of entries) { r -= w; if (r <= 0) return v; }
      return entries.length ? entries[entries.length - 1][0] : null;
    });
  }
  _isOffered(decision, index) {
    // `unlessKept` / `ifKept`: a choice gone (or only there) once this object remembers something (`failureKeeps`: the ring that would not come off)
    if (decision.unlessKept && this._keptFlag(decision.unlessKept)) return false;
    if (decision.ifKept && !this._keptFlag(decision.ifKept)) return false;
    if (decision.offerGroup && this._groupOf(decision.offerGroup) !== decision.offerGroup.variant) return false;
    if (decision.offerChance === undefined || decision.offerChance >= 1) return true;
    return this._kept(`${this.model.currentStageId}#${index}`, () => withoutSeed(() => Math.random()) < decision.offerChance);
  }
  /* A roll this object keeps: made the first time, then the same every visit (the world's changes: saved, and the same for every player). An
     encounter that is not about an object on the map rolls once per visit. */
  _kept(slot, roll) {
    const kept = this._keptSlots();
    if (kept[slot] === undefined) { this._keep(slot, roll()); return this._keptSlots()[slot]; }
    return kept[slot];
  }
  /* Where this object's kept rolls live: the world's changes for an object on the map (an encounter played after its fight, `keepAs`, shares
     its object's: the carriage after the herd is the same carriage), else this visit's model. */
  _keptKey() {
    const ctx = (this.model && this.model.context) || {};
    if (ctx.col === undefined || ctx.row === undefined) return null;
    const where = gameState.world.isInterior && gameState.world.interiorId ? `INT_${gameState.world.interiorId}_` : '';
    const def = encounterDefinitions[this._encounterId];
    return `choices:${(def && def.keepAs) || this._encounterId}:${where}${ctx.col},${ctx.row}`;
  }
  _keptSlots() {
    const key = this._keptKey();
    if (!key) return (this.model.offered ||= {});
    const changes = gameState.world.changes || {};
    return changes[key] && typeof changes[key] === 'object' ? changes[key] : {};
  }
  _keep(slot, value) {
    const key = this._keptKey();
    if (!key) { (this.model.offered ||= {})[slot] = value; return; }
    const changes = gameState.world.changes || (gameState.world.changes = {});
    const next = { ...this._keptSlots(), [slot]: value };
    changes[key] = next;
    if (worldSync.onLocalChange) worldSync.onLocalChange(key, next);   // the same choices for every player at this chest
  }
  /** Something this object remembers (a decision's `failureKeeps`), read without rolling. */
  _keptFlag(id) { return !!this._keptSlots()[`flag:${id}`]; }

  // ================================================================ SHARED ENCOUNTERS (a party of players)
  /** The leader: tell the party what can be chosen now, and settle the vote when it is time. The choices are sent again every
   *  OPTS_RESEND seconds while they are up: a member whose screen was still fading in when the first copy came would never see them. */
  _leaderTick(dt) {
    const mp = this.mp;
    if (!this.model) return;
    if (multiplayerSocial.catchingUp) return;   // back after a drop, catching up: another player may lead by now
    // players let in, between choices (admitPlayer)
    if (mp.admits.length && this.actionPhase === 'none') for (const a of mp.admits.splice(0)) this._admitNow(a);
    if (!this.mp) return;
    if (this.actionPhase === 'none' && this._leaderReplacesFallen()) return;
    const key = `${mp.step}:${this.model.currentStageId}`;
    mp.optsAge = (mp.optsAge || 0) + dt;
    if (this.actionPhase === 'none' && (mp.optsSentKey !== key || mp.optsAge >= OPTS_RESEND)) {
      mp.optsSentKey = key;
      mp.optsAge = 0;
      const raw = this.model.getAvailableDecisions() || [];
      const allowed = this._getValidDecisions().filter(d => !LEADER_OWN.has(d.type)).map(d => raw.indexOf(d)).filter(i => i >= 0);
      multiplayerSocial.sendEncounter(mp, { k: 'enc_opts', step: mp.step, stage: this.model.currentStageId, allowed });
      if (mp.votes.size) multiplayerSocial.sendEncounter(mp, { k: 'enc_tally', step: mp.step, tally: mp.tally });
    }
    if (mp.votes.size > 0) {
      mp.voteTimer += dt;
      if (mp.voteTimer >= VOTE_SECONDS || mp.votes.size >= multiplayerSocial.partyHere(mp.players).length) this._settleVote();
    }
  }

  /** The roll for a skill check: in a shared encounter the leader's (sent with the choice, _settleVote), on every screen alike. */
  _takeRoll(decision) {
    if (this.mp && this.sharedRoll) { const r = { ...this.sharedRoll }; this.sharedRoll = null; return r; }
    return EncounterLogic.calculateRoll(decision);
  }

  _castVote(rawIndex) {
    const mp = this.mp;
    mp.myVote = rawIndex;
    if (mp.isLeader) this._onVote({ eid: mp.eid, step: mp.step, raw: rawIndex, from: mp.me });
    else multiplayerSocial.sendEncounter(mp, { k: 'enc_vote', step: mp.step, raw: rawIndex }, mp.leader);
  }

  _onVote(d) {
    const mp = this.mp;
    if (!mp || !mp.isLeader || d.eid !== mp.eid || d.step !== mp.step) return;
    mp.votes.set(d.from, d.raw);
    mp.tally = this._tallyOf(mp.votes);
    multiplayerSocial.sendEncounter(mp, { k: 'enc_tally', step: mp.step, tally: mp.tally });
  }

  _tallyOf(votes) {
    const t = {};
    for (const [who, raw] of votes) (t[raw] ??= []).push(multiplayerSocial.nameOf(who));
    return t;
  }

  _settleVote() {
    const mp = this.mp;
    const counts = new Map();
    // (a vote for someone who has fallen since does not count)
    for (const [who, raw] of [...mp.votes]) if (typeof raw === 'string' && raw.startsWith('sw:') && !(mp.lineup[parseInt(raw.slice(3), 10)]?.entity.hp > 0)) mp.votes.delete(who);
    if (!mp.votes.size) { mp.voteTimer = 0; return; }
    for (const raw of mp.votes.values()) counts.set(raw, (counts.get(raw) || 0) + 1);
    const best = Math.max(...counts.values());
    const tied = [...counts].filter(([, n]) => n === best).map(([raw]) => raw);
    const mine = mp.votes.get(mp.me);
    const raw = tied.includes(mine) ? mine : tied.map(String).sort()[0];   // a tie goes the leader's way
    const who = EncounterLogic.rollerEntity();
    const roller = who ? { ...who.attributes } : null;
    // the leader rolls, once, for the whole party: the same d20, modifier and total on every screen (each player's own difficulty setting
    // would give their own modifier), and a fresh seed for what follows (the outcome, loot, who gets which item), so a stray draw on one
    // screen in an earlier step can never send the screens different ways
    const decision = typeof raw === 'number' ? (this.model.getAvailableDecisions() || [])[raw] : null;
    const prevRoller = EncounterLogic.shared.roller;
    EncounterLogic.shared.roller = roller;
    const rollData = decision && decision.type === 'skill_check' ? withoutSeed(() => EncounterLogic.calculateRoll(decision)) : null;
    EncounterLogic.shared.roller = prevRoller;
    const seed = (Math.random() * 0xffffffff) >>> 0;
    const go = { k: 'enc_go', step: mp.step, raw, roller, rollData, seed };
    multiplayerSocial.sendEncounter(mp, go);
    this._onGo({ ...go, eid: mp.eid });
  }

  /** Everyone: play the choice the party made. */
  _onGo(d) {
    const mp = this.mp;
    if (!mp || d.eid !== mp.eid || d.step !== mp.step || !this.model) return;
    mp.step++;
    mp.votes.clear(); mp.voteTimer = 0; mp.myVote = null; mp.tally = {};
    EncounterLogic.shared.roller = d.roller || null;
    if (d.seed !== undefined) seedRandom(d.seed);
    this.sharedRoll = d.rollData || null;
    // everyone in the line-up is down
    if (d.raw === 'lost') { this._allLost = true; this._startDefeat(); return; }
    // the party chose someone else to step forward (or the one who did has fallen: `fell`): the same stage, with them
    if (typeof d.raw === 'string' && d.raw.startsWith('sw:')) {
      this._triggerImageTransition();
      this._setActive(parseInt(d.raw.slice(3), 10));
      this.selectedIndex = 0;
      if (d.fell) multiplayerSocial._say(`${d.fell} has fallen! ${EncounterLogic.rollerEntity()?.name || 'Another'} steps up.`);
      else this.playConfirmSound();
      return;
    }
    const decision = (this.model.getAvailableDecisions() || [])[d.raw];
    if (!decision) return;
    this.playConfirmSound();
    if (decision.type === 'open_shop') { this._openShop(decision); return; }   // every player shops for themselves
    this.beginActionSequence(decision);
  }

  /* The shared part of start(): the dice, the players and their line-up. `mp.step` / `mp.active`: a player let in while it plays. */
  _setupShared(mp) {
    this.mp = { ...mp, step: mp.step || 0, votes: new Map(), voteTimer: 0, myVote: null, tally: {}, opts: null, optsSentKey: null, admits: [] };
    seedRandom(mp.seed);
    EncounterLogic.shared = { players: mp.players, me: mp.me, isLeader: !!mp.isLeader, roller: null, active: null };
    multiplayerSocial.encounterPlayers = mp.players;   // while it lasts, a fight out of it is theirs (nearbyParty)
    // the party's line-up (every player's first characters, as for a fight): any of them can be the one the encounter is about
    this.mp.lineup = (mp.lineup || []).map(e => ({ owner: e.owner, idx: e.idx, data: e.data, entity: e.owner === mp.me ? gameState.party.members[e.idx] : hydrateEntity(e.data) }))
      .filter(e => e.entity);
    EncounterLogic.shared.lineupSize = this.mp.lineup.length;
    EncounterLogic.shared.lineupLiving = () => (this.mp?.lineup || []).filter(e => e.entity.hp > 0).length;
    EncounterLogic.onSharedTime = (minutes, players) => multiplayerSession.sharedTimePassed(minutes, players);
    this._setActive(Math.min(mp.active || 0, Math.max(0, this.mp.lineup.length - 1)));
    // a player who was busy elsewhere may have said so before this screen opened (the leader's opens after a transition)
    for (const id of [...multiplayerSocial.declined]) this._dropPlayer(id);
  }

  /** An encounter of my own that a player of my party walked up to and asked to join (multiplayerSocial._onJoinRequest): it becomes a
   *  shared one that I lead, between choices. False when it cannot (in the middle of a choice, or over). */
  makeShared() {
    if (this.mp || !this.model || this.actionPhase !== 'none' || !multiplayerSocial.me) return false;
    const me = multiplayerSocial.me;
    const lineup = gameState.party.members.map((m, idx) => ({ m, idx })).filter(e => e.m && e.m.hp > 0).slice(0, 3)
      .map(e => ({ owner: me, idx: e.idx, data: serializeEntity(e.m) }));
    if (!lineup.length) return false;
    multiplayerSocial.declined.clear();
    this._setupShared({ eid: Math.random().toString(36).slice(2, 10), seed: (Math.random() * 0xffffffff) >>> 0, players: [me], leader: me, lineup,
      me, isLeader: true, encounterId: this._encounterId, context: this.model.context, bgm: null });
    return true;
  }

  /** The leader: a player is let in (multiplayerSocial: asked and said yes, or the prologue's `open` door). Done between choices (_leaderTick),
   *  so they open on the stage everyone is on, at the step the next choice will be. */
  admitPlayer(id, members, jid) {
    const mp = this.mp;
    if (!mp || !mp.isLeader || !id || id === mp.me) return;
    mp.admits.push({ id, members, jid });
  }

  _admitNow(a) {
    const mp = this.mp;
    // (someone back after a drop may still have the character it is about in the line-up: not twice)
    const entries = mp.players.includes(a.id) ? [] : multiplayerSocial.joinEntries(a.id, a.members).filter(e => !mp.lineup.some(x => x.owner === e.owner && x.idx === e.idx));
    if (!mp.players.includes(a.id)) {
      // the others first (the newcomer is told everything below): one more player, and their characters at the back of the line-up
      multiplayerSocial.sendEncounter(mp, { k: 'enc_add', id: a.id, entries });
      this._addPlayer(a.id, entries);
    }
    multiplayerSocial.declined.delete(a.id);
    const lineup = mp.lineup.map(e => ({ owner: e.owner, idx: e.idx, data: serializeEntity(e.entity) }));   // (as they are now, not as they came in)
    multiplayerSocial._send({ k: 'enc_join', jid: a.jid, encounterId: this._encounterId, context: this.model.context || {}, bgm: mp.bgm || null,
      mp: { eid: mp.eid, seed: mp.seed, players: mp.players, leader: mp.me, lineup, stage: this.model.currentStageId, step: mp.step, active: mp.active, open: !!mp.open } }, a.id);
    mp.optsSentKey = null;   // the choices go out again, to them too
    multiplayerSocial._say(`${multiplayerSocial.nameOf(a.id)} joins the encounter.`);
  }

  /** One more player in this shared encounter, with their characters at the back of the line-up (every screen, from the leader's enc_add). */
  _addPlayer(id, entries) {
    const mp = this.mp;
    if (!mp || mp.players.includes(id)) return;
    mp.players = [...mp.players, id];
    if (EncounterLogic.shared) EncounterLogic.shared.players = mp.players;
    multiplayerSocial.encounterPlayers = mp.players;
    multiplayerSocial.declined.delete(id);
    for (const e of entries || []) {
      if (!e || typeof e.idx !== 'number') continue;
      const entity = e.owner === mp.me ? gameState.party.members[e.idx] : hydrateEntity(e.data);
      if (entity) mp.lineup.push({ owner: e.owner, idx: e.idx, data: e.data, entity });
    }
    if (EncounterLogic.shared) EncounterLogic.shared.lineupSize = mp.lineup.length;
  }

  _onRemote(d) {
    const mp = this.mp;
    if (!mp || !d || d.eid !== mp.eid) return;
    // only its leader moves it on (one who dropped out and is back may still think it is them)
    if ((d.k === 'enc_go' || d.k === 'enc_opts' || d.k === 'enc_tally') && d.from !== mp.leader) return;
    if (d.k === 'enc_add') { if (d.from === mp.leader && typeof d.id === 'string' && d.id !== mp.me) { this._addPlayer(d.id, Array.isArray(d.entries) ? d.entries : []); multiplayerSocial._say(`${multiplayerSocial.nameOf(d.id)} joins the encounter.`); } return; }
    if (d.k === 'enc_decline') this._dropPlayer(d.from);
    else if (d.k === 'enc_hp') this._onHealth(d);
    else if (d.k === 'enc_vote') this._onVote(d);
    else if (d.k === 'enc_go') this._onGo(d);
    else if (d.k === 'enc_tally' && d.step === mp.step) mp.tally = d.tally || {};
    else if (d.k === 'enc_opts') mp.opts = { step: d.step, stage: d.stage, allowed: d.allowed || [] };
  }

  /** A player who was busy elsewhere when this shared encounter began: out of its players and its line-up (the one stepping forward stays). */
  _dropPlayer(id) {
    const mp = this.mp;
    if (!mp || !id || id === mp.me || !mp.players.includes(id)) return;
    mp.players = mp.players.filter(p => p !== id);
    if (EncounterLogic.shared) EncounterLogic.shared.players = mp.players;
    multiplayerSocial.encounterPlayers = mp.players;
    if (mp.lineup) {
      const active = mp.lineup[mp.active];
      mp.lineup = mp.lineup.filter(e => e.owner !== id || e === active);
      mp.active = Math.max(0, mp.lineup.indexOf(active));
      if (EncounterLogic.shared) EncounterLogic.shared.lineupSize = mp.lineup.length;
    }
    mp.votes.delete(id);
    // the leader left (skipped the prologue, or dropped out): the next player in it leads from here, on every screen alike, and every
    // vote of this choice is cast again
    if (id === mp.leader) {
      mp.leader = mp.players[0];
      mp.isLeader = mp.leader === mp.me;
      if (EncounterLogic.shared) EncounterLogic.shared.isLeader = mp.isLeader;
      mp.votes.clear(); mp.voteTimer = 0; mp.myVote = null; mp.tally = {}; mp.opts = null; mp.optsSentKey = null;
      if (mp.players.length <= 1) this._leaveSharedKeepingStage();
    }
  }

  /** Back after a drop, and nobody is left in this encounter to come back to: it goes on as my own. */
  backAlone() {
    if (!this.mp) return;
    this._leaveSharedKeepingStage();
    multiplayerSocial._say('The others have moved on: you go on alone.');
  }

  /** Is the shared encounter on my screen just where `mp` (enc_join) says it is? Then nothing was missed. */
  sameAs(mp) {
    const m = this.mp;
    return !!(m && this.model && this.actionPhase === 'none' && m.eid === mp.eid && m.leader === mp.leader && m.step === mp.step && m.active === mp.active && this.model.currentStageId === mp.stage);
  }

  /** Alone in what was a shared encounter: it goes on as my own, from the stage it is on. */
  _leaveSharedKeepingStage() {
    this.lastSharedId = this.mp ? this.mp.eid : null;   // (the one who dropped may be back: multiplayerSocial._onBackRequest)
    PartyManager.ensureLivingLeader();   // (my first member may have fallen while someone else's character led)
    this.mp = null;
    multiplayerSocial.encounterPlayers = null;
    multiplayerSocial.declined.clear();   // (who left that one must not be left out of the next)
    EncounterLogic.shared = null;
    unseedRandom();
  }

  // The mouse moved onto a decision: the keyboard cursor follows it (silent; UIInteractionManager adds the hover tick)
  setFocusFromPointer(hitboxId) {
    if (!hitboxId || !hitboxId.startsWith('DECISION_')) return;
    const index = parseInt(hitboxId.replace('DECISION_', ''), 10);
    if (!isNaN(index)) this.selectedIndex = index;
  }

  // The element the keyboard cursor is on
  getKeyboardFocusId() {
    if (this.actionPhase === 'none') {
      const options = this._getValidDecisions();
      if (options && options.length > 0 && this.selectedIndex < options.length) return `DECISION_${this.selectedIndex}`;
    } else if (this.actionPhase === 'wait_for_roll') {
      return 'BTN_ROLL';
    }
    return null;
  }

  // ---------------------------------------------------------------------------------------------------------------------
  // PACING AND SKIPPING (see ui/narration.js)
  // ---------------------------------------------------------------------------------------------------------------------

  /** The text on screen now (a typed result message while one is playing, otherwise the stage text). */
  _currentText() {
    return this.actionPhase === 'message' ? this.actionMessage : this.lastText;
  }

  /** How many choices the stage shows. */
  _decisionCount() {
    return this.actionPhase === 'none' ? this._getValidDecisions().length : 0;
  }

  /** A line after a choice, or a reward line, that has finished appearing and now waits for its "Continue." button (not in a shared encounter). */
  _continueReady() {
    if (this.mp || !this.model) return false;
    if (this.actionPhase !== 'message' && this.actionPhase !== 'reward_delay') return false;
    return decisionAlpha(this.textTimer, 0) >= NARRATION.DECISION_READY;
  }

  /** When (on the textTimer) the first of the stage's choices begins to appear: with its first word. After the list of what was earned, which has their
   *  place: when that closes. On a scene with a map of its own (the prologue), what is acted out first is watched to its end, and heard. */
  _choicesFrom() {
    if (this.actionPhase !== 'none') return NARRATION.TEXT_START;
    if (this._choicesAt && this._choicesAt.key === `${this.model.instanceId}:${this.model.currentStageId}`) return this._choicesAt.from;
    const stage = this.model.getCurrentStage && this.model.getCurrentStage();
    if (!this.map && stage && stage.scene && stage.scene.hold) return textEndTimer(this._currentText()) + NARRATION.DWELL;
    return NARRATION.TEXT_START;
  }

  /** Is the list of what the choice earned up? It comes with the stage's words, where its choices will be (at the encounter's end the words are there already). */
  _gainsReady() {
    if (this.actionPhase !== 'gains' || !this.gains) return false;
    if (this.gainsEnd) return true;
    const scene = (this.model.getCurrentStage() || {}).scene, on = !this._sceneKey || this._sceneKey === `${this.model.instanceId}:${this.model.currentStageId}`;
    if (scene && (!on || this.sceneTime < (scene.hold || 0))) return false;      // what is acted out first
    if (!this._currentText() && scene) return true;                             // (and nobody says a word)
    return !!this.lastText && this.textTimer >= NARRATION.TEXT_START;
  }

  /** Shows what the choice earned, if anything: then the encounter goes on where it is, or ends (`end`: { payload, tempering }). */
  _openGains(end = null) {
    if (!this.gains) {
      if (end) this._finishEncounter(end);
      return;
    }
    this.gainsEnd = end;
    this.gainsAge = 0;
    this.actionPhase = 'gains';
  }

  _dismissGains() {
    const end = this.gainsEnd;
    this.gains = null;
    this.gainsEnd = null;
    this.inputCooldown = 0.3;
    if (end) { this._finishEncounter(end); return; }
    // the stage's words stay, or go on, and its choices come up now
    this.actionPhase = 'none';
    this.skipMessageAnimation = false;
    this._choicesAt = { key: `${this.model.instanceId}:${this.model.currentStageId}`, from: Math.max(NARRATION.TEXT_START, this.textTimer) };
  }

  /* The player's press while the bar is due or up. True: it was for the bar. */
  _pressGains() {
    if (this.actionPhase !== 'gains') return false;
    if (!this._gainsReady()) this.hintPulse = 1;      // the words have not begun, or something is acted out: only a hold hurries them
    else if (this.gainsAge >= REWARDS_MIN_SECONDS) { this.playConfirmSound(); this._dismissGains(); }
    return true;
  }

  _finishEncounter({ payload, tempering }) {
    this.endEncounter(payload);
    // Codey's whetstone opens once the conversation is over (each player works their own bag and pays their own fee)
    if (tempering) events.emit('OPEN_WORKSHOP', { station: 'tempering', title: "Codey's Whetstone" });
  }

  _pressContinue() {
    this.playConfirmSound();
    this.inputCooldown = 0.3;
    this._continuePressed = true;
  }

  /** Is choice `index` visible enough to be picked? (The renderer fades them in one after another.) */
  _decisionReady(index) {
    if (this.actionPhase !== 'none' || !this.model) return false;
    if (this.map && ((this.model.getCurrentStage() || {}).scene || {}).auto) return false;   // (it goes on by itself)
    if (this.skipMessageAnimation) return true;
    if (!this.hasDoneIntro) return false;
    return decisionAlpha(this.textTimer, index, this._choicesFrom()) >= NARRATION.DECISION_READY;
  }

  /** Is there something on screen that is still being revealed (and so can be skipped by holding)? */
  _isSkippable() {
    if (!this.model) return false;
    if (this._sceneHolds()) return !!this.map;      // what is acted out on the map can be hurried like any words (the prologue has a way out of its own)
    if (!this.hasDoneIntro) return true;
    switch (this.actionPhase) {
      case 'message': case 'reward_delay': case 'rolling': case 'hold_base': case 'apply_mod': case 'result': case 'ending_delay':
        return true;   // (a told line waits for its "Continue.", which a hold also presses)
      case 'gains':
        return !this._gainsReady();
      case 'none':
        if (this.skipMessageAnimation) return false;
        return this.textTimer < decisionsDoneTimer(this._currentText(), this._decisionCount(), this._choicesFrom());
      default:
        return false;
    }
  }

  /** Is the skip control down? The left button (pressed on the canvas), Enter or Space. */
  _skipControlDown() {
    const input = this.input;
    if (!input) return false;
    if (this._onPrologueButton()) return false;      // a press on the prologue's own button is not a press on the text
    const keys = input.heldKeys;
    return !!(input.isMouseDown || (keys && (keys.has('Enter') || keys.has('NumpadEnter') || keys.has('Space'))));
  }

  /** Is this the opening prologue? It can be skipped altogether (hold the button, or Escape). */
  _isPrologue() {
    return !!this.model && this._encounterId === 'prologue' && this.actionPhase !== 'ending';
  }

  _onPrologueButton() {
    return this._isPrologue() && this.getFocusId() === 'BTN_SKIP_PROLOGUE';
  }

  /** Holding the "skip the prologue" button (or Escape) for PROLOGUE_HOLD seconds ends the encounter at once, as its last stage would. */
  _updatePrologueHold(dt) {
    if (this.prologueHint > 0) this.prologueHint = Math.max(0, this.prologueHint - dt * 1.6);
    if (!this._isPrologue()) { this.prologueHold = 0; return; }
    const input = this.input;
    const keys = input && input.heldKeys;
    const down = !!(input && ((input.isMouseDown && this._onPrologueButton()) || (keys && keys.has('Escape'))));
    if (!down) { this.prologueHold = 0; return; }
    this.prologueHold += dt;
    if (this.prologueHold >= PROLOGUE_HOLD) {
      this.prologueHold = 0;
      // a shared prologue goes on without me (the next player leads it if I did: _dropPlayer on their screens)
      if (this.mp) multiplayerSocial.sendEncounter(this.mp, { k: 'enc_decline' });
      this._swallowClick = true;
      this._swallowTimer = 0;
      this.endEncounter(null);
    }
  }

  _updateHold(dt) {
    if (this.hintPulse > 0) this.hintPulse = Math.max(0, this.hintPulse - dt * 1.6);
    const down = this._skipControlDown();

    if (down && !this._wasDown) {          // a fresh press
      this._holdArmed = this._isSkippable() && this.inputCooldown <= 0;
      this.holdTimer = 0;
    }
    if (down && this._holdArmed && this._isSkippable()) {
      this.holdTimer += dt;
      if (this.holdTimer >= NARRATION.HOLD_TO_SKIP) {
        this._skipAhead();
        this.holdTimer = 0;
        this._holdArmed = false;
        this._swallowClick = true;         // the release of this hold is not a click on a choice
        this._swallowTimer = 0;
        this.inputCooldown = 0.2;
      }
    } else if (!down) {
      this.holdTimer = 0;
      this._holdArmed = false;
    } else if (!this._isSkippable()) {
      this.holdTimer = 0;
    }
    this._wasDown = down;

    // A hold that ended outside the canvas never produces a click; do not swallow some later, real one
    if (this._swallowClick && !down) {
      this._swallowTimer += dt;
      if (this._swallowTimer > 0.35) this._swallowClick = false;
    }
  }

  /** What a completed hold does: the first one finishes the words, the next one brings the choices / the story on. */
  _skipAhead() {
    const text = this._currentText();
    const end = textEndTimer(text);

    // acted out on the map: the first hold ends the talking, the next one the acting
    if (this.map && this.actionPhase === 'none' && (this._sceneHolds() || ((this.model.getCurrentStage() || {}).scene || {}).auto)) {
      this.hasDoneIntro = true; this._hushVoice();
      if (text && this.textTimer < end) { this.textTimer = end; return; }
      this._endScene();
    }
    if (!this.hasDoneIntro && this.textTimer < NARRATION.TEXT_START) {
      this.textTimer = NARRATION.TEXT_START;      // straight into the first words
      this.hasDoneIntro = true;
      return;
    }
    if ((this.actionPhase === 'message' || this.actionPhase === 'none' || this.actionPhase === 'reward_delay' || this.actionPhase === 'gains') && this.textTimer < end) {
      this.textTimer = end;                        // the words are all there; the story waits for the player to read them
      this._hushVoice();                           // and nobody goes on saying what is already read
      return;
    }
    this.skipMessageAnimation = true;
    this._hushVoice();
    if (this.actionPhase === 'none') this.textTimer = decisionsDoneTimer(text, this._decisionCount(), this._choicesFrom());
    else this.textTimer = end + actionPadding(text);
  }

  onClick(hitboxId) {
    if (hitboxId === 'BTN_SKIP_PROLOGUE') { this.claimSfx(); this.prologueHint = 1; return; }     // a click on it only reminds: skipping takes a hold
    // In an encounter a click either does something that makes its own sound or does nothing at all (silent), so
    // UIInteractionManager must not add a second one, not even when the click is ignored.
    this.claimSfx();
    if (!this.model) return;
    if (this._swallowClick) { this._swallowClick = false; return; }   // the release that ends a hold-to-skip
    if (this.inputCooldown > 0) return;
    if (this._pressGains()) return;      // (anywhere on the screen)

    if (this.actionPhase === 'wait_for_roll') {
      if (hitboxId === 'BTN_ROLL') {
        this.playConfirmSound();
        this.inputCooldown = 0.15;
        this.triggerRoll();
      }
      return;
    }

    if (hitboxId === 'DECISION_0' && this._continueReady()) { this._pressContinue(); return; }

    if (this.actionPhase === 'none' && hitboxId && hitboxId.startsWith('DECISION_')) {
      const index = parseInt(hitboxId.replace('DECISION_', ''), 10);
      if (!isNaN(index) && this._decisionReady(index)) {
        this.selectedIndex = index;
        this.inputCooldown = 0.4;
        this.executeSelectedDecision();
        return;
      }
    }

    // A click on text that is still appearing (or on a choice that has not appeared yet) hurries it along
    if (this._isSkippable()) this.hintPulse = 1;      // a click never skips: only a hold does
  }

  onRightClick(hitboxId) {
    if (this.scrollManager.isDragging) {
      this.scrollManager.handleDragEnd();
      this.playCancelSound();
      return;
    }
    return false; // nothing to go back to
  }

  onDragStart(hitboxId) {
    if (hitboxId === 'SCROLL_THUMB_DECISIONS' || hitboxId === 'SCROLL_THUMB_TEXT') {
      this.scrollManager.handleDragStart(hitboxId, this.mouse.y);
    }
  }

  onDragMove(x, y) {
    if (this.scrollManager.isDragging) this.scrollManager.handleDragMove(y);
  }

  onDrop(sourceHitboxId, targetHitboxId) {
    if (this.scrollManager.isDragging) this.scrollManager.handleDragEnd();
  }

  handleScroll(delta) {
    this.scrollManager.handleScrollWheel(this.mouse.x, this.mouse.y, delta * 40);
  }

  handleKeyDown(keyCode, e) {
    const intent = this.resolveIntent(keyCode, e); // also hands control to the keyboard
    if (!this.model) return;
    if (this.inputCooldown > 0) return;

    if (this.actionPhase === 'wait_for_roll') {
      if (intent === 'CONFIRM') {
        this.playConfirmSound();
        this.inputCooldown = 0.15;
        this.triggerRoll();
      }
      return;
    }

    if (this.actionPhase === 'gains') {
      if ((intent === 'CONFIRM' || intent === 'CANCEL') && !(e && e.repeat)) this._pressGains();
      return;
    }

    if (this.actionPhase !== 'none') {
      if (intent === 'CONFIRM') {
        if (e && e.repeat) return;                                           // a held key is the hold-to-skip, handled in update()
        if (this._continueReady()) { this._pressContinue(); return; }
        if (this._isSkippable()) this.hintPulse = 1;
      }
      return;
    }

    const options = this._getValidDecisions();
    if (!options || options.length === 0) {
      if (intent === 'CONFIRM' && !(e && e.repeat) && this._isSkippable()) this.hintPulse = 1;
      return;
    }

    if (intent === 'CANCEL') {
      // Nothing to back out of: only let go of a dragged scrollbar
      if (this.scrollManager.isDragging) {
        this.scrollManager.handleDragEnd();
        this.playCancelSound();
      }
      return;
    }

    // Until the first choice has appeared there is nothing to move through or pick
    if (!this._decisionReady(0)) {
      if (intent === 'CONFIRM' && !(e && e.repeat) && this._isSkippable()) this.hintPulse = 1;
      return;
    }

    const prevIndex = this.selectedIndex;
    if (intent === 'UP') {
      this.selectedIndex = (this.selectedIndex - 1 + options.length) % options.length;
      if (this.selectedIndex !== prevIndex) this.playNavSound();
    } else if (intent === 'DOWN') {
      this.selectedIndex = (this.selectedIndex + 1) % options.length;
      if (this.selectedIndex !== prevIndex) this.playNavSound();
    } else if (intent === 'CONFIRM') {
      if (!this._decisionReady(this.selectedIndex)) { this.hintPulse = 1; return; }
      this.inputCooldown = 0.4;
      this.executeSelectedDecision(); // plays the confirm sound
    }
  }

  executeSelectedDecision() {
    if (this.actionPhase === 'ending' || this.pendingDecision !== null) return;
    const options = this._getValidDecisions();
    if (!options || options.length === 0) return;
    
    this.playConfirmSound();
    const selectedDecision = options[this.selectedIndex];

    // a shared encounter: every choice is a vote; switching is a vote for one of the line-up's characters
    if (this.mp) {
      if (selectedDecision.type === 'switch_character') this._pickFromLineup();
      else this._castVote((this.model.getAvailableDecisions() || []).indexOf(selectedDecision));
      return;
    }
    
    if (selectedDecision.type === 'switch_character') {
      this.inputCooldown = 0.5;
      events.emit('CHANGE_SCENE', {
        scene: 'party',
        data: {
          mode: 'ENCOUNTER_SELECT',
          activeIndices: [0],
          callback: (chosenIndex) => {
            if (chosenIndex !== null && gameState.party.members[chosenIndex]?.hp > 0) {   // (never one who has fallen)
              this._triggerImageTransition();
              const party = gameState.party.members;
              const selectedMember = party.splice(chosenIndex, 1)[0];
              party.unshift(selectedMember);
              this.selectedIndex = 0;
            }
          }
        }
      });
    }
    else if (selectedDecision.type === 'open_shop') {
      this._openShop(selectedDecision);
    } else {
      this.beginActionSequence(selectedDecision);
    }
  }

  /** A trader's wares (an open_shop decision). In a shared encounter every player opens their own shop when the party chooses it; a
   *  rolled stock is rolled on each screen, off the shared dice. */
  _openShop(selectedDecision) {
    {
      this.inputCooldown = 0.5;
      // a covenant's face (decision.covenant): what it sells, and how much, hangs on the rank of the character who asks (story/covenants.js)
      let finalWares = selectedDecision.covenant ? Covenants.waresFor(selectedDecision.covenant, ActSystem.getAct(), EncounterLogic.rollerEntity()) : (selectedDecision.wares || []);
      // a trader whose stock grows with the acts (decision.actStock: items/actStock.js): more things, and better, the further the story has gone
      // (on top of its fixed wares, which the roll never repeats)
      if (selectedDecision.actStock) {
        const fixed = finalWares.map(w => w.id);
        finalWares = [...finalWares, ...withoutSeed(() => rollActStock(selectedDecision.actStock, ActSystem.getAct(), Math.random, fixed))];
      }
      if (selectedDecision.lootTableId) {
        const rolls = selectedDecision.rolls || 5;
        const lootModel = withoutSeed(() => LootTableFactory.generateLoot(selectedDecision.lootTableId, rolls));   // off the shared dice
        if (lootModel.hasItems()) {
          const dynamicWares = lootModel.items.map(item => ({ id: item.id, qty: item.qty }));
          finalWares = [...finalWares, ...dynamicWares];
        }
      }
      events.emit('OPEN_SHOP', {
        shopId: selectedDecision.shopId,
        shopName: selectedDecision.shopName,
        wares: finalWares,
        returnScene: 'encounter',
        encounterInstanceId: this.model.instanceId,
        callback: () => {
          this.inputCooldown = 0.5;
          this.updateBGM();
        }
      });
    }
  }

  triggerRoll() {
    this._hushVoice();   // nobody speaks over the dice (the stage's words, or the choice's, were still being read)
    // a fresh roll always plays out: a skip left over from holding through the stage's words (or, in a shared encounter, from waiting on the
    // others' votes) must not land the dice at once. Holding during the roll still skips it.
    this.skipMessageAnimation = false;
    this._holdArmed = false;
    this.actionPhase = 'rolling';
    this.rollTicks = EncounterLogic.rollTickSchedule();
    this.rollTickIndex = 0;
    this.rollElapsed = 0;
    events.emit('PLAY_SFX', { id: 'dice_throw', volume: 0.8 });
  }

  beginActionSequence(decision) {
    if (!decision) return;
    // chosen while its people are still at it: what they were about to do is done, and what comes of it has come
    if (this.map && this._sceneHolds()) this._endScene();
    if (this.map && this._entry && this._entry.at) this._applyEntry();
    this.pendingDecision = decision;
    this._hushVoice();   // the choice is made: the words before it are over
    
    const decisionBgm = decision.bgm || (decision.outcomes && decision.outcomes[0] && decision.outcomes[0].bgm);
    if (decisionBgm) {
      events.emit('PLAY_MUSIC', { id: EncounterLogic.resolveBattleBgm(decisionBgm, this.worldManager), fadeTime: 0.5 });
    }
    
    if (decision.image) {
      this._triggerImageTransition(0.4);
      if (this.model && this.model.getImage) {
        this.model._originalGetImage = this.model.getImage;
        const currentImage = this.model._originalGetImage.call(this.model);
        const baseSheet = currentImage ? currentImage.sheet : this.model.imageSheet;
        this.model.getImage = () => {
          return { sheet: decision.image.sheet || baseSheet, col: decision.image.col, row: decision.image.row };
        };
      }
    }
    
    if (decision.type !== 'skill_check') {
      this.executeLogic();
    }
    
    const actorName = EncounterLogic.rollerEntity()?.name || "The party";
    if (decision.customActionText) {
      this.actionPhase = 'message';
      this.selectedIndex = 0;   // its "Continue." is the only button
      this.textTimer = STAGE_START_TIMER;
      this.hasDoneIntro = true;
      this.skipMessageAnimation = false;
      this.actionMessage = this._shown(this._fillNames(decision.customActionText, actorName));
      this.lastText = this.actionMessage;
      this._speak(this.actionMessage);   // the line the choice says is read aloud too
    } else {
      if (decision.type === 'skill_check') {
        // no narration before a roll (the player just chose it): the stage's own words stay on screen, already told, under the dice.
        // (Not skipMessageAnimation: the dice read that flag too, and would skip their roll.)
        this.actionMessage = this.lastText;
        this.textTimer = Math.max(this.textTimer, textEndTimer(this.lastText));
        this.rollData = this._takeRoll(this.pendingDecision);
        this.actionPhase = 'wait_for_roll';
      } else {
        this.applySceneChanges();
      }
    }
  }

  /* {name} is the leader; {betrayer} is the shackled member a betrayal encounter is about (it is in the encounter's context from the moment it starts). */
  _fillNames(text, actorName) {
    return String(text)
      .replace(/{name}/g, actorName)
      .replace(/{betrayer}/g, this.model?.context?.betrayerName || 'The shackled one');
  }

  executeLogic() {
    const decision = this.pendingDecision;
    if (!decision) return;
    
    let targetOutcomes = decision.outcomes;
    if (decision.type === 'skill_check') {
      events.emit('PLAY_SFX', { id: this.rollData.isSuccess ? 'skill_success' : 'skill_failure', volume: 0.7 });
      this.model.updateContext({
        roll_stat: decision.attribute?.toUpperCase() || "UNKNOWN",
        roll_d20: this.rollData.d20,
        roll_mod: this.rollData.mod,
        roll_total: this.rollData.total,
        roll_dc: this.rollData.dc,
        roll_result: this.rollData.isSuccess ? "SUCCESS" : "FAILED"
      });
      targetOutcomes = this.rollData.isSuccess ? decision.successOutcomes : decision.failureOutcomes;
      // a failure this object remembers: the choice that tried it is not offered again (`unlessKept`), the ring that snapped the finger
      if (!this.rollData.isSuccess && decision.failureKeeps) this._keep(`flag:${decision.failureKeeps}`, true);
    }
    
    const selectedOutcome = EncounterLogic.selectOutcome(targetOutcomes);
    // encounters give XP for a successful roll and at no other time (ExperienceSystem.rollXp: it grows with the roller's level and the DC)
    const rollXp = decision.type === 'skill_check' && this.rollData.isSuccess ? EncounterLogic.rollXpResult(this.rollData.dc) : null;
    if (selectedOutcome || rollXp) {
      let resultsArray = selectedOutcome?.results || [];
      if (rollXp) resultsArray = [rollXp, ...resultsArray];
      // A decision can carry `corruption: n` (magic used, a cruel act: positive; a kind one: negative): it applies whichever way the outcome falls
      if (decision.corruption && resultsArray) {
        resultsArray = [{ type: 'MODIFY_CORRUPTION', payload: { amount: decision.corruption, target: 'active_character' } }, ...resultsArray];
      }
      const made = abilityOfChoice(decision);   // it costs what it costs in a fight, whichever way the roll fell
      if (made) resultsArray = [{ type: 'USE_ABILITY', payload: { abilityId: made.id } }, ...resultsArray];
      // A choice with its own music (Charge the stranger: the battle music starts the moment it is picked) carries that track into the fight
      // it starts, unbroken, instead of the stage's theme coming back for the battle
      const choiceBgm = decision.bgm || (selectedOutcome && selectedOutcome.bgm);
      if (choiceBgm && choiceBgm !== 'none' && resultsArray) {
        resultsArray = resultsArray.map(r => (r.type === 'START_BATTLE' && !(r.payload && r.payload.bgm)) ? { ...r, payload: { ...(r.payload || {}), bgm: choiceBgm } } : r);
      }
      // a patrol a quest is hunting (the madmen, the desert fort, the outpost's garrison: shared/story/hunts.js) is fought to the end: no running,
      // and it leaves the map only beaten
      resultsArray = huntResults(resultsArray, this.model.context);
      // a patrol's fight always takes it off the map (world/patrols.js)
      resultsArray = patrolResults(this.model.id, resultsArray);
      let isStartingBattle = false;
      let isGameOverTriggered = false;
      
      if (resultsArray) {
        for (const r of resultsArray) {
          if (r.type === 'START_BATTLE') isStartingBattle = true;
          if (r.type === 'TRIGGER_GAME_OVER') isGameOverTriggered = true;
        }
      }
      
      // an encounter that `consumesObject` (the Aftermath): its object is gone once it is over, however it ends (left, finished or fought)
      const def = encounterDefinitions[this.model.id];
      if (def && def.consumesObject && resultsArray.some(r => r.type === 'END_ENCOUNTER' || r.type === 'START_BATTLE') && !resultsArray.some(r => r.type === 'DESTROY_OBJECT')) {
        resultsArray = [{ type: 'DESTROY_OBJECT' }, ...resultsArray];
      }
      // what the stage already did to the party as it appeared is not done twice (pressed before its moment came: it lands now)
      const entry = this._entry;
      const entryHere = entry && entry.results.length && entry.key === `${this.model.instanceId}:${this.model.currentStageId}` && !entry.consumed;
      if (entryHere) {
        this._applyEntry();
        entry.consumed = true;
        resultsArray = resultsArray.filter(r => !EncounterLogic.landsWithStage(r));   // (the stage's one outcome: entryResults took every one of these)
      }
      const logicResponse = EncounterLogic.resolveResults(resultsArray, this.model, this.worldManager, (entryHere && entry.gains) || this.gains || undefined);   // (this.gains: a shared encounter went on before I had closed it)
      if (entryHere) {
        logicResponse.messages.unshift(...entry.messages);
        if (entry.isGameOver) logicResponse.isGameOver = true;
      }
      this._shareHealth();
      this.pendingLogicResponse = { response: logicResponse, isStartingBattle, isGameOverTriggered };
    }
  }

  applySceneChanges() {
    this.actionPhase = 'none';
    this.pendingDecision = null;
    if (!this.pendingLogicResponse) return;
    
    const { response: logicResponse, isStartingBattle, isGameOverTriggered } = this.pendingLogicResponse;
    this.pendingLogicResponse = null;
    
    if (isGameOverTriggered) {
      if (this.model.currentStageId !== DEFEAT_STAGE) { this._startDefeat(logicResponse.messages); return; }
      this.actionPhase = 'ending';
      events.emit('GAME_OVER');
      return;
    }

    // everyone down: the party has lost, whatever else the choice would have led to
    const party = gameState.party.members;
    if (logicResponse.isGameOver || (!this.mp && party.length > 0 && !party.some(m => m.hp > 0))) {
      this._startDefeat(logicResponse.messages);
      return;
    }
    
    // a fight or a shop opens at once: what was earned floats up there instead
    const isElsewhere = isStartingBattle || logicResponse.isOpeningShop;
    if (isElsewhere) logicResponse.gains.toast();
    this.gains = isElsewhere ? null : logicResponse.gains.finish();
    const tempering = !!logicResponse.isOpeningTempering;

    // whoever fell is out of it: they do not lead, and choose nothing more (a shared encounter's next one is its leader's to name: _leaderReplacesFallen)
    const { fallen, next } = this.mp ? { fallen: this._newlyFallen().map(m => m.name), next: null } : this._replaceFallenLeader();
    if (fallen.length || next) {
      const who = fallen.length > 1 ? `${fallen.slice(0, -1).join(', ')} and ${fallen[fallen.length - 1]} have` : `${fallen[0]} has`;
      logicResponse.messages.unshift([fallen.length ? `${who} fallen!` : '', next ? `${next.name} steps up.` : ''].filter(Boolean).join(' '));
    }
    logicResponse.forceCharacterSwitch = !!next;
    
    if (logicResponse.isOpeningShop) {
      this.actionPhase = 'ending';
      events.emit('OPEN_SHOP', {
        shopId: logicResponse.shopId,
        wares: logicResponse.wares || [],
        returnScene: logicResponse.returnScene || 'encounter',
        encounterInstanceId: logicResponse.encounterInstanceId
      });
      return;
    }
    
    const hasMessages = logicResponse.messages.length > 0 && !isStartingBattle;

    // Mid-encounter rewards: show the gain messages on the CURRENT stage first,
    // then move on to the destination stage/model once the player has read them.
    if (hasMessages && !logicResponse.shouldEndEncounter) {
      if (logicResponse.modelChanged) {
        this.pendingSceneChange = { type: 'model', model: logicResponse.newModel };
      } else if (logicResponse.stageChanged) {
        this.pendingSceneChange = { type: 'stage', stageId: logicResponse.newStageId };
      } else {
        this.pendingSceneChange = null;
      }
      this.rewardReturnStageId = this.model.currentStageId || null;
      this.rewardsEndEncounter = false;
      this.rewardQueue = [logicResponse.messages.join('\n\n')];   // (all of it on one page)
      this.showNextReward();
      return;
    }

    if (logicResponse.modelChanged) {
      if (!logicResponse.forceCharacterSwitch) this._triggerImageTransition();
      this.model = logicResponse.newModel;
      this.selectedIndex = 0;
      this.updateBGM();
    } else if (logicResponse.stageChanged) {
      if (!logicResponse.forceCharacterSwitch) this._triggerImageTransition();
      this.model.advanceToStage(logicResponse.newStageId);
      this.selectedIndex = 0;
      this.updateBGM();
    }

    if (!hasMessages && !logicResponse.shouldEndEncounter && this.gains) {
      // the new stage tells its words from the start; what the choice earned comes up after them
      if (logicResponse.modelChanged || logicResponse.stageChanged) {
        this.lastText = "";
        this.textTimer = STAGE_START_TIMER;
        this.skipMessageAnimation = false;
      }
      this._openGains();
      return;
    }

    if (hasMessages && logicResponse.shouldEndEncounter) {
      this.rewardQueue = [logicResponse.messages.join('\n\n')];   // (all of it on one page)
      this.pendingEnd = { payload: logicResponse.endEncounterPayload, tempering };
      this.rewardsEndEncounter = true;
      this.pendingSceneChange = null;
      if (!logicResponse.forceCharacterSwitch) this._triggerImageTransition();
      this.showNextReward();
      return;
    }

    if (isStartingBattle) {
      this.actionPhase = 'ending';
    } else if (logicResponse.shouldEndEncounter) {
      this._openGains({ payload: logicResponse.endEncounterPayload, tempering });
    }
  }

  showNextReward() {
    if (!this.rewardQueue || this.rewardQueue.length === 0) {
      if (this.rewardsEndEncounter) {
        this._openGains(this.pendingEnd);
      } else {
        this._finishMidEncounterRewards();
      }
      return;
    }
    
    const nextMsg = this.rewardQueue.shift();
    this.model.stages = this.model.stages || {};
    this.model.stages["encounter_rewards_stage"] = {
      displayText: this.rewardsEndEncounter ? "Victory" : "Spoils",
      image: this.model.getImage ? this.model.getImage() : { sheet: 'bg_default_black', col: 0, row: 0 },
      text: nextMsg,
      decisions: []
    };
    this.model.advanceToStage("encounter_rewards_stage");
    this.selectedIndex = 0;
    this.actionPhase = 'reward_delay';
    // The message is told word by word, then stays up a while so it can be read 
    this.rollTimer = NARRATION.BEAT + narrationPlan(nextMsg).duration + 3.0;
    this.lastText = "";
    this.textTimer = STAGE_START_TIMER;
    this.skipMessageAnimation = false;
  }

  _finishMidEncounterRewards() {
    const change = this.pendingSceneChange;
    const returnStageId = this.rewardReturnStageId;
    this.pendingSceneChange = null;
    this.rewardReturnStageId = null;

    if (change && change.type === 'model') {
      this._triggerImageTransition();
      this.model = change.model;
    } else if (change && change.type === 'stage') {
      this._triggerImageTransition();
      this.model.advanceToStage(change.stageId);
    } else if (returnStageId) {
      // No stage change: go back to the stage the player acted from.
      this.model.advanceToStage(returnStageId);
    }

    this.selectedIndex = 0;
    this.actionPhase = 'none';
    this.lastText = "";
    this.textTimer = STAGE_START_TIMER;
    this.skipMessageAnimation = false;
    this.inputCooldown = 0.15;
    this.updateBGM();
    this._openGains();
  }

  endEncounter(payload = null) {
    this.actionPhase = 'ending';
    this._hushVoice();
    this._leaveShared();
    events.emit('CHANGE_SCENE', { scene: 'overworld', data: payload });
  }

  /* A shared encounter is over: back to the game's own dice. */
  _leaveShared() {
    if (!this.mp) return;
    this.mp = null;
    multiplayerSocial.encounterPlayers = null;
    multiplayerSocial.declined.clear();
    EncounterLogic.shared = null;
    unseedRandom();
  }

  cleanup() {
    this._hushVoice();
    this._leaveShared();
    this.model = null;
    this.pendingDecision = null;
    this.rewardQueue = [];
    this.gains = null;                // what the last choice earned, on one screen (encounterGains.js, ui/rewardsBar.js): waiting to be shown, or up
    this.gainsEnd = null;             // the encounter ends when it is closed: { payload, tempering }
    this.gainsAge = 0;                // seconds it has been up
    this.pendingSceneChange = null;
    this.rewardReturnStageId = null;
    this.rewardsEndEncounter = false;
  }

  updateBGM() {
    if (!this.model) return;
    const targetBGM = this.model.getBgm ? this.model.getBgm() : null;
    if (targetBGM === 'none') {
      events.emit('STOP_MUSIC', { fadeTime: 0.15 });      // a stage may call for silence
    } else if (targetBGM) {
      events.emit('PLAY_MUSIC', { id: EncounterLogic.resolveBattleBgm(targetBGM, this.worldManager), fadeTime: 1.0 });
    }
  }

  /* A stage that is watched (stage.scene: story/encounters/story/prologue.js, drawn by convoyScene.js) has a clock of its own: when what it shows happens, with
     its sound, and until when the choices wait for it. Its words may be "" (nobody speaks), so a new stage's words start by the stage, not by the text. */
  _openScene() {
    let stage = this.model && this.model.getCurrentStage && this.model.getCurrentStage();
    if (stage && !stage.scene && this.map) stage = { scene: PLAIN };
    const key = stage && stage.scene ? `${this.model.instanceId}:${this.model.currentStageId}` : null;
    if (key === this._sceneKey) return stage && stage.scene;
    if (key && this._sceneKey) { this.textTimer = STAGE_START_TIMER; this.skipMessageAnimation = false; this._choicesAt = null; }
    this._sceneKey = key; this.sceneTime = 0; this._cutShort = null;
    return stage && stage.scene;
  }

  _runScene(dt) {
    const scene = this._openScene(), key = this._sceneKey;
    if (!scene) return false;
    const was = this.sceneTime;
    this.sceneTime += dt;
    if (scene.sfx && was < (scene.at || 0) && this.sceneTime >= (scene.at || 0)) events.emit('PLAY_SFX', { id: scene.sfx, volume: scene.volume ?? 1.0 });
    if (this._entry && this._entry.at && this._entry.key === key && this.sceneTime >= this._entry.at) this._applyEntry();
    const holds = this._sceneHolds();
    // a screen that is only watched (scene.auto) goes on by itself, once its words are said: its one choice is taken (in a shared encounter: this player's vote)
    if (scene.auto && !holds && (!this._currentText() || this.textTimer >= textEndTimer(this._currentText())) && !this.covered && this.actionPhase === 'none' && !this.pendingDecision && this._wentOn !== this._sceneKey) {
      const only = this._getValidDecisions()[0] || this.model.getAvailableDecisions()[0];
      this._wentOn = this._sceneKey;
      if (this.mp) this._castVote((this.model.getAvailableDecisions() || []).indexOf(only)); else this.beginActionSequence(only);
    }
    return holds;
  }

  /** the people of it on the map (mapScene.js), at the stage on screen: the one who acts, then who walks with them */
  _runMap(dt) {
    const stage = this.model.getCurrentStage(), key = `${this.model.instanceId}:${this.model.currentStageId}`, first = EncounterLogic.rollerEntity(), gone = this._betrayer();
    const others = this.mp ? this._companions().map((c) => c.entity).filter((m) => m.hp > 0) : this.map.host.lineup().filter((m) => m !== first && m !== gone);
    if (key !== this.map.stageKey && stage && stage.effect === 'jolt') this.map.staging.jolt = 0.5;
    this.map.update(dt, key, stage, [first, ...others].filter(Boolean), { said: !this._currentText() || this.textTimer >= textEndTimer(this._currentText()) });
  }

  /** is somebody seen at the side of the screen: whoever speaks, or a thing looked at closely (`close`); in one with no cast of its own, whatever its stage pictures */
  _facesUp(stage) {
    if (!stage || !(stage.image || stage.left)) return false;
    if (!this.map || !this.map.staging.cast || stage.close) return true;
    return segmentsOf(this.model.id, this.model.currentStageId, stage.text || '').some((s) => s.text && s.speaker !== 'NARRATOR');
  }

  /** how much of the screen's words is said, 0..1 (convoyScene.js: a man who weakens as he laughs) */
  _share() {
    const end = textEndTimer(this._currentText());
    return Math.max(0, Math.min(1, (this.textTimer - NARRATION.TEXT_START) / Math.max(0.1, end - NARRATION.TEXT_START)));
  }

  /** What the stage on screen still has to show is over: what comes of it comes now. */
  _endScene() {
    const { scene } = this.model.getCurrentStage(), at = this._entry && this._entry.key === this._sceneKey ? this._entry.at || 0 : 0;
    this._cutShort = this._sceneKey;
    this.sceneTime = Math.max(this.sceneTime, (scene && scene.hold) || 0, at);
    this.map.staging.finish();
  }

  _sceneHolds() {
    const stage = this.model && this.model.getCurrentStage && this.model.getCurrentStage();
    if (!stage || !stage.scene || this.actionPhase !== 'none' || (this._cutShort && this._cutShort === this._sceneKey)) return false;
    // (one that goes on by itself also waits for whoever is still on the way somewhere, within reason)
    return this.sceneTime < (stage.scene.hold || 0) || (!!stage.scene.auto && !!this.map && this.sceneTime > 0 && this.map.stageKey !== null && !this.map.staging.still && this.sceneTime < (stage.scene.hold || 0) + STRAGGLE + textEndTimer(this._currentText() || ''));
  }

  /**
   * Optional sound cues of a stage (stage.sfx = a one-off sound, stage.ambience = a looping bed, 'none' stops the current one). The
   * ambience may also be set once for the whole encounter (definition.ambience), and starts with it. Both are played when the stage opens,
   * and not on the frame the scene changes, because SceneManager stops the ambience as a scene opens. A stage's sound waits for the same
   * moment as its screen effect (STAGE_START_TIMER), which is the opening of the encounter's first screen too.
   */
  _playStageCues() {
    if (!this.model || !this.model.getCurrentStage) return;
    const key = `${this.model.instanceId}:${this.model.currentStageId}`;
    const stage = this.model.getCurrentStage();
    if (!stage) return;
    if (this._cueKey !== key) {
      const firstStage = this._cueKey === null || !String(this._cueKey).startsWith(`${this.model.instanceId}:`);
      this._cueKey = key;
      this._sfxPending = true;
      // a new stage (not the reward screens, nor coming back from them to the stage they interrupted): its unavoidable harm is due
      if (this.model.currentStageId !== 'encounter_rewards_stage' && !(this._entry && this._entry.key === key)) {
        const results = EncounterLogic.entryResults(stage);
        this._entry = { key, results, at: Math.max(0, ...results.map(r => (r.payload && r.payload.at) || 0)), applied: results.length === 0, messages: [] };
      }
      const ambience = stage.ambience !== undefined ? stage.ambience : (firstStage ? this.model.ambience : undefined);
      if (ambience === 'none') events.emit('STOP_AMBIENCE', { fadeTime: stage.ambienceFade ?? 2.0 });
      else if (ambience) events.emit('PLAY_AMBIENCE', { id: ambience, fadeTime: stage.ambienceFade ?? 3.0, volume: stage.ambienceVolume ?? 1.0 });   // ambienceVolume: 0..1, a quieter bed
    }
    if (this._sfxPending && this.textTimer >= STAGE_START_TIMER) {
      this._sfxPending = false;
      if (stage.sfx) events.emit('PLAY_SFX', { id: stage.sfx, volume: stage.sfxVolume ?? 1.0 });
      if (this._entry && !this._entry.at) this._applyEntry();   // with the blast, not after the button (or at its own moment: _runScene)
    }
  }

  /* The stage's unavoidable harm (EncounterLogic.entryResults), once: the bars and status icons change now. What it says ("afflicted with burn")
     is kept and shown after the button, with what the decision earned (`gains`). */
  _applyEntry() {
    const e = this._entry;
    if (!e || e.applied || !this.model || e.key !== `${this.model.instanceId}:${this.model.currentStageId}`) return;
    e.applied = true;
    const res = EncounterLogic.resolveResults(e.results, this.model, this.worldManager);
    e.messages = res.messages || [];
    e.gains = res.gains;
    e.isGameOver = !!res.isGameOver;
    this._shareHealth();
  }

  getState() {
    const currentIntroAlpha = this.hasDoneIntro ? 1.0 : Math.max(0, Math.min(1, (this.textTimer - 0.6) / 1.8));
    // One highlight: the hovered element in mouse mode, the keyboard cursor in keyboard mode
    const virtualHoverId = this.getFocusId();
    
    const basePayload = {
      imageInfo: null,
      transition: {
        active: this.imageTransition.active,
        progress: Math.min(1.0, this.imageTransition.timer / this.imageTransition.duration),
        previousImageInfo: this.imageTransition.previousInfo,
        previousPartyMember: this.imageTransition.previousPartyMember,
        previousLeft: this.imageTransition.previousLeft || null
      },
      title: "",
      text: "",
      decisions: [],
      ui: { selectedDecisionIndex: this.selectedIndex, introAlpha: currentIntroAlpha },
      party: this._shownMembers(),
      companions: this._companions(),
      currency: gameState.party?.currency || 0,
      skipMessageAnimation: this.skipMessageAnimation,
      textTimer: this.textTimer,
      backgroundId: (this.model.getCurrentStage && this.model.getCurrentStage()?.background) || this.model.background || this.placeBackground,   // (a stage, or the whole encounter, may name its own)
      weather: this.model.weather ? { id: this.model.weather } : null,   // (drawn over the place: encounterRenderer.js)
      stageTone: (this.model.getCurrentStage && this.model.getCurrentStage()?.tone) || this.model.tone || null,
      stageEffect: ((this.actionPhase === 'none' || (this.actionPhase === 'gains' && !this.gainsEnd)) && this.model.getCurrentStage && this.model.getCurrentStage()?.effect) || null,
      hasDoneIntro: this.hasDoneIntro,
      canSkip: this._isSkippable(),
      prologueSkip: this._isPrologue() ? { progress: Math.min(1, this.prologueHold / PROLOGUE_HOLD), pulse: this.prologueHint } : null,
      holdProgress: Math.min(1, this.holdTimer / NARRATION.HOLD_TO_SKIP),
      hintPulse: this.hintPulse,
      actionPhase: this.actionPhase,
      rollTimer: this.rollTimer,
      rollSpun: this.rollTicks.length ? Math.min(this.rollElapsed / this.rollTicks[this.rollTicks.length - 1], 1) : 0,   // how far the coin's throw is, 0..1
      rollData: this.rollData,
      rollAttribute: this.pendingDecision && this.pendingDecision.attribute !== 'none' ? this.pendingDecision.attribute : null,
      mouse: this.mouse,
      hoveredElement: virtualHoverId ? { id: virtualHoverId } : null,
      isUsingKeyboard: this.inputMode === 'keyboard',
      scrollOffsets: {
        decisions: this.scrollManager.getOffset('decision_list'),
        text: this.scrollManager.getOffset('text_content')
      },
      onLayoutUpdate: (hitboxes, scrollBounds) => {
        this.updateHitboxes(hitboxes);
        if (scrollBounds) {
          if (scrollBounds.decisions) {
            this.scrollManager.registerZone('decision_list', scrollBounds.decisions);
          }
          if (scrollBounds.text) {
            this.scrollManager.registerZone('text_content', scrollBounds.text);
          }
        }
      }
    };
    
    if (!this.model) return basePayload;
    
    let displayText = this.model.getCurrentText() || "";
    let displayDecisions = this._getValidDecisions();
    let displayStageName = this.model.getStageDisplayText ? this.model.getStageDisplayText() : "Unknown Stage";
    const actorName = EncounterLogic.rollerEntity()?.name || "The party";
    
    displayText = this._shown(this._fillNames(displayText, actorName));
    displayStageName = this._fillNames(displayStageName, actorName);
    const raw = this.model.getAvailableDecisions() || [];
    displayDecisions = displayDecisions.map(decision => {
      let text = this._fillNames(decision.text, actorName);
      const way = wayOf(decision, EncounterLogic.rollerEntity());   // the ability or the item it is made with: its picture, and what it costs or how many are left
      // a shared encounter: who has voted for what
      if (this.mp) {
        const i = raw.indexOf(decision);
        const tally = this.mp.isLeader ? this._tallyOf(this.mp.votes) : this.mp.tally;
        let voters = tally[i] || [];
        // votes to switch: who wants whom
        if (decision.type === 'switch_character') for (const [key, names] of Object.entries(tally)) {
          if (!key.startsWith('sw:')) continue;
          const e = this.mp.lineup && this.mp.lineup[parseInt(key.slice(3), 10)];
          voters = voters.concat(names.map(n => `${n} > ${e ? e.entity.name : '?'}`));
        }
        if (voters && voters.length) text += `   [${voters.join(', ')}]`;
        else if (LEADER_OWN.has(decision.type) && this.mp.isLeader) text += '   (yours alone)';
      }
      return { ...decision, text, way };
    });
    
    if (this.actionPhase !== 'none' && this.actionPhase !== 'ending_delay' && this.actionPhase !== 'reward_delay' && this.actionPhase !== 'gains') {
      displayText = this.actionPhase === 'ending' || this.actionPhase === 'defeat' ? this.lastText : this.actionMessage;
      displayDecisions = [];
    }
    if (this.actionPhase === 'gains') {
      displayDecisions = [];
      if (this.gainsEnd) displayText = this.lastText;   // the last words of the encounter stay as they are
    }
    // a line after a choice, or a reward line: its own "Continue." (the renderer fades it in when the words are done, like any choice)
    if (!this.mp && (this.actionPhase === 'message' || this.actionPhase === 'reward_delay')) {
      displayDecisions = [{ text: 'Continue.' }];
    }
    
    const scene = this._openScene();
    if (scene && scene.auto && this.actionPhase === 'none') displayDecisions = [];   // (it goes on by itself: nothing to choose)
    if (this.lastText !== displayText) {
      const isFirstText = this.lastText === "";
      this.lastText = displayText;
      if (!isFirstText) {
        this.textTimer = STAGE_START_TIMER;
      }
      this._choicesAt = null;
      this.skipMessageAnimation = false;
      this._speak(displayText);
    }
    
    let currentImage = this.model.getImage ? this.model.getImage() : null;
    const leftInfo = this.model.getLeft ? this.model.getLeft() : null;   // another character in the player's place
    
    return {
      ...basePayload,
      textTimer: this.textTimer,
      skipMessageAnimation: this.skipMessageAnimation,
      scene: scene ? { ...scene, t: this.sceneTime, id: this.model.instanceId, speaks: this._facesUp(this.model.getCurrentStage()), close: !!(this.model.getCurrentStage() || {}).close, map: this.map, said: this._share() } : null,
      title: this.model.title || "Unknown Encounter",
      stageName: displayStageName,
      imageInfo: currentImage,
      leftInfo,
      speaking: leftInfo ? speakingSide(speakerOf(this.model.id, this.model.currentStageId), this.model.getCurrentText(), leftInfo, currentImage) : null,
      text: displayText,
      decisions: displayDecisions,
      choicesFrom: this._choicesFrom(),
      gains: this._gainsReady() ? this.gains : null,
      gainsAge: this.gainsAge,
      defeatAlpha: this._defeatAlpha(),
      ui: { selectedDecisionIndex: this.selectedIndex, introAlpha: currentIntroAlpha }
    };
  }
}
