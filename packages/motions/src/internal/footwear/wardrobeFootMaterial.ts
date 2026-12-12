import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { HUMAN_ARM_CLEARANCE_DIGITS } from "../arm-clearance/HUMAN_ARM_CLEARANCE_DIGITS";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanColliderPlacementPlace } from "../collider-placement/prepareHumanColliderPlacementPlace";
import type { IWardrobeFootMaterialWitness } from "./IWardrobeFootMaterialWitness";
import type { IMaterialPair } from "./wardrobe-foot-material/IMaterialPair";

/**
 * Bind the garment and chair solids to the body's displayed material parts.
 *
 * When `entryFootwear` is supplied, any pair that already overlaps deeper than
 * its film tolerance in the action's immutable entry state keeps that entered
 * depth as its baseline floor rather than refusing `t = 0`, while every pair
 * that entered clear keeps strict rigid/self tolerance. An omitted footwear
 * frame checks only leg feasibility against the same material pairs.
 *
 * An attached shoe admits contact only with the gripping hand and digits.
 * The released shoe retains only those pairs' entered depth, which decays
 * as the fingers open. All other pairs keep ordinary collision admission.
 * @see https://github.com/moveit/moveit2/blob/7c7fcaefc/moveit_core/collision_detection_fcl/src/collision_common.cpp#L121-L145
 */
