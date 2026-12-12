import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHingedArmSwivel,
  IAutoMovieHingedChainGeometry,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TIP_PROBE } from "../../internal/arm-contact/surface/HUMAN_ARM_TIP_PROBE";
import { prepareDecodeHumanArm } from "../arm-placement/prepareDecodeHumanArm";
import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { preparePlaceHumanArm } from "../arm-placement/preparePlaceHumanArm";
import { preparePlaceHumanArmGeometry } from "../arm-placement/preparePlaceHumanArmGeometry";
import { prepareResolveHumanArmChain } from "../arm-placement/prepareResolveHumanArmChain";
import { prepareSolveHumanArmShoulder } from "../arm-placement/prepareSolveHumanArmShoulder";
import { HUMAN_ARM_TRAJECTORY_SKIN } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_SKIN";
import {
  HUMAN_ARM_TRAJECTORY_TOLERANCE,
} from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HUMAN_ARM_TRAJECTORY_TOUCH } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOUCH";
import {
  prepareHumanContactFreedomHeld,
} from "../contact-freedom/prepareHumanContactFreedomHeld";
import {
  prepareHumanContactFreedomPoint,
} from "../contact-freedom/prepareHumanContactFreedomPoint";
import { sampleHumanContactTurnSector } from "../contact-freedom/sampleHumanContactTurnSector";
import type { IContext as IHumanArmTrajectoryModelContext } from "./human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "./human-arm-trajectory-model/ISite";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "./human-arm-trajectory-model/prepareRanged";
import { prepareStepLimit } from "./human-arm-trajectory-model/prepareStepLimit";
import { prepareEmbedded } from "./human-arm-trajectory-overlap/prepareEmbedded";
import { angle as humanArmTrajectoryPairsAngle } from "./human-arm-trajectory-pairs/angle";
import { prepareDeepest as humanArmTrajectoryPairsPrepareDeepest } from "./human-arm-trajectory-pairs/prepareDeepest";
import { preparePad as humanArmTrajectoryPairsPreparePad } from "./human-arm-trajectory-pairs/preparePad";
import { prepareLinks as humanArmTrajectorySweepPrepareLinks } from "./human-arm-trajectory-sweep/prepareLinks";
import type { IHumanArmSwivelChain } from "./kinematics/IHumanArmSwivelChain";
import { prepareHumanArmSwivelChain } from "./kinematics/prepareHumanArmSwivelChain";
import {
  prepareHumanArmTrajectoryDistal,
} from "./prepareHumanArmTrajectoryDistal";
import { prepareReadHumanArmTravelStep } from "./prepareReadHumanArmTravelStep";

/**
 * Step a hand contact along a world-space site. Keeping the distal angles fixed
 * turns its offset into part of the elbow-to-contact link. The hinge equation
 * gives both flexion roots and each root's shoulder swivel circle. Search
 * outwards from the preceding shoulder orientation on both arcs and read the
 * actual rig and clearance at each candidate. Two additional circles retain the
 * incoming or authored hand attitude through native distal twist. A candidate's
 * contact is on its site within the region's disc and the model's tolerance,
 * the trajectory admission's own test.
 * Parameter c: Original action geometry and physical bounds.
 * Parameter a: Arm index in trajectory order.
 * Parameter k: The contact frame on the original action clock.
 * Parameter from: The adjacent frame on a continuation, omitted for terminal
 * components.
 * Parameter accept: An optional material check on a placed candidate, applied
 * before choosing representatives of the clear arcs.
 * Returns: The reader, at source coordinates in the native arm chart, of the
 * nearest admitted continuation or representatives of the disconnected sampled
 * components.
 */
