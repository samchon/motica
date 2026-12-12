import type {
  IAutoMovieBone,
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
  IAutoMovieSwingTwistResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKinematicsJointRotation } from "../../kinematics/AutoMovieEngineKinematicsJointRotation";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineMotionDistalTwist } from "../../motion/AutoMovieEngineMotionDistalTwist";
import { AutoMovieEngineMotionJointProjection } from "../../motion/AutoMovieEngineMotionJointProjection";
import type { AutoMovieEngineMotionJointProjectionReader } from "../../motion/AutoMovieEngineMotionJointProjectionReader";
import type { AutoMovieEngineMotionWristChord } from "../../motion/AutoMovieEngineMotionWristChord";
import { prepareClampJointToSkeletonOf } from "../joint-rom/prepareClampJointToSkeletonOf";
import { prepareToClinicalAngle } from "../joint-rom/prepareToClinicalAngle";
import { readJointRomConstraint } from "../joint-rom/readJointRomConstraint";
import type { Harmonic } from "./Harmonic";
import type { IEffectorHarmonic } from "./IEffectorHarmonic";
import type { IHarmonic } from "./IHarmonic";
import type { IMiss } from "./IMiss";
import type { IReading } from "./IReading";
import type { ISolution } from "./ISolution";
import type { PairReader } from "./PairReader";
import { TIE } from "./TIE";
import { prepareEffectorHarmonic } from "./prepareEffectorHarmonic";
import { prepareHarmonic } from "./prepareHarmonic";
import { prepareMissed } from "./prepareMissed";
import { sinusoidAt } from "./sinusoidAt";
import { sinusoidZeros } from "./sinusoidZeros";

/**
 * Prepare the solves of one chain, optionally retaining only the selected
 * candidate's actual projection.
 */
