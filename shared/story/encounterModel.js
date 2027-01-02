import { leftPicture } from './encounterPoses.js';
import { hostileBgm } from './hostileMusic.js';

export class EncounterModel {
    constructor(definition, context = {}, startingStageId = null) {
        this.id = definition.id;
        this.instanceId = context.instanceId || `${this.id}_${Date.now()}`;
        this.title = definition.title || "Unknown Encounter";
        this.imageSheet = definition.imageSheet || null;
        this.tone = definition.tone || null;               // a default tone for every stage (a stage's own tone wins)
        this.weather = definition.weather || null;         // a sky of its own over that place (battleWeather.js BATTLE_WEATHER id), drawn behind the words
        this.background = definition.background || null;   // the place behind every stage, wherever it is played (a stage's own background wins)
        this.ambience = definition.ambience || null;       // a looping bed that starts with the encounter (a stage's own ambience wins)
        this.bed = definition.bed || null;                 // and a second one under it (getBed)
        this.stages = definition.stages;
        this.context = context;
        // initialStage may be a function of the game's state (the Hooded Stranger: what he says first depends on the player's quests)
        this.currentStageId = startingStageId || (typeof definition.initialStage === 'function' ? definition.initialStage(context) : definition.initialStage);
    }

    getCurrentStage() {
        return this.stages[this.currentStageId];
    }

    getStageDisplayText() {
        if (!this.currentStageId) return "Unknown Stage";
        
        const stage = this.getCurrentStage();
        if (stage && stage.displayText) {
            return stage.displayText;
        }

        // Fallback layout algorithm parsing the key string directly if property is missing
        return this.currentStageId
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    getImage() {
        const stage = this.getCurrentStage();
        if (stage && stage.image) {
            return {
                sheet: stage.image.sheet || this.imageSheet || 'bg_default_black',
                col: stage.image.col || 0,
                row: stage.image.row || 0,
                x: stage.image.x,
                y: stage.image.y,
                w: stage.image.w,
                h: stage.image.h,
                size: stage.image.size   // a picture whose cells are not 128 px (the Dry Kraken's 192): EncounterRenderer reads it
            };
        }
        return { sheet: 'bg_default_black', col: 0, row: 0 };
    }

    /** Who stands on the left, where the player does: null for the player, or the picture of the character a stage's `left` puts there so that two
     *  characters can talk to each other: 'nikoli:stand' (a pose: encounterPoses.js), { sheet, col, row }, or 'none' for nobody. */
    getLeft() {
        const stage = this.getCurrentStage();
        return stage ? leftPicture(stage.left) : null;
    }

    /** A second loop under the stage's ambience (`bed`, on a stage or on the whole encounter; 'none' for silence): SceneManager.resolveNightBed. */
    getBed() { const s = this.getCurrentStage(); return (s && s.bed) || this.bed || null; }

    getBgm() {
        const stage = this.getCurrentStage();
        return (stage && stage.bgm) || hostileBgm(this.stages, this.currentStageId);   // (somebody has turned on the player: the music of the fight to come)
    }

    getCurrentText() {
        const stage = this.getCurrentStage();
        if (!stage || typeof stage.text !== 'string') return "Error: Stage or text missing.";

        let parsedText = stage.text;

        parsedText = parsedText.replace(/\$\{context\.([a-zA-Z0-9_]+)\}/g, (match, key) => {
            return this.context[key] !== undefined ? this.context[key] : `[Missing:${key}]`;
        });

        return parsedText;
    }

    getAvailableDecisions() {
        const stage = this.getCurrentStage();
        return stage && stage.decisions ? stage.decisions : [];
    }

    advanceToStage(stageId) {
        if (this.stages[stageId]) {
            this.currentStageId = stageId;
        } else {
            console.error(`[EncounterModel] Stage ID '${stageId}' not found in encounter '${this.id}'`);
            this.currentStageId = null;
        }
    }

    updateContext(newData) {
        this.context = { ...this.context, ...newData };
    }
}