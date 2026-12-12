import type { IAutoMovieMotionError, IAutoMovieMotionHumanTypeText, IAutoMovieResult } from "@automovie/interface";

import { PITCH as HUMAN_TYPING_PASSAGE_PITCH } from "./PITCH";
import { ROWS as HUMAN_TYPING_PASSAGE_ROWS } from "./ROWS";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A key's centre in the keyboard's frame, metres: `x` toward the user's left,
 * `z` away from the user, the home row's middle at the origin.
 * @param letter A letter or a space.
 * @param filmTime The action's position when the key is requested.
 * @returns The centre and pressing hand, or the unsupported key finding.
 */
export function key(letter: string, filmTime?: number): IAutoMovieResult<IAutoMovieMotionHumanTypeText.IKeyResult, IAutoMovieMotionError, null> {
  const k: string = letter.toLowerCase();
  if (k === " ")
    return { success: true, value: { at: { x: -1.5 * HUMAN_TYPING_PASSAGE_PITCH, y: 0, z: -2 * HUMAN_TYPING_PASSAGE_PITCH }, side: "right" } };
  for (let row: number = 0; row < HUMAN_TYPING_PASSAGE_ROWS.length; row++) {
    const col: number = HUMAN_TYPING_PASSAGE_ROWS[row]!.keys.indexOf(k);
    if (col < 0) continue;

    // The home row's ten keys, `a` to `;`, centre between columns 4 and 5.
    const x: number = -((col + HUMAN_TYPING_PASSAGE_ROWS[row]!.stagger - 4.5) * HUMAN_TYPING_PASSAGE_PITCH);
    return {
      success: true,
      value: {
        at: { x, y: 0, z: (1 - row) * HUMAN_TYPING_PASSAGE_PITCH },
        side: x > 0 ? "left" : "right",
      },
    };
  }
  return refuseHumanMotion({
    kind: "parameter",
    axis: "text",
    value: letter,
    reason: `The keyboard has no key "${letter}"; it types letters and spaces`,
    fix: "type letters and spaces only",
  }, filmTime);
}
