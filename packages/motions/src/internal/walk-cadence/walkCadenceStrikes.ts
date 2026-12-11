import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanWalkCadence,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_ATTRIBUTE_EFFECTS } from "../ensemble/HUMAN_ATTRIBUTE_EFFECTS";
import { prepareEffect as humanAttributePrepareEffect } from "../ensemble/human-attribute/prepareEffect";
import { prepareJitter as humanSkillPrepareJitter } from "../striking-timing/human-skill/prepareJitter";
import { WALK_TEMPO_HOLD } from "../walk-tempo/WALK_TEMPO_HOLD";
import type { IWalkCadenceContext } from "./IWalkCadenceContext";
import { walkCadenceBeats } from "./walkCadenceBeats";
import { walkCadencePeriod } from "./walkCadencePeriod";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * The film seconds a walker's heel strikes land at, entrained to a beat
 * track, or null when the walker does not lock.
 * @param context The walk's context: its skill, attributes, cue tracks and
 * draws.
 * @param cadence The beat track and the foot.
 * @param strikes The plan's heel strikes, seconds of the plan, in order, with
 * the foot of each.
 * @returns The strikes' film seconds, one per planned strike, or null.
 * When the beat's period lies more than
 * `walkTempo.HOLD` from the walk's own step, outside the gait the steps
 * were planned at; and when a phase-corrected step would last no time or
 * twice its planned step or more, which no forward time warp carries.
 */
export function walkCadenceStrikes(
  context: IWalkCadenceContext,
  cadence: IAutoMovieMotionHumanWalkCadence.ICadence,
  strikes: IAutoMovieMotionHumanWalkCadence.IStrikesStrikes,
  drill?: IWalkDrill,
): IAutoMovieResult<number[] | null, IAutoMovieMotionError, null> {
  if (strikes.length < 2) return { success: true, value: null };
  const lock: number = humanAttributePrepareEffect(
    HUMAN_ATTRIBUTE_EFFECTS.discipline.lock,
  )(context.attributes?.discipline, 1);
  if (context.random("cadence:lock").float(0) >= lock) return { success: true, value: null };
  const placed: ReturnType<typeof walkCadenceBeats> = drill === undefined
    ? walkCadenceBeats(context, cadence)
    : { success: true, value: drill.beats };
  if (!placed.success) return placed;
  const beats: number[] = placed.value;
  if (beats.length < 2) return { ...placed, value: null };

  // The beat's period against the walk's own step: a beat period C within
  // `walkTempo.HOLD` of the step `own` is 60 / C steps a minute, so the
  // feasible cadences run from 60 / ((1 + HOLD) own) to 60 / ((1 - HOLD) own).
  const C: number = drill?.period ?? walkCadencePeriod(beats);
  const own: number =
    (strikes[strikes.length - 1]!.time - strikes[0]!.time) /
    (strikes.length - 1);
  if (Math.abs(C / own - 1) > WALK_TEMPO_HOLD)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "cadence",
      value: 60 / C,
      feasible: {
        kind: "range",
        minimum: Math.ceil(60 / ((1 + WALK_TEMPO_HOLD) * own)),
        maximum: Math.floor(60 / ((1 - WALK_TEMPO_HOLD) * own)),
        unit: "steps a minute",
      },
      reason: `the beat comes every ${C.toFixed(3)} s and the walk steps every ${own.toFixed(3)} s; a step stretched by more than ${WALK_TEMPO_HOLD} of itself leaves its gait`,
      fix: `keep step to a beat within ${WALK_TEMPO_HOLD} of the gait's own cadence, or march at the beat's time`,
    }, context.offset), placed);

  // The beat the named foot's first strike answers, the one nearest it when
  // no index is given; the strikes before that one answer the beats before.
  const first: number = context.offset + strikes[0]!.time;
  const foot: AutoMovieHumanSide = cadence.foot ?? "left";
  const anchor: number = strikes[0]!.side === foot ? 0 : 1;
  const anchored: number = context.offset + strikes[anchor]!.time;
  const b0: number =
    (cadence.index ??
      beats.reduce(
        (best: number, b: number, i: number): number =>
          Math.abs(b - anchored) < Math.abs(beats[best]! - anchored)
            ? i
            : best,
        0,
      )) - anchor;

  // The asynchronies by linear phase correction, from where the first strike lands.
  const alpha: number = humanAttributePrepareEffect(
    HUMAN_ATTRIBUTE_EFFECTS.discipline.correction,
  )(context.attributes?.discipline, 1);
  const jitter: ReturnType<typeof humanSkillPrepareJitter> =
    humanSkillPrepareJitter(context.skill);

  // A first strike that answers a beat before the track's first is measured
  // against where that beat would fall at the track's period.
  const out: number[] = [first];
  let A: number = first - (beats[b0] ?? beats[0]! + b0 * C);
  for (let k: number = 1; k < strikes.length; ++k) {
    const planned: number = strikes[k]!.time - strikes[k - 1]!.time;
    const beat: number | undefined = beats[b0 + k];
    if (beat === undefined || b0 + k < 0) {
      out.push(out[k - 1]! + planned);
      continue;
    }
    const T: number = jitter(context.random(`cadence:${k}`), C);
    A = (1 - alpha) * A + T - C;
    out.push(beat + A);

    // The strikes land where the model puts them; a step the warp cannot
    // carry forward (none, or twice its plan) is a beat the steps cannot reach.
    const step: number = out[k]! - out[k - 1]!;
    if (step <= 0 || step >= 2 * planned)
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        axis: "cadence.index",
        value: cadence.index ?? b0 + anchor,
        feasible: null,
        reason: `strike ${k} would come ${step.toFixed(3)} s after the one before, where the walk steps every ${planned.toFixed(3)} s: the beat answered first lies too far from where the walker sets off`,
        fix: "name a beat nearer the walker's first strike, or leave the index out so the nearest is taken",
      }, out[k]!), placed);
  }
  return { ...placed, value: out };
}