export function prepareHumanArmTrajectoryContactCircle(
  c: IHumanArmTrajectoryModelContext,
  a: number,
  k: number,
  from?: number,
  accept?: (coordinates: readonly number[]) => boolean,
): (reference: readonly number[]) => number[][] {
  const authored: IHumanArmTrajectoryModelSite | undefined = c.sites[a]![k];
  if (authored === undefined || authored.on !== undefined)
    return (): number[][] => [];
  // Bound after narrowing: the reader's helpers below read it.
  const site: IHumanArmTrajectoryModelSite = authored;
  const setup: IAutoMovieMotionHumanArmGeometry.ISetup = c.setups[a]!;
  const frame: IAutoMovieMotionHumanArmGeometry.IFrame = c.frames[a]![k]!;
  const interval: number = from === undefined ? k : Math.min(from, k);
  const forward: boolean = from !== undefined && from < k;
  // The frames an interval's step is read between.
  const before: IAutoMovieMotionHumanArmGeometry.IFrame =
    c.frames[a]![interval]!;
  const after: IAutoMovieMotionHumanArmGeometry.IFrame | undefined =
    c.frames[a]![interval + 1];
  const distal: ReturnType<typeof prepareHumanArmTrajectoryDistal> =
    prepareHumanArmTrajectoryDistal(setup);
  const ranged: ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =
    humanArmTrajectoryModelPrepareRanged(c, a);
  const swivel: IHumanArmSwivelChain = prepareHumanArmSwivelChain(setup);
  const { hinge, sign, neutral, rigAngle, range }: IHumanArmSwivelChain =
    swivel;
  const upperRotation: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.multiply(
      frame.parent.rotation,
      setup.rest.upper.rotation,
    );
  const rad: number = Math.PI / 180;
  // The contact is on its site within the region's disc and the model's own
  // tolerance, metres: what the trajectory's admission accepts (a site
  // missed only past `HumanArmTrajectoryModel.TOLERANCE` beyond its disc), so a zero disc is not
  // asked to hold to the rounding of the fit.
  // A touch is met exactly (`HUMAN_ARM_TRAJECTORY_TOUCH`).
  const reach: number =
    site.touch === true
      ? HUMAN_ARM_TRAJECTORY_TOUCH / 1000
      : site.disc + HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000;
  // The pairs' cut (`HumanArmTrajectoryPairs.deepest`) that leaves unread
  // only pairs whose bounding spheres show them shallower than a refusal,
  // the skin and the tolerance: the candidate's verdict reads no other.
  const refuses: number = -(
    HUMAN_ARM_TRAJECTORY_SKIN + HUMAN_ARM_TRAJECTORY_TOLERANCE
  );
  // A probe's step past this refuses the candidate, millimetres.
  const limit: number =
    from === undefined
      ? Infinity
      : prepareStepLimit(c)(interval) +
        HUMAN_ARM_TRAJECTORY_TOLERANCE;
  // What a candidate is read with, each prepared once with the frames.
  const priorAt:
    | ReturnType<ReturnType<typeof preparePlaceHumanArm>>
    | undefined =
    from === undefined
      ? undefined
      : preparePlaceHumanArm(setup)(c.frames[a]![from]!);
  const resolve: ReturnType<ReturnType<typeof prepareResolveHumanArmChain>> =
    prepareResolveHumanArmChain(setup)(frame);
  const pad: ReturnType<typeof humanArmTrajectoryPairsPreparePad> =
    humanArmTrajectoryPairsPreparePad(site.contact);
  const shoulderOf: ReturnType<typeof prepareSolveHumanArmShoulder> =
    prepareSolveHumanArmShoulder(setup);
  const decode: ReturnType<typeof prepareDecodeHumanArm> =
    prepareDecodeHumanArm(setup);
  const encode: ReturnType<typeof prepareEncodeHumanArm> =
    prepareEncodeHumanArm(setup);
  const held: ReturnType<typeof prepareHumanContactFreedomHeld> =
    prepareHumanContactFreedomHeld(site.freedom);
  const turning = site.freedom?.type === "slab" && site.freedom.turn !== undefined
    ? AutoMovieEngineQuaternion.prepareAxisAngle(site.freedom.normal)
    : undefined;
  const slid: ReturnType<typeof prepareHumanContactFreedomPoint> =
    prepareHumanContactFreedomPoint(site.point, site.rotation, site.freedom);
  const geometryAt: ReturnType<
    ReturnType<typeof preparePlaceHumanArmGeometry>
  > = preparePlaceHumanArmGeometry(setup, true)(frame);
  const travel: ReturnType<typeof prepareReadHumanArmTravelStep> | undefined =
    after === undefined
      ? undefined
      : prepareReadHumanArmTravelStep(before, after);
  const swing: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle(hinge);
  // The swivel of the hand's own chain, whose end offset is the rest's.
  const handChain: ReturnType<IHumanArmSwivelChain["chain"]> = swivel.chain(
    setup.rest.hand.translation,
  );
  // The pairs, the embedded corners and the sweep this interval reads.
  const deepest: ReturnType<
    ReturnType<typeof humanArmTrajectoryPairsPrepareDeepest>
  > = humanArmTrajectoryPairsPrepareDeepest(c, a, refuses)(k);
  const embedded: ReturnType<
    ReturnType<typeof prepareEmbedded>
  > = prepareEmbedded(c, a, refuses)(k);
  const links:
    | ReturnType<ReturnType<typeof humanArmTrajectorySweepPrepareLinks>>
    | undefined =
    from === undefined
      ? undefined
      : humanArmTrajectorySweepPrepareLinks(c, a)(interval, [interval + 1]);
  // A swivel about the shoulder-to-contact axis carries the elbow on a
  // circle (Tolani, Goswami and Badler 2000, section 3.2), so a candidate's
  // elbow lies at least the chord 2 r sin(offset / 2) from the branch's
  // centre, up to the chart's draw-back near the antipode, which moves the
  // elbow at most the upper arm's length times `AutoMovieEngineRomTolerance` (`slack`).
  // The step is a rigid reading of the elbow's place in this frame
  // (`readHumanArmTravelStep`), so the candidate's step is at least
  // that chord, less the centre's own step and the slack: past the offset
  // where that exceeds the step limit, a candidate whose shoulder its ranges
  // leave as the circle places it is refused by its elbow's step before its
  // forward kinematics, probes and pairs are read.
  const slack: number =
    AutoMovieEngineVector3.length(setup.rest.lower.translation) *
    AutoMovieEngineRomTolerance *
    rad;
  function beyond(branch: IBranch, swivel: number): boolean {
    if (branch.circle === undefined) return false;
    const offset: number =
      Math.abs(((((swivel - branch.center) % 360) + 540) % 360) - 180) * rad;
    return (
      1000 *
        (2 * (branch.circle.radius - slack) * Math.sin(offset / 2) -
          2 * slack -
          branch.circle.step) >
      limit
    );
  }
  return (reference: readonly number[]): number[][] => {
    const prior: IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =
      priorAt?.(reference);
    const chainBefore: ReturnType<typeof resolve> = resolve(reference);
    const contact: IAutoMovieVector3 = pad(chainBefore);
    const above: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      chainBefore.upper,
      setup.rest.lower.rotation,
    );
    const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(above),
      AutoMovieEngineVector3.subtract(contact, chainBefore.elbow),
    );
    const link: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      swing(-rigAngle(reference[3]!)!),
      local,
    );
    const root: IAutoMovieHingedChainGeometry["upper"] = {
      worldPosition: chainBefore.shoulder,
      worldRotation: upperRotation,
    };
    const wanted: IAutoMovieQuaternion = shoulderOf(reference);
    // The branches that put the elbow-to-contact link's end at a point.
    function branchesOf(
      chain: ReturnType<typeof AutoMovieEngineHingedArmSwivel.prepare>,
      point: IAutoMovieVector3,
      hand?: IAutoMovieQuaternion,
    ): IBranch[] {
      const target: IAutoMovieHingedArmSwivel.IPreparedTarget = chain(
        root,
      ).target(point, range);
      const out: IBranch[] = [];
      for (const stop of target.branches() ?? []) {
        if (stop.shortfall > reach) continue;
        const turn: IAutoMovieHingedArmSwivel.IHarmonic | undefined =
          target.harmonic?.(stop.theta);
        if (turn === undefined) continue;
        out.push({
          angle: (stop.theta / rad) * sign + neutral,
          center:
            (2 * Math.atan2(dot(wanted, turn.sine), dot(wanted, turn.cosine))) /
            rad,
          pose: turn.pose(),
          hand,
        });
      }
      return out;
    }
    // The hand as it stood, and as the site asks it, turned to the twist it
    // stood at by the site's free turns (`prepareHumanContactFreedomHeld`).
    const hands: IAutoMovieQuaternion[] =
      site.rotation === undefined
        ? [chainBefore.hand]
        : [chainBefore.hand, held(site.rotation, chainBefore.hand)];
    const branches: IBranch[] = [
      ...branchesOf(
        swivel.chain(link),
        site.point,
      ),
      ...hands.flatMap(handBranches),
    ];
    function handBranches(hand: IAutoMovieQuaternion): IBranch[] {
      return branchesOf(
        handChain,
        AutoMovieEngineVector3.subtract(
          // The site's point as that hand moves it round a ball; a slide along
          // a bar starts at the site itself.
          slid(site.point, hand),
          AutoMovieEngineQuaternion.rotateVector(hand, site.contact),
        ),
        hand,
      );
    }
    // The arm's coordinates at a swivel of a branch, before its ranges.
    function raw(branch: IBranch, swivel: number): number[] {
      const arm: IAutoMovieMotionHumanArmClearance.IArm = decode(
        reference,
        branch.pose(swivel).upper,
      );
      return encode({
        ...arm,
        lower: [branch.angle, arm.lower[1], arm.lower[2]],
      });
    }
    // Travel relative to the arm's base in the interval's original direction.
    function stepped(before: IAutoMovieVector3, here: IAutoMovieVector3): number {
      return AutoMovieEngineVector3.length(
        forward ? travel!(before, here) : travel!(here, before),
      );
    }
    function withTravel(candidates: IBranch[]): IBranch[] {
      return prior === undefined
        ? candidates
        : candidates.map((branch: IBranch): IBranch => {
            const centre: IAutoMovieVector3 = resolve(
              raw(branch, branch.center),
            ).elbow;
            const opposite: IAutoMovieVector3 = resolve(
              raw(branch, branch.center + 180),
            ).elbow;
            return {
              ...branch,
              circle: {
                radius: AutoMovieEngineVector3.distance(centre, opposite) / 2,
                step: stepped(prior.elbow, centre),
              },
            };
          });
    }
    function check(branch: IBranch, swivel: number): number[] | undefined {
      const unranged: number[] = raw(branch, swivel);
      const inRange: number[] = ranged(unranged);
      if (
        inRange[0] === unranged[0] &&
        inRange[1] === unranged[1] &&
        inRange[2] === unranged[2] &&
        beyond(branch, swivel)
      )
        return undefined;
      let q: number[] = inRange;
      let chain: ReturnType<typeof resolve>;
      if (branch.hand === undefined) chain = resolve(q);
      else {
        // Distal projection changes the forearm twist and wrist only.
        const proximal: ReturnType<typeof resolve.proximal> =
          resolve.proximal(q);
        q = distal(proximal.upper, branch.hand, q);
        chain = resolve.fromProximal(q, proximal);
      }
      const palm: IAutoMovieVector3 = pad(chain);
      if (
        AutoMovieEngineVector3.distance(palm, slid(palm, chain.hand)) > reach
      )
        return undefined;
      // A site that declares its contact's freedom holds the hand's frame in
      // every other turn (`HumanArmTrajectoryTerms.TURN`), and the swivel is the
      // arm's one freedom: a candidate whose wrist its range turns off the asked
      // attitude keeps the contact's point but not the hand's frame, and is
      // refused. A site with no declared freedom leaves the turn to the
      // objective.
      if (
        site.freedom !== undefined &&
        site.rotation !== undefined &&
        humanArmTrajectoryPairsAngle(
          chain.hand,
          held(site.rotation, chain.hand),
        ) > AutoMovieEngineRomTolerance
      )
        return undefined;
      // The elbow and wrist probes are the joint origins. Check their exact
      // steps before placing the surface probes needed by the collision test.
      if (
        prior !== undefined &&
        (1000 * stepped(prior.elbow, chain.elbow) > limit ||
          1000 * stepped(prior.wrist, chain.wrist) > limit)
      )
        return undefined;
      const placed: IAutoMovieMotionHumanArmGeometry.IPlaced = geometryAt(
        chain,
      );
      if (
        prior !== undefined &&
        1000 *
          stepped(
            prior.probes[HUMAN_ARM_TIP_PROBE]![0],
            placed.probes[HUMAN_ARM_TIP_PROBE]![0],
          ) >
          limit
      )
        return undefined;

      const start: IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =
        prior === undefined ? undefined : forward ? prior : placed;
      const end: IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =
        prior === undefined ? undefined : forward ? placed : prior;

      // A pair refuses only past the skin and the tolerance, so a pair whose
      // bounding sphere shows it short of that is left unread (`refuses`).
      for (const pair of deepest(placed, rejectsPair))
        if (rejectsPair(pair.short)) return undefined;
      for (const pair of embedded(placed))
        if (rejectsPair(pair.short)) return undefined;
      // One frame step, its colliders' cast, as the frame grid reads it.
      if (start !== undefined && end !== undefined) {
        const step: IAutoMovieMotionHumanArmGeometry.IPlaced[] = [];
        step[interval] = start;
        step[interval + 1] = end;
        for (const sweep of links!(step, {
          at: interval + 1,
          placed: end,
          path: [{ at: interval + 1, placed: end }],
        }))
          if (
            1000 * (sweep.lower - sweep.clear) >
            HUMAN_ARM_TRAJECTORY_TOLERANCE
          )
            return undefined;
      }
      return accept === undefined || accept(q) ? q : undefined;
    }
    function search(candidates: readonly IBranch[]): number[][] {
      if (from === undefined) {
        // A terminal site's circular runs can be disconnected. A midpoint of
        // each sampled run leaves the largest angular interval to its ends,
        // and each retained center still undergoes actual FK and sweep checks.
        const out: number[][] = [];
        for (const branch of candidates) {
          const samples: (number[] | undefined)[] = [];
          for (
            let turn: number = 0;
            turn < 360;
            turn += AutoMovieEngineHingedArmSwivel.STEP
          )
            samples.push(check(branch, branch.center + turn));
          let gap: number = 0;
          while (gap < samples.length && samples[gap] !== undefined) ++gap;
          if (gap === samples.length) {
            out.push(samples[0]!);
            continue;
          }
          let run: number = 0;
          for (let j: number = 1; j <= samples.length; ++j) {
            const i: number = (gap + j) % samples.length;
            if (samples[i] !== undefined) {
              ++run;
              continue;
            }
            if (run > 0)
              out.push(
                samples[
                  (i - 1 - Math.floor((run - 1) / 2) + samples.length) %
                    samples.length
                ]!,
              );
            run = 0;
          }
        }
        return out;
      }
      for (
        let offset: number = 0;
        offset <= 180;
        offset += AutoMovieEngineHingedArmSwivel.STEP
      ) {
        for (const branch of candidates) {
          const positive: number[] | undefined = check(
            branch,
            branch.center + offset,
          );
          if (positive !== undefined) return [positive];
          if (offset === 0 || offset === 180) continue;
          const negative: number[] | undefined = check(
            branch,
            branch.center - offset,
          );
          if (negative !== undefined) return [negative];
        }
      }
      return [];
    }
    const preferred: number[][] = search(withTravel(branches));
    if (preferred.length !== 0 || turning === undefined ||
      site.rotation === undefined || site.freedom?.type !== "slab")
      return preferred;
    const fromHand: IAutoMovieQuaternion = (hands[1] ?? hands[0])!;
    const asked: IAutoMovieQuaternion = site.rotation;
    for (const angles of sampleHumanContactTurnSector(site.freedom)) {
      const turns: IBranch[] = angles
        .map((angle) => AutoMovieEngineQuaternion.multiply(asked, turning(angle)))
        .filter((hand) => hands.every((priorHand) =>
          humanArmTrajectoryPairsAngle(hand, priorHand) > AutoMovieEngineRomTolerance,
        ))
        .map((hand) => ({ hand, change: humanArmTrajectoryPairsAngle(fromHand, hand) }))
        .sort((a, b) => a.change - b.change)
        .flatMap(({ hand }) => handBranches(hand));
      const candidates: number[][] = search(withTravel(turns));
      if (candidates.length !== 0) return candidates;
    }
    return [];
  };
}

/**
 * A reachable flexion root and its nearest shoulder swivel in degrees.
 */
interface IBranch {
  /**
   * Clinical elbow flexion, degrees.
   */
  angle: number;
  /**
   * Swivel nearest the incoming shoulder, degrees.
   */
  center: number;
  /**
   * Native shoulder pose at a swivel, degrees.
   */
  pose: IAutoMovieHingedArmSwivel.IPoseResult;
  /**
   * World hand attitude for a wrist-targeted circle.
   */
  hand?: IAutoMovieQuaternion;
  /**
   * The elbow's circle about the swivel axis, prepared for continuation.
   */
  circle?: ICircle;
}

/**
 * A branch's elbow circle as a continuation reads it.
 */
interface ICircle {
  /**
   * The circle's radius, metres.
   */
  radius: number;
  /**
   * The elbow's step at the branch's centre from the frame before, metres.
   */
  step: number;
}

/**
 * Whether an established pair's depth exceeds the same admission slack.
 */
function rejectsPair(short: number): boolean {
  return short - HUMAN_ARM_TRAJECTORY_SKIN > HUMAN_ARM_TRAJECTORY_TOLERANCE;
}

/**
 * Inner product of quaternion coefficients in the native swivel harmonic.
 */
function dot(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}
