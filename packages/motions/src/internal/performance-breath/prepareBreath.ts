import {
  AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBreath,
  IAutoMovieResult,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { prepareHumanPart } from "../../internal/action-preparation/prepareHumanPart";
import { prepareHumanJointTrack } from "../../internal/prepared-tracks/prepareHumanJointTrack";
import type { IBreathKey } from "./prepare-breath/IBreathKey";
import type { IExertionRead } from "./prepare-breath/IExertionRead";
import type { ITidal } from "./prepare-breath/ITidal";
import { TIDAL } from "./prepare-breath/TIDAL";
import { admitExertion } from "./prepare-breath/admitExertion";
import { breaths } from "./prepare-breath/breaths";
import { prepareCycles } from "./prepare-breath/prepareCycles";
import { prepareExertion } from "./prepare-breath/prepareExertion";
import { restingRate } from "./prepare-breath/restingRate";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Breathing as an additive layer: the chest, the upper chest and the lumbar
 * spine extend and the shoulder girdles rise a little with each inhalation, on
 * every action, at a seeded resting rate that exertion raises and that recovers
 * afterwards, with an occasional seeded sigh.
 *
 * Breathing is written as joint angles rather than an effector goal, because no
 * body point is brought anywhere: it is a rhythmic change of the trunk's own
 * shape. Every planted or gripping limb goal is left untouched, and the arms
 * and legs are solved by inverse kinematics after the trunk, so contacts and
 * held hand goals stay where they are.
 *
 * The law, with its sources:
 *
 * - Resting rate 12 to 20 breaths a minute, the adult normal range (Cretikos et
 *   al. 2008, Med J Aust 188:657); each performer's rate is a seeded draw from
 *   a normal of mean 15 and SD 2 truncated to that band. Children breathe
 *   faster; the centiles of Fleming et al. 2011 (Lancet 377:1011) apply below
 *   18 years, and a caller passes such a rate as `rate`.
 * - Inspiration takes 0.42 of each cycle (Ti/Ttot of quiet breathing, Tobin et
 *   al. 1983, Chest 84:202); inhalation and exhalation each follow a
 *   minimum-jerk profile, so the layer is continuous in value and velocity.
 * - Sighs: humans sigh about twelve times an hour (Ramirez 2014, Prog Brain Res
 *   209:91), so each cycle is a sigh with probability `period / 300 s`, drawn
 *   from the cycle's index; a sigh's amplitude is 2.5 times a tidal breath
 *   (provisional: a sigh is described as about two to three tidal volumes, the
 *   joint scale of that volume is unmeasured).
 * - Exertion: each declared bout raises the rate toward 43 a minute and the
 *   amplitude toward 5 times tidal at level 1, the peak breathing frequency and
 *   tidal volume of exercise to exhaustion (Loe, Steinshamn and Wisloff 2014,
 *   PLoS ONE 9:e113884). A bout's drive is `level g^3`, where its share `g`
 *   rises linearly from its start over `ONSET`, 60 s (ventilation's
 *   on-kinetics: a 15 to 20 s delay and a time constant of 40 to 60 s, Whipp
 *   and Ward 1990, Med Sci Sports Exerc 22:62), holds at 1 until it ends, and
 *   falls as `1 - u` over its recovery time, so the drive recovers as `(1 -
 *   u)^3` (the polynomial shapes are no measurement; ventilation rises and
 *   recovers roughly exponentially, and a polynomial keeps the computation
 *   exact in ECMAScript). Overlapping bouts do not add: the hardest one drives
 *   the breathing at each instant, the largest `level g^3`, so no number of
 *   bouts passes the level-1 rate and amplitude. The phase is the closed-form
 *   integral of the rate, so a rate change never jumps the phase: the drive's
 *   cube root is the upper envelope of linear pieces, whose crossings are found
 *   exactly, and the cube of a linear piece integrates in closed form.
 * - Angles at one tidal breath (provisional; no located study gives the trunk
 *   joint angles of quiet breathing): chest extension 1.5 degrees, upper chest
 *   1 degree, lumbar spine 0.5 degrees and each shoulder girdle raised 1
 *   degree.
 *
 * The phase runs on film seconds from a seeded offset, so breathing continues
 * smoothly across action boundaries. The lung is keyed at rest at the end of
 * every exhalation and the top of every inhalation.
 */
export function prepareBreath(
  options: IAutoMovieMotionHumanBreath.IOptions = {},
): IAutoMovieResult<IAutoMovieMotionHumanLayer, IAutoMovieMotionError, IAutoMovieMotionHumanLayer | null> {
  const bouts: ReturnType<typeof admitExertion> = admitExertion(options.exertion ?? []);
  const errors: IAutoMovieMotionError[] = bouts.success ? [] : [...bouts.errors];
  if (options.rate !== undefined) {
    const rate: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      "rate", options.rate,
      { kind: "range", minimum: 0, maximum: null, unit: "breaths per minute", open: "minimum" },
    );
    if (!rate.success) return { success: false, value: null, errors: [...errors, ...rate.errors] };
  }
  if (!bouts.success && bouts.value.length === 0) return { success: false, value: null, errors };
  const exertion: (t: number) => IExertionRead = prepareExertion(bouts.value);
  const value: IAutoMovieMotionHumanLayer = {
    name: "breath",
    channels: ["trunk"],
    prepare: (
      context: IAutoMovieMotionHumanLayer.IContext,
      window: IAutoMovieMotionHumanLayer.IWindow,
    ): IAutoMovieMotionHumanPreparedPart => {
      const rate: number =
        options.rate ?? restingRate(context.random("breath.rate"));
      const keys: readonly IBreathKey[] = breaths(
        window,
        prepareCycles(
          rate,
          context.random("breath.phase").float(0),
          exertion,
        ),
        context.random("breath.sigh"),
        exertion,
        rate,
      );
      return prepareHumanPart({
        tracks: TIDAL.map(
          ([bone, angles]: ITidal): IAutoMovieMotionHumanPreparedJoint =>
            prepareHumanJointTrack({
              ...window,
              bone,
              blend: "add",
              angles: keys.map(
                (key: IBreathKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
                  type: "stop",
                  time: key.time,
                  value: AutoMovieEngineVector3.scale(angles, key.volume),
                }),
              ),
            }),
        ),
      });
    },
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
