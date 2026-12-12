import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanColliderPlacementPlace } from "../collider-placement/prepareHumanColliderPlacementPlace";
import { prepareUnresolvedHumanSpanTravel } from "../prepared-motion-travel/prepareUnresolvedHumanSpanTravel";
import type { CertifyHumanHandSequenceDistance as Distance } from "./CertifyHumanHandSequenceDistance";
import type { ICertifyHumanHandSequencePair as IPair } from "./ICertifyHumanHandSequencePair";
import type { IHumanClearance } from "./IHumanClearance";
import { certifyHumanHandSequenceBlocked as blocked } from "./certifyHumanHandSequenceBlocked";

/**
 * Certify one hand's own cross-digit pairs by conservative advancement.
 *
 * Wrist motion is common to the pair and cancels. Use the same articulation
 * bounds as the limb certificate, derived from FCL ae86ecde (BSD-3-Clause),
 * `include/fcl/math/motion/tbv_motion_bound_visitor-inl.h`. Refine by the
 * unresolved pair's spatial travel so fast fingers can certify between frames.
 */
export function certifyHumanHandSequence(
  { body, entry, offset }: IAutoMovieMotionHumanActionContext,
  digits: readonly (readonly AutoMovieHumanoidBone[])[],
  tracks: readonly IAutoMovieMotionHumanPreparedJoint[],
  poses: readonly IAutoMoviePose[],
  start: number,
  end: number,
  tolerance: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const segments: readonly IAutoMovieMotionHumanColliders.ISegment[] = body.colliders.segments;
  const sides: number[] = segments.map(
    (segment: IAutoMovieMotionHumanColliders.ISegment): number =>
      digits.findIndex((bones: readonly AutoMovieHumanoidBone[]): boolean =>
        bones.some(
          (bone: AutoMovieHumanoidBone): boolean => bone === segment.bone,
        ),
      ),
  );
  const held: boolean[] = sides.map((): boolean => false);
  const pairs: IPair[] = [];
  sides.forEach((digit: number, part: number): void => {
    if (digit === -1) return;
    for (let other: number = part + 1; other < sides.length; other++) {
      if (sides[other] === -1 || sides[other] === digit) continue;
      const distances: Distance[] = segments[part]!.shapes.flatMap(
        (a: IAutoMoviePhysicalShape): Distance[] =>
          segments[other]!.shapes.map((b: IAutoMoviePhysicalShape): Distance =>
            AutoMovieEnginePhysics.preparePhysicalShapePairDistance(a, b),
          ),
      );
      pairs.push({ part, other, distances });
      held[part] = true;
      held[other] = true;
    }
  });
  if (pairs.length === 0) return { success: true, value: undefined };

  const selected: readonly IAutoMovieMotionHumanColliders.ISegment[] = segments.filter(
    (_segment: IAutoMovieMotionHumanColliders.ISegment, index: number): boolean => held[index]!,
  );
  const place: ReturnType<typeof prepareHumanColliderPlacementPlace> = prepareHumanColliderPlacementPlace(
    selected,
  );
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(body, selected.map(
    (segment: IAutoMovieMotionHumanColliders.ISegment): AutoMovieHumanoidBone => segment.bone as AutoMovieHumanoidBone,
  ));
  const clearance: IHumanClearance = {
    pairs,
    held,
    rooms: (pose: IAutoMoviePose): number[] => {
      const frames: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRigidTransform>> = {};
      for (const placed of place(bones(pose))) frames[placed.bone] = placed.pose;
      return pairs.map(({ part, other, distances }: IPair): number => {
        const a: IAutoMovieRigidTransform = frames[segments[part]!.bone as AutoMovieHumanoidBone]!;
        const b: IAutoMovieRigidTransform = frames[segments[other]!.bone as AutoMovieHumanoidBone]!;
        return Math.min(...distances.map((distance: Distance): number => distance(a, b))) + tolerance;
      });
    },
  };
  const moves: IAutoMovieMotionHumanPrepared = {
    ...prepareHumanPart({ tracks }),
    end,
    interrupts: {},
  };
  const sample: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(body, moves);
  const poseOf: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body, entry.pose);
  const unresolved: ReturnType<typeof prepareUnresolvedHumanSpanTravel> =
    prepareUnresolvedHumanSpanTravel(body, clearance, [], tracks);

  for (const [index, pose] of poses.entries())
    if (clearance.rooms(pose).some((room: number): boolean => room < 0))
      return blocked(index, "the placed digit colliders overlap at a key");
  for (let time: number = start; time < end;) {
    const posture: IAutoMovieMotionHumanPosture = sample(
      time,
      [],
      undefined,
      entry.posture,
    );
    const rooms: readonly number[] = clearance.rooms(poseOf(posture));
    if (rooms.some((room: number): boolean => room < 0))
      return blocked(time, "the digit colliders overlap between keys", offset + time);
    let next: number = end;
    for (;;) {
      const travel: number | null = unresolved(
        { posture, start: time, end: next },
        rooms,
      );
      if (travel === null) break;
      const split: number = time + (next - time) / 2;
      if (
        travel <= AutoMovieEngineFilmTolerance.REFINEMENT ||
        split <= time ||
        split >= next
      )
        return blocked(time, "the joint curves do not certify clearance between digits", offset + time);
      next = split;
    }
    time = next;
  }
  return { success: true, value: undefined };
}
