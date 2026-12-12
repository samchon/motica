import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefend,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanColliderPlacement } from "../../internal/collider-placement/prepareHumanColliderPlacement";
import { STRIKING_DISCIPLINE } from "../../internal/striking-actions/STRIKING_DISCIPLINE";
import { kick } from "../../internal/striking-actions/kick";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanStrike } from "../../striking/AutoMovieMotionHumanStrike";
import { StrikingLimb } from "./StrikingLimb";
import type { StrikingVerdicts } from "./StrikingVerdicts";

/*
 * The striking scenarios of the capture, authored for two bodies: subject `a`
 * at the origin facing +Z and subject `b` a gap ahead, facing back.
 *
 * - `striking-jab-cover`: the forced in-time cover. The average-body fixture
 *   refuses the requested outcome at admission, the case's expected answer.
 * - `striking-observed-cover`: the average-body rehearsal with an unforced cover.
 *   First contact precedes the defender's movement, so the jab meets the head
 *   or the guard the defender already holds before the face.
 * - `striking-crosses`: both throw a rear straight at once; what each meets comes
 *   from the geometry, so nothing is declared.
 * - `striking-kicks`: an orthodox right round kick and a southpaw left round kick
 *   thrown at once, each meeting the trunk, the guard or the other leg.
 * - `striking-redirect`: a middle round kick redirected before its chamber key
 *   into a high kick at the jaw, meeting the head or the guard, with the
 *   uninterrupted middle kick as a ghost and the same redirect cut after the
 *   chamber key, which must be refused.
 * - `striking-fooled`: a cover bitten on a jab feint, the real cross landing on
 *   the head or the guard.
 * - `striking-check`: a rear round kick at the outside of the defender's left
 *   thigh, met by a check: the left knee raised level with its hip joint, the
 *   shin hanging under it, meeting the kick on the leg.
 * - `striking-knee`: a rear knee to the abdomen from clinch range, meeting the
 *   trunk or the guard.
 * - `striking-air`: a jab and a high round kick at no target, by `a` alone.
 *
 * Every gap comes from the bodies. A punching or kicking range is a share of
 * the striker's bare limb length, of the shorter limb when both strike, so each
 * body stands where its own limb works; the shares are provisional readings
 * that put the tall man where the fixed gaps of the first captures had him (1.1
 * and 1.0 m). The clinch range is the gap at which the two guards just touch.
 * Parameter A: Subject `a`'s body.
 * Parameter B: Subject `b`'s body.
 * Returns: Each scenario by its family name, built on demand.
 */
