import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSword,
} from "@automovie/interface";

import { motionManner } from "../../phase-clock/motionManner";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { prepareJitter as humanSkillPrepareJitter } from "../../striking-timing/human-skill/prepareJitter";
import { readStrikingRecoveryFactor } from "../../striking-timing/readStrikingRecoveryFactor";
import { HUMAN_SWORD_TIMING_UNIT } from "./HUMAN_SWORD_TIMING_UNIT";
import { humanSwordTimingPeak } from "./humanSwordTimingPeak";
import { motionClockPhrase } from "./motionClockPhrase";

/*
 * The clock of a blade's attack, shared by the cut and the thrust: every
 * movement of the hand is one minimum-jerk unit (Flash and Hogan 1985) at the
 * attack's peak speed, whose duration is 1.875 times its path over that speed;
 * the setting from the entry hold to the path's start and the return from the
 * follow-through to the entry hold are slowed by the recovery skill's factor
 * (`StrikingSkill.recovery`, Vagner et al. 2023: the chamber and the recovery
 * absorb a novice's longer strike), and the clock is stretched by the manner's
 * tempo, the law's own at the neutral manner. The blade turns back at once; a
 * held pose is a guard's or the author's.
 */
/**
 * The clock of an attack: its attack lasts as a minimum-jerk unit of the
 * path's length at the peak speed. `carried` is the part of that length an
 * advancing body covers: the body arrives at rest (a whole unit) while an
 * arrested point arrives at its peak (half a unit), so the two speeds peak
 * apart and the attack is timed on the greatest of their sum. `ready` and
 * `back` are the tool's ways (`travel`) from the entry hold to the path's
 * start and from the follow-through's end back to the entry hold, metres.
 */
export function humanSwordTimingTimed(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IAttack>,
  length: number,
  speed: number,
  follow: number,
  carried: number,
  ready: number,
  back: number,
): ReturnType<typeof motionClockPhrase> {
  const attack: number = humanSkillPrepareJitter(context.skill)(
    context.random("attack"),
    humanSwordTimingPeak(length, carried) / speed,
  );
  const recovery: number = readStrikingRecoveryFactor(context.skill);
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
    prepare: (recovery * HUMAN_SWORD_TIMING_UNIT * ready) / speed,
    attack,
    follow: follow * attack,
    hold: 0,
    retract: (recovery * HUMAN_SWORD_TIMING_UNIT * back) / speed,
  }, context.offset);
  if (!phrase.success) return phrase;
  return { ...phrase, value: motionMannerTime(phrase.value, motionManner(context, context.params.manner)) };
}