export function wardrobeFootMaterial(
  context: IAutoMovieMotionHumanActionContext,
  hand: AutoMovieHumanSide,
  side: AutoMovieHumanSide,
  shoe: IAutoMovieMotionHumanProp,
  entryFootwear?: IAutoMovieRigidTransform,
  chair?: IAutoMovieMotionHumanColliders.IExternal,
) {
  const segments = context.body.colliders.segments;
  const indexed = segments.map(({ bone }, index) => ({ bone, index }));
  const arms = indexed.filter(({ bone }) =>
    bone === `${hand}UpperArm` ||
    bone === `${hand}LowerArm` ||
    bone === `${hand}Hand` ||
    (bone.startsWith(hand) && HUMAN_ARM_CLEARANCE_DIGITS.test(bone)),
  );
  const legs = indexed.filter(({ bone }) =>
    /^(left|right)(UpperLeg|LowerLeg|Foot|Toes)$/.test(bone),
  );
  const parts = [...arms, ...legs];
  const place = prepareHumanColliderPlacementPlace(
    parts.map(({ index }) => segments[index]!),
    (_segment, index) => parts[index]!.index,
  );
  const placeLegs: typeof place = prepareHumanColliderPlacementPlace(
    legs.map(({ index }) => segments[index]!),
    (_segment, index): number => legs[index]!.index,
  );
  const workingLeg: ReadonlySet<number> = new Set(legs.filter(({ bone }) => bone.startsWith(side)).map(({ index }) => index));
  const oppositeLeg: ReadonlySet<number> = new Set(legs.filter(({ bone }) => !bone.startsWith(side)).map(({ index }) => index));
  const graspLinks: ReadonlySet<number> = new Set(arms.filter(({ bone }) => bone === `${hand}Hand` || HUMAN_ARM_CLEARANCE_DIGITS.test(bone)).map(({ index }) => index));
  const pairDepth = AutoMovieEngineFilmTolerance.SELF;
  const solidDepth = AutoMovieEngineFilmTolerance.RIGID;
  const shoeIndex: number = segments.length;
  const chairIndex: number = shoeIndex + 1;
  const pairs: IMaterialPair[] = [];
  for (const { bone, index } of arms)
    for (const leg of legs)
      if (context.body.tangle.related[index]?.[leg.index] !== true)
        bind(index, bone, segments[index]!.shapes, leg.index, leg.bone,
          segments[leg.index]!.shapes, pairDepth);
  for (const { bone, index } of legs)
    if (workingLeg.has(index))
      for (const leg of legs)
        if (oppositeLeg.has(leg.index) && context.body.tangle.related[index]?.[leg.index] !== true)
          bind(index, bone, segments[index]!.shapes, leg.index, leg.bone,
            segments[leg.index]!.shapes, pairDepth);
  for (const { bone, index } of parts) {
    bind(
      index,
      bone,
      segments[index]!.shapes,
      shoeIndex,
      shoe.subject,
      shoe.shapes ?? [],
      solidDepth,
    );
    if (chair !== undefined && !bone.endsWith("UpperLeg"))
      bind(index, bone, segments[index]!.shapes, chairIndex, chair.subject,
        chair.shapes, solidDepth);
  }
  if (chair !== undefined)
    bind(shoeIndex, shoe.subject, shoe.shapes ?? [], chairIndex,
      chair.subject, chair.shapes, solidDepth);
  const legsOnly: readonly IMaterialPair[] = pairs.filter(({ a, b }) =>
    (workingLeg.has(a) && oppositeLeg.has(b)) ||
    (b === chairIndex && (workingLeg.has(a) || oppositeLeg.has(a))),
  );
  const touches = pairs.filter(({ a, b }) => b === shoeIndex && graspLinks.has(a));
  const touchPairs = new Set(touches);

  if (entryFootwear !== undefined) {
    const entryBones: IAutoMovieResolvedBones = preparePoseBones(context.body)(
      context.entry.pose,
    );
    const entryFrames: (IAutoMovieRigidTransform | undefined)[] = [];
    for (const { prepared, pose } of place(entryBones))
      entryFrames[prepared] = pose;
    entryFrames[shoeIndex] = entryFootwear;
    entryFrames[chairIndex] = chair?.pose;
    for (const pair of pairs) {
      const first: IAutoMovieRigidTransform | undefined = entryFrames[pair.a];
      const second: IAutoMovieRigidTransform | undefined = entryFrames[pair.b];
      if (first === undefined || second === undefined) continue;
      const entryGap: number = pair.read(first, second, -pair.tolerance);
      if (entryGap < -pair.tolerance) pair.tolerance = -entryGap + 1e-9;
    }
  }

  return Object.assign(check, { prepareRelease });

  function framesAt(
    bones: IAutoMovieResolvedBones,
    footwear: IAutoMovieRigidTransform | undefined,
  ): (IAutoMovieRigidTransform | undefined)[] {
    const frames: (IAutoMovieRigidTransform | undefined)[] = [];
    for (const { prepared, pose } of (footwear === undefined ? placeLegs : place)(bones)) frames[prepared] = pose;
    frames[shoeIndex] = footwear;
    frames[chairIndex] = chair?.pose;
    return frames;
  }

  function check(
    bones: IAutoMovieResolvedBones,
    footwear?: IAutoMovieRigidTransform,
    grasped: boolean = false,
  ): IWardrobeFootMaterialWitness | undefined {
    return judge(framesAt(bones, footwear), footwear === undefined ? legsOnly : pairs, grasped);
  }

  function prepareRelease(
    bones: IAutoMovieResolvedBones,
    footwear: IAutoMovieRigidTransform,
  ): (bones: IAutoMovieResolvedBones, footwear: IAutoMovieRigidTransform, progress: number) => IWardrobeFootMaterialWitness | undefined {
    const frames = framesAt(bones, footwear);
    const depth = new Map<IMaterialPair, number>();
    for (const pair of touches) {
      const link = frames[pair.a];
      if (link === undefined) continue;
      const gap = pair.read(link, footwear, -pair.tolerance);
      if (gap < -pair.tolerance) depth.set(pair, -gap - pair.tolerance);
    }
    return (bones, footwear, progress) => judge(
      framesAt(bones, footwear), pairs, false, depth, 1 - progress,
    );
  }

  function judge(
    frames: readonly (IAutoMovieRigidTransform | undefined)[],
    selected: readonly IMaterialPair[],
    grasped: boolean,
    releaseDepth?: ReadonlyMap<IMaterialPair, number>,
    release: number = 0,
  ): IWardrobeFootMaterialWitness | undefined {
    let clash: IWardrobeFootMaterialWitness | undefined;
    for (const pair of selected) {
      if (grasped && touchPairs.has(pair)) continue;
      const { a, b, read, parts } = pair;
      const first: IAutoMovieRigidTransform | undefined = frames[a];
      const second: IAutoMovieRigidTransform | undefined = frames[b];
      if (first === undefined || second === undefined) continue;
      const tolerance = pair.tolerance + release * (releaseDepth?.get(pair) ?? 0);
      const guard: number = -tolerance - (clash?.excess ?? 0);
      const gap: number = read(first, second, guard);
      if (gap < guard) clash = { parts, gap, excess: -gap - tolerance };
    }
    return clash;
  }

  function bind(
    a: number,
    aName: string,
    aShapes: readonly IAutoMoviePhysicalShape[],
    b: number,
    bName: string,
    bShapes: readonly IAutoMoviePhysicalShape[],
    tolerance: number,
  ): void {
    for (const first of aShapes)
      for (const second of bShapes)
        pairs.push({
          a,
          b,
          tolerance,
          parts: `${aName}/${first.id} and ${bName}/${second.id}`,
          read: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(first, second),
        });
  }
}