export function strikingScenarios(
  A: IAutoMovieMotionHumanBody,
  B: IAutoMovieMotionHumanBody,
): Record<string, () => strikingScenarios.IScenario> {
  const faceB: IAutoMovieMotionTarget = {
    kind: "person",
    subject: "b",
    region: "face",
  };
  const faceA: IAutoMovieMotionTarget = {
    kind: "person",
    subject: "a",
    region: "face",
  };
  function guardA(): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject("a").play({
      name: "guard",
      template: AutoMovieMotionHumanStrike.guard,
      params: { duration: 0.8, facing: faceB },
    });
  }
  function guardB(end: number = 0.8): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject("b").play({
      name: "guard",
      template: AutoMovieMotionHumanStrike.guard,
      params: { duration: end, facing: faceA },
    });
  }
  function jab(): AutoMovieMotionHumanChain {
    return guardA().play({
      name: "punch",
      template: AutoMovieMotionHumanStrike.punch,
      params: { technique: "straight", at: faceB },
      anchor: "jab",
      discipline: STRIKING_DISCIPLINE,
    });
  }
  function arm(body: IAutoMovieMotionHumanBody): number {
    return StrikingLimb.length(body, "leftHand", false);
  }
  function leg(body: IAutoMovieMotionHumanBody): number {
    return StrikingLimb.length(body, "leftFoot", false);
  }
  function middle(): AutoMovieMotionHumanChain {
    return guardA().play({
      name: "kick",
      template: kick,
      params: {
        technique: "round",
        at: { kind: "person", subject: "b", region: "ribsLeft" },
      },
      anchor: "middle",
    });
  }
  function redirect(ratio: number): AutoMovieMotionHumanChain {
    return middle()
      .until({ type: "share", ratio })
      .play({
        name: "kick",
        template: kick,
        params: {
          technique: "round",
          at: { kind: "person", subject: "b", region: "jawLeft" },
        },
        anchor: "high",
      });
  }
  return {
    "striking-jab-cover": (): strikingScenarios.IScenario => ({
      a: jab(),
      b: defend(guardB(), {
        kind: "cover",
        against: "jab",
        outcome: "inTime",
      }),
      refuses: "outcome",
      gap: strikingScenarios.JAB_RANGE * arm(A),
      ghost: undefined,
      late: undefined,
      meets: { jab: ["guard"] },
    }),
    "striking-observed-cover": (): strikingScenarios.IScenario => ({
      a: jab(),
      b: defend(guardB(), { kind: "cover", against: "jab" }),
      gap: strikingScenarios.JAB_RANGE * arm(A),
      ghost: undefined,
      late: undefined,
      meets: { jab: ["head", "guard"] },
      coverAfterContact: { seed: "striking-jab-cover", strike: "jab" },
    }),
    "striking-crosses": (): strikingScenarios.IScenario => ({
      a: guardA().play({
        name: "punch",
        template: AutoMovieMotionHumanStrike.punch,
        params: { technique: "straight", hand: "rear", at: faceB },
        anchor: "crossA",
        discipline: STRIKING_DISCIPLINE,
      }),
      b: guardB().play({
        name: "punch",
        template: AutoMovieMotionHumanStrike.punch,
        params: { technique: "straight", hand: "rear", at: faceA },
        anchor: "crossB",
        discipline: STRIKING_DISCIPLINE,
      }),
      gap: strikingScenarios.CROSS_RANGE * Math.min(arm(A), arm(B)),
      ghost: undefined,
      late: undefined,
      meets: {},
    }),
    "striking-kicks": (): strikingScenarios.IScenario => ({
      a: guardA().play({
        name: "kick",
        template: kick,
        params: {
          technique: "round",
          at: { kind: "person", subject: "b", region: "ribsLeft" },
        },
        anchor: "kickA",
      }),
      b: AutoMovieMotionHumanChain.subject("b")
        .play({
          name: "guard",
          template: AutoMovieMotionHumanStrike.guard,
          params: { duration: 0.8, stance: "southpaw", facing: faceA },
        })
        .play({
          name: "kick",
          template: kick,
          params: {
            technique: "round",
            at: { kind: "person", subject: "a", region: "ribsRight" },
          },
          anchor: "kickB",
        }),
      gap: strikingScenarios.KICK_RANGE * Math.min(leg(A), leg(B)),
      ghost: undefined,
      late: undefined,
      meets: {
        kickA: ["trunk", "guard", "leg"],
        kickB: ["trunk", "guard", "leg"],
      },
    }),
    "striking-redirect": (): strikingScenarios.IScenario => ({
      a: redirect(0.15),
      b: guardB(3),
      gap: strikingScenarios.REDIRECT_RANGE * leg(A),
      ghost: middle(),
      late: redirect(0.35),
      meets: { high: ["head", "guard"] },
    }),
    "striking-fooled": (): strikingScenarios.IScenario => ({
      a: guardA()
        .play({
          name: "punch",
          template: AutoMovieMotionHumanStrike.punch,
          params: { technique: "straight", at: faceB, feint: 0.5 },
          anchor: "fake",
          discipline: STRIKING_DISCIPLINE,
        })
        .play({
          name: "punch",
          template: AutoMovieMotionHumanStrike.punch,
          params: { technique: "straight", hand: "rear", at: faceB },
          anchor: "real",
          discipline: STRIKING_DISCIPLINE,
        }),
      // Bitten on the feint: the cover answers the jab it reads, as late as
      // the defender's reaction and movement times make it.
      b: defend(guardB(), {
        kind: "cover",
        against: "fake",
      }),
      gap: strikingScenarios.CROSS_RANGE * arm(A),
      ghost: undefined,
      late: undefined,
      meets: { real: ["head", "guard"] },
    }),
    "striking-check": (): strikingScenarios.IScenario => ({
      a: guardA().play({
        name: "kick",
        template: kick,
        params: {
          technique: "round",
          at: { kind: "person", subject: "b", region: "thighOuterLeft" },
        },
        anchor: "low",
      }),
      // The rear round kick lands on the defender's left, which raises its
      // left knee and turns the shin into it.
      b: defend(guardB(), { kind: "check", against: "low" }),
      gap: strikingScenarios.KICK_RANGE * leg(A),
      ghost: undefined,
      late: undefined,
      meets: { low: ["leg"] },
    }),
    "striking-knee": (): strikingScenarios.IScenario => ({
      a: guardA().play({
        name: "knee",
        template: AutoMovieMotionHumanStrike.knee,
        params: { at: { kind: "person", subject: "b", region: "abdomen" } },
        discipline: STRIKING_DISCIPLINE,
      }),
      b: guardB(2),
      gap: touching(A, B, guardA(), guardB()),
      ghost: undefined,
      late: undefined,
      meets: { knee: ["trunk", "guard"] },
    }),
    "striking-air": (): strikingScenarios.IScenario => ({
      a: AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "guard",
          template: AutoMovieMotionHumanStrike.guard,
          params: { duration: 0.8 },
        })
        .play({
          name: "punch",
          template: AutoMovieMotionHumanStrike.punch,
          params: {
            technique: "straight",
            at: { kind: "none", line: "high" },
          },
          discipline: STRIKING_DISCIPLINE,
        })
        .play({
          name: "kick",
          template: kick,
          params: { technique: "round", at: { kind: "none", line: "high" } },
        }),
      b: undefined,
      gap: 0,
      ghost: undefined,
      late: undefined,
      meets: {},
    }),
  };
}
/*
 * Companion declarations of strikingScenarios: a scenario's record, the
 * family names and the range shares.
 */
