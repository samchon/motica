import type {
  IAutoMovieMotionManner,
} from "@automovie/interface";

import { motionMannerTime } from "../phase-clock/motionMannerTime";
import { motionClockPhrase } from "../staged-motion/partner-sequences/motionClockPhrase";
import type { IForm } from "./martial-art-stance-forms/IForm";

/**
 * A stance form's timetable: the lead step in (`ready`), the forward transfer
 * (`stroke`), the back transfer (`strokeEnd`), the held second stance (`relax`)
 * and the step back, each span the form's own (`MartialArtStanceForms.FORM`),
 * scaled by the manner.
 * Parameter form: The form's blocking: its step and transfer seconds.
 * Parameter hold: Seconds the second stance is held.
 * Parameter manner: The manner's timing.
 * Returns: The phrase clock.
 */
export function martialArtStanceClock(
  form: Pick<IForm, "step" | "shift">,
  hold: number,
  manner: IAutoMovieMotionManner.IModifiers,
  filmTime: number,
): ReturnType<typeof motionClockPhrase> {
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: form.step,
      attack: form.shift[0],
      follow: form.shift[1],
      hold,
      retract: form.step,
    }, filmTime);
  if (!phrase.success) return phrase;
  return { ...phrase, value: motionMannerTime(phrase.value, manner) };
}
