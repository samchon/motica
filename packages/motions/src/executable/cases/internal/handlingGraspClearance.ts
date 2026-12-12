import { AutoMovieEngineFilmTolerance, AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanVerdicts } from "../../../audit/AutoMovieMotionHumanVerdicts";
import { prepareHumanColliderPlacementPlace } from "../../../internal/collider-placement/prepareHumanColliderPlacementPlace";
import type { IMotionCaptureCase } from "../../internal/IMotionCaptureCase";
import { everydayVerdicts } from "./everydayVerdicts";

const ARM: ReadonlySet<string> = new Set([
  "rightUpperArm",
  "rightLowerArm",
  "rightHand",
]);

/**
 * Read the displayed upper arm, forearm and palm against the person and the
 * glass capsule at twice the film rate and at the exact grasp keys.
 */
export function handlingGraspClearance(
  body: IAutoMovieMotionHumanBody,
  glass: IAutoMoviePhysicalShapeCapsule,
  bonesAt: (t: number) => IAutoMovieResolvedBones,
  propAt: (t: number) => IAutoMovieRigidTransform,
  start: number,
  end: number,
  keys: readonly number[],
): IMotionCaptureCase.IVerdict[] {
  const self = AutoMovieMotionHumanVerdicts.prepareTangle(body);
  const arm = prepareHumanColliderPlacementPlace(
    body.colliders.segments.filter(({ bone }) => ARM.has(bone)),
    ({ shapes }) =>
      shapes.map((shape) => AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, glass)),
  );
  const count: number = Math.max(1, Math.ceil(48 * (end - start)));
  const times: Set<number> = new Set([
    ...Array.from({ length: count + 1 }, (_, i) => start + ((end - start) * i) / count),
    ...keys.filter((t: number): boolean => start <= t && t <= end),
  ]);
  let skin: number = 0;
  let rigid: number = 0;
  for (const time of times) {
    const bones: IAutoMovieResolvedBones = bonesAt(time);
    const prop: IAutoMovieRigidTransform = propAt(time);
    for (const { a, b, depth } of self(bones))
      if (ARM.has(a) || ARM.has(b)) skin = Math.max(skin, depth);
    // The closing digits have their own contact verdict with the glass.
    for (const { pose, prepared: distances } of arm(bones))
      for (const distance of distances) rigid = Math.max(rigid, -distance(pose, prop));
  }
  return [
    everydayVerdicts.within("grasp arm against the body", skin, AutoMovieEngineFilmTolerance.SELF, "mm"),
    everydayVerdicts.within("grasp arm against the glass", rigid, AutoMovieEngineFilmTolerance.RIGID, "mm"),
  ];
}