export namespace strikingScenarios {
  /** The defence scenarios' defence template. */
  export const DEFEND: IAutoMovieMotionHumanTemplate<IAutoMovieMotionHumanDefend.IParams> =
    AutoMovieMotionHumanStrike.defend;

  /*
   * One scenario.
   */
  export interface IScenario {
    /*
     * Subject `a`'s chain.
     */
    a: AutoMovieMotionHumanChain;

    /*
     * Subject `b`'s chain; undefined when `a` strikes at no one.
     */
    b: AutoMovieMotionHumanChain | undefined;

    /*
     * The gap between the two roots along +Z, metres.
     */
    gap: number;

    /*
     * A chain of `a` drawn as a translucent figure, the uninterrupted source of
     * a redirect.
     */
    ghost: AutoMovieMotionHumanChain | undefined;

    /*
     * A chain of `a` whose planning must be refused as an illegal cut.
     */
    late: AutoMovieMotionHumanChain | undefined;

    /*
     * The part classes each strike is declared to meet, by its segment id; a
     * strike not named may meet any.
     */
    meets: Record<string, readonly StrikingVerdicts.Class[]>;

    /*
     * The comparison seed and strike for an observed cover after contact.
     */
    coverAfterContact?: IScenarioCoverAfterContact;

    /**
     * The refusal axis an admission may answer the scenario with, as its
     * expected outcome: a forced outcome the bodies' timing cannot reach.
     */
    refuses?: string;
  }

  /*
   * Every family name, in capture order.
   */
  export const FAMILIES: readonly string[] = [
    "striking-jab-cover",
    "striking-crosses",
    "striking-kicks",
    "striking-redirect",
    "striking-fooled",
    "striking-check",
    "striking-knee",
    "striking-air",
    "striking-observed-cover",
  ];

  /*
   * A jab's range as a share of the bare arm's length; provisional, the tall
   * man's 1.1 m.
   */
  export const JAB_RANGE: number = 1.3;

  /*
   * A rear straight's range as a share of the bare arm's length; provisional,
   * the tall man's 1.0 m.
   */
  export const CROSS_RANGE: number = 1.2;

  /*
   * A round kick's range as a share of the bare leg's length; provisional, the
   * tall man's 1.1 m.
   */
  export const KICK_RANGE: number = 0.9;

  /*
   * A redirected round kick's range as a share of the bare leg's length;
   * provisional, the tall man's 1.0 m.
   */
  export const REDIRECT_RANGE: number = 0.85;

  /** The `coverAfterContact` of `IScenario`. */
  export interface IScenarioCoverAfterContact {
    seed: string;
    strike: string;
  }
}

/*
 * The chain's defence, played after it.
 */
function defend(
  chain: AutoMovieMotionHumanChain,
  params: IAutoMovieMotionHumanDefend.IParams,
): AutoMovieMotionHumanChain {
  return chain.play({
    name: "defend",
    template: strikingScenarios.DEFEND,
    params,
  });
}

/*
 * The alternatives of `TouchingExtentSign`'s site.
 */
type TouchingExtentSign = 1 | -1;

/*
 * The root gap at which two bodies, each holding its chain's last pose and
 * facing the other along +Z, just touch along that line: posed once two metres
 * apart, the attacker's foremost and the defender's hindmost collider extents
 * along +Z are the exact world bounds of their placed shapes, and the gap
 * closes by their separation.
 */
function touching(
  A: IAutoMovieMotionHumanBody,
  B: IAutoMovieMotionHumanBody,
  a: AutoMovieMotionHumanChain,
  b: AutoMovieMotionHumanChain,
): number {
  const apart: number = 2;
  const performance: IAutoMovieMotionHumanPerformance.IView =
    requireCapturePerformance({
      seed: "touching",
      performers: [
        {
          subject: "a",
          body: A,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "b",
          body: B,
          at: { x: 0, y: 0, z: apart },
          yaw: 180,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: a.with(b).node,
    });
  function extent(
    body: IAutoMovieMotionHumanBody,
    subject: string,
    sign: TouchingExtentSign,
  ): number {
    const t: number = performance.segments(subject).at(-1)!.end;
    let most: number = -Infinity;
    for (const { pose, shapes } of prepareHumanColliderPlacement(body)(
      performance.bones(subject)(t),
    ))
      for (const shape of shapes) {
        const bounds: ReturnType<
          ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeBounds>
        > = AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(pose);
        most = Math.max(most, sign === 1 ? bounds.max.z : -bounds.min.z);
      }
    return most;
  }
  const front: number = extent(A, "a", 1);
  const rear: number = -extent(B, "b", -1);
  return apart - (rear - front);
}
