import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkFoot,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import type { IHumanFootOffsetBody } from "../foot-support/IHumanFootOffsetBody";
import { prepareHumanFootPivot } from "../foot-support/prepareHumanFootPivot";
import { WALK_FOOT_STANCE_HEEL_SHARE } from "./WALK_FOOT_STANCE_HEEL_SHARE";
import { WALK_FOOT_STANCE_LEAVE } from "./WALK_FOOT_STANCE_LEAVE";
import { WALK_FOOT_STANCE_PUSH_SHARE } from "./WALK_FOOT_STANCE_PUSH_SHARE";
import { WALK_FOOT_STANCE_RISE } from "./WALK_FOOT_STANCE_RISE";
import { WALK_FOOT_STANCE_STRIKE } from "./WALK_FOOT_STANCE_STRIKE";
import type { Point } from "./prepare-walk-foot-stance/Point";
import { walkFootStanceSpan } from "./walkFootStanceSpan";

/**
 * Prepare a foot in stance on a footprint: heel rocker after its strike, flat,
 * forefoot rocker before its toe-off.
 *
 * In stance a foot rolls on its heel from `STRIKE` toes-up to flat over
 * `HEEL_SHARE` of the stance and, over its last `PUSH_SHARE` (from the heel's
 * rise in terminal stance), on its ball to its push pitch at toe-off
 * (provisional angles inside the ranges of Perry and Burnfield's rockers), the
 * toes extending at the ball by the same angle so they stay flat on the floor.
 * The forefoot rocker starts at rest and ends still turning (`LEAVE`), the rate
 * the swing then carries on from (`walkFoot.prepareSwing`). Both pivots are
 * prepared here, so a read evaluates one minimum-jerk share and one pivot.
 * Parameter body: The foot's fixed body.
 * Parameter side: The foot.
 * Returns: The stance of each footprint, given as follows, whose reader gives
 * the planted foot at each second.
 * Parameter flat: The footprint.
 * Parameter heading: Its fixed heading, degrees.
 * Parameter strike: Its strike, seconds, or `-Infinity` for the opening stance,
 * which stands from the take's start at second 0.
 * Parameter toeOff: Its toe-off, seconds, or `Infinity` for the closing stance.
 * Parameter push: Its toe-off pitch, degrees, negative toes down.
 * Parameter typical: The gait's cruising stance, seconds, from a heel strike to the
 * same foot's toe-off: the length the rockers of an opening or closing
 * stance, which has only one of the two ends, take their shares of.
 * Parameter raised: How far the heel is held off the floor through the stance,
 * degrees about the toes' joint; 0 when absent, a flat foot that lands heel
 * first. A raised foot lands on its ball with no heel rocker and the opening
 * stance rises to it over `RISE` seconds; the closing stance, which bears a
 * body coming to stand, lands heel first as a walking foot does, its rockers
 * a walking stance's (`landing`).
 * Parameter backward: Whether the stance is a backward step's: the forward stance
 * played backward, the foot landing on its ball pitched toes-down and
 * settling flat over the forefoot rocker's share, and leaving rolled toes-up
 * about its heel over the heel rocker's share (provisional: the time reversal
 * backward walking is described as, not read from a measurement of its
 * rockers). False when absent.
 * Parameter landing: The stance a raised gait's closing stance takes its
 * walking rockers' shares of, seconds (`walkFootStance.landing`); `typical`
 * when absent.
 * Parameter forefoot: Keep the metatarsophalangeal pivot at every landing,
 * including arrival and turns.
 * Parameter entered: Opening heel raise from the displayed entry, degrees.
 */
