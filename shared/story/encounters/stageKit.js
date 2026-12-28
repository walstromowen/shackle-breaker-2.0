// shared/story/encounters/stageKit.js: the small pieces every encounter is built from, written once.
//   toStage(id)   outcomes that go straight on to stage `id`
//   next(id)      a lone "Continue." button that goes on to stage `id`
//   END           the result that ends the encounter
//   able(use, text, outcomes)   a choice for whoever can do `use` ('fire', 'cut', ['fire', 'light']: abilities/abilityUses.js), by a spell, a tool or
//                 something in the bag; "[{by}]" at the front of its words is how, and choosing it costs what that costs
//   ableCheck(...)            the same, where nothing is had without a roll: an easier check for whoever can do it
//   say(img, name)(text, decisions, extra)   a stage with that picture and that name over it
//   act(text, results, conditions)           a choice; end(text, results) a lone one that ends the encounter
//   go(id), grant(id), on(id), off(id)       the results 'on to that stage' and 'that milestone'; the conditions 'has it' and 'has it not'
//   story(id, title, picture, first, stages) an encounter of the story, played by a party together
export const toStage = (stageId) => [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }];
export const next = (stageId) => [{ text: "Continue.", outcomes: toStage(stageId) }];
export const END = { type: "END_ENCOUNTER", payload: null };
export const say = (img, name) => (text, decisions, extra = {}) => ({ displayText: name, image: img, text, decisions, ...extra });
export const act = (text, results, conditions) => ({ text, ...(conditions ? { conditions } : {}), outcomes: [{ weight: 100, results }] });
export const able = (use, text, outcomes, more = {}) => ({ text: `[{by}] ${text}`, needs: use, outcomes, ...more });
export const ableCheck = (use, tag, attribute, threshold, text, successOutcomes, failureOutcomes, more = {}) =>
    ({ text: `[{by}] [${tag}] ${text}`, needs: use, type: "skill_check", attribute, threshold, successOutcomes, failureOutcomes, ...more });
export const go = (stageId) => ({ type: "ADVANCE_STAGE", payload: { stageId } });
export const grant = (id) => ({ type: "GRANT_MILESTONE", payload: { id } });
export const on = (id) => ({ type: "has_milestone", id });
export const off = (id) => ({ type: "lacks_milestone", id });
export const end = (text = "Leave.", results = []) => [act(text, [...results, END])];
export const story = (id, title, imageSheet, initialStage, stages) => ({ id, title, imageSheet, personal: false, tone: "cold", initialStage, stages });
