/* The King's letter to Darius: what ends act I and begins act II. It was in the Groveler's sleeve (story/encounters/story/actTwo.js, straight after his fall).

   As it is now, the player never reads it: the hooded man does, and says only that the one he has been looking for, someone important to him, is alive, in the capital (actTwo.js). That she is
   Gwen Mentoras, his wife, and that the King keeps her beside the artifact, is for him to tell later. World flags: gwen_letter, mentoras_parted, mentoras_north.

   The lines below are the OLD ROAD's, only for a save that has walked it already (heroes.js oldRoad): there the King holds Gwen in the capital, and the artifact is given a little more of her every night;
   the hooded man means to break in, bring her out and destroy it, and they regroup in the Shifting Sands (hoodedStranger.js old_letter .., sands_meet, codey_back_gwen). */
export const LETTER_SHEET = { sheet: "encounterGovernorsLetter", col: 0, row: 0 };
export const KINGS_LETTER = "\"Darius. We have found her: Gwen Mentoras, the wife of Commander Mentoras, hiding among the rangers. She is here in the capital now, beside the artifact, and every night it takes a little more of her. He will come for her. If he comes to your door first, keep him there.\"";

// what he says of it
export const GOT_AWAY = "[barely a whisper] \"They told me she got away.\"";
export const KNOW_HER = "\"You know her?\"";
export const HER_HUSBAND = "\"I knew her husband.\" [pause] \"He was not there when they came for her.\"";
export const DONE_RUNNING = "\"All these years I have run from that cursed plate.\" [pause] \"I am done running.\"";
export const BREAK_IN = "\"We are going to break into the capital, you and I. We bring her out. Then I destroy it, and it never takes anyone again.\"";