export function prepareSolveProjection(
  props: AutoMovieEngineMotionDistalTwist.IBody,
  paired: boolean,
): (request: AutoMovieEngineMotionDistalTwist.IRequest) => ISolution {
  // Each joint's clamp, handed in by a sweep that resolved it once for all
  // its candidates, or prepared once per skeleton and bone.
  const clampLower: (joint: IAutoMovieJointPose) => IAutoMovieJointPose =
    props.clamps?.lower ??
    prepareClampJointToSkeletonOf(
      props.lower,
      props.skeleton,
    );
  const clampEffector: (joint: IAutoMovieJointPose) => IAutoMovieJointPose =
    props.clamps?.effector ??
    prepareClampJointToSkeletonOf(
      props.effector,
      props.skeleton,
    );
  const preparedProject:
    | IAutoMoviePrepareJointRotationProjection.IProjector
    | undefined =
    props.projectEffector === undefined
      ? AutoMovieEngineMotionJointProjection.prepare({
          domain: {
            bone: props.effector,
            constraint: readJointRomConstraint(
              props.effector,
              props.skeleton.bones.find(
                (record: IAutoMovieBone): boolean =>
                  record.bone === props.effector,
              )?.constraint ?? null,
            ),
          },
          basis: props.effectorBasis,
          frame: props.effectorFrame,
          clamp: clampEffector,
        })
      : undefined;
  const project: AutoMovieEngineMotionJointProjectionReader =
    (preparedProject ?? props.projectEffector)!;
  const projectWithQuaternion: PairReader | undefined =
    props.projectEffectorWithQuaternion ?? preparedProject?.withQuaternion;
  const composeEffector: AutoMovieEngineKinematicsJointRotation.IComposer =
    AutoMovieEngineKinematicsJointRotation.prepareJointToQuaternionOnBasis(
      props.effectorBasis,
      props.effectorFrame,
    );
  const rest: IAutoMovieQuaternion = props.effectorRest;
  const restInverse: IAutoMovieQuaternion =
    props.effectorRestInverse ??
    AutoMovieEngineQuaternion.inverse(rest);
  const lowerRotation: AutoMovieEngineKinematicsJointRotation.IComposer =
    props.composeLower ??
    AutoMovieEngineKinematicsJointRotation.prepareJointToQuaternionOnBasis(
      props.lowerBasis,
      props.lowerFrame,
    );
  const decomposeLower: (
    q: IAutoMovieQuaternion,
  ) => IAutoMovieResolvedJointAngles =
    AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
      props.lowerBasis,
      props.lowerFrame,
    );
  const splitTwist: (
    rotation: IAutoMovieQuaternion,
  ) => IAutoMovieSwingTwistResult =
    AutoMovieEngineMath.prepareDecomposeSwingTwist(props.lowerBasis.twist);
  const toClinical: (rig: number | null) => number | null =
    prepareToClinicalAngle(props.lowerFrame?.twist);
  const restTwist: number | null = toClinical(0);

  // How far the effector, clamped to its range, shows its asked rotation.
  const chord: AutoMovieEngineMotionWristChord | undefined =
    projectWithQuaternion?.chord;
  const e: IAutoMovieJointAxes = props.effectorBasis;
  const fixed: AutoMovieEngineMotionDistalTwist.IPrepared =
    props.preparedEffector ??
    AutoMovieEngineMotionDistalTwist.prepare({
      effectorRest: props.effectorRest,
      effectorBasis: e,
      effectorFrame: props.effectorFrame,
    });
  const forAxis: (n: IAutoMovieVector3) => IHarmonic =
    prepareHarmonic(props.lowerBasis.twist);
  // Explicit F·A·T reads twist from minus the flexion/abduction matrix
  // entry and the flexion diagonal, as the inverse chart does.
  const charted: boolean = e.rotationOrder === "flexion-abduction-twist";
  const distal: boolean = e.twistPlacement === "distal";
  const readAbduction: IEffectorHarmonic | undefined = charted
    ? undefined
    : prepareEffectorHarmonic(forAxis, e.abduction, fixed.abduction());
  const readFlexion: IEffectorHarmonic | undefined =
    charted || !distal
      ? prepareEffectorHarmonic(forAxis, e.flexion, fixed.flexion())
      : undefined;
  const { cosine, sine }: AutoMovieEngineMotionDistalTwist.IZero = fixed.zero();
  const missed: (local: IAutoMovieQuaternion) => IMiss = prepareMissed(
    project,
    projectWithQuaternion,
    composeEffector,
    paired,
  );
  return (request: AutoMovieEngineMotionDistalTwist.IRequest): ISolution => {
    const placed: IAutoMovieQuaternion | undefined = request.effectorBaseRotation;
    const effectorRest: IAutoMovieQuaternion = placed ?? rest;
    const effectorRestInverse: IAutoMovieQuaternion =
      placed === undefined
        ? restInverse
        : AutoMovieEngineQuaternion.inverse(placed);

    function clampedAt(twist: number): IAutoMovieJointPose {
      return clampLower({ ...request.joint, twist });
    }
    function effectorOf(joint: IAutoMovieJointPose): IAutoMovieQuaternion {
      // The same three coordinates on this fixed basis/frame compose the
      // original articulation, so its already completed needed rotation is exact.
      const unchanged: boolean =
        Object.is(joint.flexion, request.joint.flexion) &&
        Object.is(joint.abduction, request.joint.abduction) &&
        Object.is(joint.twist, request.joint.twist);
      const carried: IAutoMovieQuaternion = unchanged
        ? needed
        : AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.inverse(
              AutoMovieEngineQuaternion.multiply(
                request.above,
                lowerRotation(joint),
              ),
            ),
            request.rotation,
          );
      return AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(effectorRestInverse, carried),
      );
    }

    // The start: the current twist plus the twist, about the mid bone's axis,
    // of the change from the effector's current rotation to the requested one.
    const articulated: IAutoMovieQuaternion =
      request.readArticulated?.() ?? lowerRotation(request.joint);
    const needed: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.inverse(
        AutoMovieEngineQuaternion.multiply(request.above, articulated),
      ),
      request.rotation,
    );
    const held: IAutoMovieQuaternion =
      request.readHeldRotation?.() ??
      AutoMovieEngineQuaternion.multiply(
        effectorRest,
        composeEffector(request.effector),
      );
    const { twist }: IAutoMovieSwingTwistResult =
      splitTwist(
        AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            needed,
            request.readHeldInverse?.(held) ??
              AutoMovieEngineQuaternion.inverse(held),
          ),
        ),
      );
    const turned: number =
      decomposeLower(
        AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(articulated, twist),
        ),
      ).twist ?? 0;
    // A continued solve starts from the twist it continues (Tolani, Goswami
    // and Badler 2000: the feasible value nearest the previous solution), not
    // from the estimate: the fit hands the forearm in at its hinge's own twist,
    // so the estimate reads the change from that twist, and for a hand turned
    // about half a turn from it the estimate falls on either side of the
    // barrier between the range's ends, frame by frame.
    const asked: number = request.reference ?? turned;
    const askedJoint: IAutoMovieJointPose = clampedAt(asked);
    const start: number = askedJoint.twist ?? 0;

    // K: the request seen from the mid bone's articulation before its twist.
    const untwisted: IAutoMovieQuaternion =
      request.readUntwisted?.() ??
      lowerRotation({ ...request.joint, twist: restTwist });
    // Both raw readers still ran. Equal components on this query's unchanged
    // above/request give the same original multiply-inverse-multiply result.
    const sameRawRotation: boolean =
      Object.is(articulated.x, untwisted.x) &&
      Object.is(articulated.y, untwisted.y) &&
      Object.is(articulated.z, untwisted.z) &&
      Object.is(articulated.w, untwisted.w);
    const K: IAutoMovieQuaternion = sameRawRotation
      ? needed
      : AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.inverse(
            AutoMovieEngineQuaternion.multiply(request.above, untwisted),
          ),
          request.rotation,
        );
    const x: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      K,
      e.flexion,
    );
    const flexion: IHarmonic | undefined = readFlexion?.(placed);
    const abduction: IHarmonic | undefined = readAbduction?.(placed);
    const [P, Q]: Harmonic[] = charted
      ? [
          flexion!(AutoMovieEngineQuaternion.rotateVector(K, e.abduction)),
          flexion!(x),
        ]
      : distal
        ? [
            abduction!(x),
            abduction!(AutoMovieEngineQuaternion.rotateVector(K, e.abduction)),
          ]
        : [abduction!(x), flexion!(x)];
    const [A, B, C]: number[] = [0, 1, 2].map(
      (i: number): number =>
        (charted ? -P![i]! : P![i]!) * cosine - Q![i]! * sine,
    );

    // The forearm's range, and the clinical twist of each solution inside it.
    const low: number = clampedAt(-1e6).twist ?? 0;
    const high: number = clampedAt(1e6).twist ?? 0;
    const E: Harmonic = [A!, B!, C!];

    // The candidate whose clamped effector misses least; between equals, the
    // nearest to the start.
    const startJoint: IAutoMovieJointPose =
      start === asked ? askedJoint : clampedAt(start);
    const startRead: IMiss = missed(effectorOf(startJoint));
    let chosen: number = start;
    let chosenJoint: IAutoMovieJointPose = startJoint;
    let chosenRead: IMiss = startRead;

    // A start the effector shows within TIE can be neither beaten, since no
    // miss is below zero, nor tied by a twist nearer to itself.
    if (startRead.miss <= TIE && startJoint.twist === start)
      return { joint: startJoint, projection: startRead.projection };
    const zeros: number[] = sinusoidZeros(E);

    // A continued solve keeps the start's basin (Tolani, Goswami and Badler
    // 2000: the feasible value nearest the previous solution), the basin of
    // the effector's twist share `φ = atan2(E, G)` beyond its clinical zero,
    // `E = R sin φ` the equation above and `G = R cos φ`: the wrist cannot
    // twist, so it misses its request by `|φ|` before its own range clamps.
    // `|φ|` peaks where `φ` is a half turn (the equation's root with `G < 0`)
    // and where `φ` turns back away from zero (`E G' - G E' = 0`, itself
    // first-order in the twist), so those twists bound the start's basin, in
    // closed form. Its least, at its other root, its other turning twist or a
    // range end it meets, sets the tolerance by the actual miss. The
    // least miss over every candidate jumps from one end of the range to the
    // other where an unreachable request's two ends cross, between two frames,
    // and a descent over sparse candidates hops a peak between neighbours;
    // the basin moves with the request instead.
    if (request.reference !== undefined) {
      const G: number[] = [0, 1, 2].map(
        (i: number): number =>
          (charted ? -P![i]! : P![i]!) * sine + Q![i]! * cosine,
      );
      // E G' - G E' = k0 + k1 cos r + k2 sin r (both first-order sinusoids).
      const turning: number[] = [
        B! * G[2]! - C! * G[1]!,
        A! * G[2]! - G[0]! * C!,
        G[0]! * B! - A! * G[1]!,
      ];
      const peaks: number[] = [];
      const troughs: number[] = [];
      for (const r of zeros) {
        const g: number = sinusoidAt(G, r);
        if (g !== 0)
          (g < 0 ? peaks : troughs).push(toClinical((r * 180) / Math.PI) ?? 0);
      }
      for (const r of sinusoidZeros(turning)) {
        // φ' = -(E G' - G E') / R², so φ'' there has the sign of
        // k1 sin r - k2 cos r: a peak of |φ| where it and φ differ in sign.
        const side: number =
          Math.atan2(sinusoidAt(E, r), sinusoidAt(G, r)) *
          (turning[1]! * Math.sin(r) - turning[2]! * Math.cos(r));
        if (side !== 0)
          (side < 0 ? peaks : troughs).push(
            toClinical((r * 180) / Math.PI) ?? 0,
          );
      }
      let below: number = -Infinity;
      let above: number = Infinity;
      for (const peak of peaks) {
        const under: number = peak + 360 * Math.floor((start - peak) / 360);
        below = Math.max(below, under);
        above = Math.min(above, under + 360);
      }
      const from: number = Math.max(low, below);
      const to: number = Math.min(high, above);
      const basin: number[] = [start];
      if (from === low) basin.push(low);
      if (to === high) basin.push(high);
      for (const trough of troughs) {
        const alias: number = trough - 360 * Math.round((trough - start) / 360);
        if (alias >= from && alias <= to) basin.push(alias);
      }
      // A twist listed twice reads the same miss again: it neither beats nor,
      // at its own distance, ties more nearly than it did.
      for (const twist of basin) {
        if (twist === chosen) continue;
        // A candidate the chord bound puts beyond the best miss and a second
        // tie width (the candidates' own rounding reserve below) can neither
        // win nor tie, so its projection is not read.
        const joint: IAutoMovieJointPose = clampedAt(twist);
        const demand: IAutoMovieQuaternion = effectorOf(joint);
        if (chord !== undefined) {
          const outside: number = chosenRead.miss + 2 * TIE;
          if (chord(demand) > outside * outside) continue;
        }
        const read: IMiss = missed(demand);
        if (
          read.miss < chosenRead.miss ||
          (read.miss === chosenRead.miss &&
            Math.abs(twist - start) < Math.abs(chosen - start))
        ) {
          chosen = twist;
          chosenJoint = joint;
          chosenRead = read;
        }
      }
      const ceiling: number = chosenRead.miss + TIE;
      if (startRead.miss <= ceiling)
        return { joint: startJoint, projection: startRead.projection };

      // Project the previous twist onto this branch's error band. At a simple
      // crossing its boundary approaches the start as the excess approaches
      // zero. Switching straight to the best candidate would jump in angle.
      // Dowell and Jarratt (1971) close the bracket from its two known scores.
      const direction: number = Math.sign(chosen - start);
      const travel: number = Math.abs(chosen - start);
      const readAt = (distance: number): IReading => {
        const joint: IAutoMovieJointPose = clampedAt(
          start + direction * distance,
        );
        return { distance, joint, read: missed(effectorOf(joint)) };
      };
      let inside: IReading | undefined;
      const { high: inBand } = AutoMovieEngineMath.bracketedCrossing({
        f: (distance: number): number => {
          const reading: IReading = readAt(distance);
          const error: number = reading.read.miss - ceiling;
          if (error <= 0) inside = reading;
          return error;
        },
        past: (error: number): boolean => error <= 0,
        low: 0,
        high: travel,
        known: {
          low: startRead.miss - ceiling,
          high: chosenRead.miss - ceiling,
        },
        tolerance: (TIE * 180) / Math.PI,
      });
      if (inBand === travel)
        return { joint: chosenJoint, projection: chosenRead.projection };
      // A boundary short of the travel is the last distance the crossing read
      // inside the band.
      const { joint, read }: IReading =
        inside !== undefined && inside.distance === inBand
          ? inside
          : readAt(inBand);
      return { joint, projection: read.projection };
    }

    const middle: number = (low + high) / 2;
    const candidates: number[] = [low, high];
    for (const r of zeros) {
      const clinical: number = toClinical((r * 180) / Math.PI) ?? 0;
      candidates.push(clinical - 360 * Math.round((clinical - middle) / 360));
    }
    // A candidate that clamps to a twist already read is the same pose: the
    // same miss, never strictly nearer, so it is not read again.
    const read: number[] = [startJoint.twist ?? 0];
    for (const twist of candidates) {
      const joint: IAutoMovieJointPose = clampedAt(twist);
      const clamped: number = joint.twist ?? 0;
      if (!read.every((other: number): boolean => other !== clamped)) continue;
      read.push(clamped);
      const demand: IAutoMovieQuaternion = effectorOf(joint);
      if (chord !== undefined) {
        // A candidate beyond even the nearest-start tie cannot win. Reserve
        // a second tie width for the original normalized Hamilton/atan2 score's
        // rounding. The lower bound is squared, so this needs no angle read.
        const outside: number = chosenRead.miss + 2 * TIE;
        if (chord(demand) > outside * outside) continue;
      }
      const missing: IMiss = missed(demand);
      if (
        missing.miss < chosenRead.miss - TIE ||
        (Math.abs(missing.miss - chosenRead.miss) <= TIE &&
          Math.abs(clamped - start) <
            Math.abs((chosenJoint.twist ?? 0) - start))
      ) {
        chosenJoint = joint;
        chosenRead = missing;
      }
    }
    return { joint: chosenJoint, projection: chosenRead.projection };
  };
}