export function prepareWalkFootStance(
  body: IHumanFootOffsetBody,
  side: AutoMovieHumanSide,
): (
  flat: IAutoMovieMotionHumanFoot.IPlacement,
  heading: number,
  strike: number,
  toeOff: number,
  push: number,
  typical: number,
  raised?: number,
  backward?: boolean,
  landing?: number,
  forefoot?: boolean,
  entered?: number,
) => (t: number) => IAutoMovieMotionHumanWalkFoot.IFoot {
  const heelPoint: Point = prepareHumanFootPoint(body, side, "heel")();
  const mtpPoint: Point = prepareHumanFootPoint(body, side, "mtp")();
  const heelPivot: ReturnType<typeof prepareHumanFootPivot> =
    prepareHumanFootPivot(body, side, "heel");
  const mtpPivot: ReturnType<typeof prepareHumanFootPivot> =
    prepareHumanFootPivot(body, side, "mtp");
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const leaving: (t: number) => number =
    AutoMovieEngineMotionSampling.prepareCarriedRate(1);
  return (
    flat,
    heading,
    strike,
    toeOff,
    push,
    typical,
    raised = 0,
    backward = false,
    landing = typical,
    forefoot = false,
    entered = 0,
  ) => {
    const struck: boolean = strike > -Infinity;
    const leaves: boolean = toeOff < Infinity;
    const length: number = walkFootStanceSpan(
      strike,
      toeOff,
      typical,
      raised,
      landing,
    );
    const settle: number = WALK_FOOT_STANCE_PUSH_SHARE * length;

  // An opening stance stands from the take's start, its second 0, where the
  // foot is the entry's: no rocker of it begins before then, so a first
  // toe-off sooner than its share of the typical stance rolls the foot over
  // what is left of it.
    const begun: number = struck ? strike : 0;
    const rise: number = leaves
      ? Math.max(begun, toeOff - WALK_FOOT_STANCE_PUSH_SHARE * length)
      : Infinity;
    const settled: number = strike + settle;
    const heelSpan: number = WALK_FOOT_STANCE_HEEL_SHARE * length;
    const heelEnd: number = strike + heelSpan;
    const heelStart: number = Math.max(begun, toeOff - heelSpan);
    const pushSpan: number = toeOff - rise;
    const level: IAutoMovieQuaternion = HumanFootRotation(heading, 0);
    const aboutHeel: ReturnType<typeof heelPivot> = heelPivot(
      heelPoint(flat),
      heading,
    );
    const aboutMtp: ReturnType<typeof mtpPivot> = mtpPivot(
      mtpPoint(flat),
      heading,
    );
    function flatFoot(): IAutoMovieMotionHumanWalkFoot.IFoot {
      return {
        placement: { ankle: flat.ankle, rotation: { ...level } },
        toes: 0,
      };
    }
    if (backward && raised <= 0)
    return (t: number): IAutoMovieMotionHumanWalkFoot.IFoot => {
      // The forward rockers in reverse: down from the ball after the strike,
      // up about the heel before the toe-off.
      if (struck && t < settled) {
        const degrees: number = push * (1 - share((t - strike) / settle));
        return { placement: aboutMtp(degrees), toes: -degrees };
      }
      if (leaves && t >= heelStart) {
        const degrees: number =
          WALK_FOOT_STANCE_STRIKE * share((t - heelStart) / (toeOff - heelStart));
        return { placement: aboutHeel(degrees), toes: 0 };
      }
      return flatFoot();
    };

    // A raised running gait lands heel first at its stop to accept the body's
    // weight over the whole floor base (Hof, Gazendam and Sinke 2005). A
    // continuous forefoot walk retains its raised stance at arrival.
    if (raised > 0 && (forefoot || !(struck && !leaves)))
      return (t: number): IAutoMovieMotionHumanWalkFoot.IFoot => {
        // On the ball throughout, easing from the displayed entry.
        const held: number = struck
          ? raised
          : forefoot || leaves
            ? entered + (raised - entered) * share(t / WALK_FOOT_STANCE_RISE)
            : 0;
        // A minimum-jerk rocker takes the held pitch to the push, keeping a
        // shallower push constant so its rate never jumps at the handover.
        const degrees: number =
          t >= rise
            ? -held +
              (Math.min(push, -held) + held) * share((t - rise) / pushSpan)
            : -held;
        return {
          placement: aboutMtp(degrees),
          toes: -degrees,
          ...(forefoot ? { forefoot: true } : {}),
        };
      };
    return (t: number): IAutoMovieMotionHumanWalkFoot.IFoot => {
      if (struck && t < heelEnd) {
        const degrees: number =
        WALK_FOOT_STANCE_STRIKE * (1 - share((t - strike) / heelSpan));
        return { placement: aboutHeel(degrees), toes: 0 };
      }
      if (leaves && t >= rise) {
        const u: number = (t - rise) / pushSpan;
        const degrees: number =
        push * (share(u) - WALK_FOOT_STANCE_LEAVE * leaving(1 - u));
        return { placement: aboutMtp(degrees), toes: -degrees };
      }
      return flatFoot();
    };
  };
}
