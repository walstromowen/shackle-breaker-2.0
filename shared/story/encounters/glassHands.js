/* The Hands in the Glass: a slab at the foot of the Glass Glacier, in some of its hollows (world/landPlan.js GLACIER.HOLDS), with the shadows of open hands
   in it, burnt from within: those of the Namuh who ran for the edge of their land the morning they lost it (docs/story.md). Nothing here says so. */
import { has } from '../heroes.js';
import { poseImage } from '../encounterPoses.js';
import { END, say, act, go, end, story } from './stageKit.js';

const HANDS_IMG = poseImage('found', 'hands'), CODEY_IMG = poseImage('codey', 'sign');

export const glassHands = story("glass_hands", "The Hands in the Glass", "objGlassHands", () => (has("codey_back") ? "codey" : "prints"), {
    prints: say(HANDS_IMG, "The Hands in the Glass")("A slab of glass, and in it the shadows of hands. You look behind you. Nobody is there to throw them. All of them are open, and all of them are on the far side. Some are very small.", [act("Hold your own hand up against one.", [go("cold")]), act("Leave.", [END])]),
    cold: say(HANDS_IMG, "The Hands in the Glass")("It is a good fit. The glass is so cold that it takes a moment before you feel it, and pull away: something had begun to press back.", end("Step away.")),
    codey: say(CODEY_IMG, "The Hands in the Glass")("A slab of glass, and in it the shadows of open hands. You have seen Codey hold his like that, when he is asking for something and does not expect to get it.", end())
});
