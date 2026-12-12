import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMoviePhysicalShapePairContact,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { humanQuadraticProgramSolve } from "../quadratic/humanQuadraticProgramSolve";
import { HUMAN_GRIP_PAD } from "./HUMAN_GRIP_PAD";
import { prepareHumanGripMaterial } from "./prepareHumanGripMaterial";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The wrist that keeps a pinch's palm out of the part it pinches.
 *
 * A grasp target places the wrist as if its part were a round bar
 * (`prepareHumanGraspHand`), so a wall broader than that bar can leave the
 * palm inside it while the thumb and index pads still meet its faces. Each
 * palm collider that enters a part collider deeper than the rigid give
 * (`AutoMovieEngineFilmTolerance.RIGID`) gives one row on the wrist's
 * translation `d`: `n · d >= depth`, with `n` the pair's separating direction
 * from the part toward the palm and `depth` its penetration, both the engine's
 * convex pair contact (GJK, then EPA when the cores overlap). Moving a convex
 * solid by `d` with `n · d >= depth` separates its projection on `n` from the
 * other's, so the rows are exact for a translation. The least translation that
 * meets every row is the quadratic program `min |d|^2` under them, solved by
 * the package's one program owner (`humanQuadraticProgramSolve`), as RAI
 * `0c7b94c` `src/KOMO/manipTools.cpp:ManipulationHelper::grasp_box` keeps the
 * palm's signed distance to the box an inequality of its pose and mink v1.4.0
 * `collision_avoidance_limit.py:CollisionAvoidanceLimit` stacks one
 * inequality row per colliding pair along its contact normal. The palm then
 * rests on the part's surface; the wrist keeps its rotation.
 *
 * The moved wrist is admitted only where the grip closes there with the
 * thumb's and the index's gaps within a pad's give (`HUMAN_GRIP_PAD`) and no
 * hand or digit collider entering the part (`prepareHumanGripMaterial`).
 * A wrist whose palm enters no part beyond the give is returned unchanged.
 * Refuses with `reach` (axis `hand`) and the translation's length, millimetres,
 * when the moved hand cannot close its pinch outside the material.
 */
export function prepareHumanGripPalmClear(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  target: IAutoMovieMotionHumanGrasp.ITarget,
): (wrist: IAutoMovieMotionHumanHand.IWrist, filmTime?: number) => IAutoMovieResult<IAutoMovieMotionHumanHand.IWrist, IAutoMovieMotionError, null> {
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const palm = body.colliders.segments.find(
    ({ bone }: { bone: string }): boolean => bone === hand,
  );
  if (palm === undefined)
    return (wrist) => ({ success: true, value: wrist });
  const socket: IAutoMovieRigidTransform = {
    position: palm.offset,
    rotation: palm.rotation,
  };
  const rigid: number = AutoMovieEngineFilmTolerance.RIGID;
  const pairs: readonly {
    contact: (
      poseA: IAutoMovieRigidTransform,
      poseB: IAutoMovieRigidTransform,
    ) => IAutoMoviePhysicalShapePairContact;
    frame: IAutoMovieRigidTransform;
  }[] = palm.shapes.flatMap((shape) =>
    target.colliders.map(({ shape: solid, frame }) => ({
      contact: AutoMovieEnginePhysics.prepareShapePairContact(shape, solid),
      frame,
    })),
  );
  return (wrist, filmTime) => {
    const palmFrame: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose({
        position: wrist.point,
        rotation: wrist.rotation,
      })(socket);
    const rows: IAutoMovieMotionHumanQuadraticProgram.IRow[] = [];
    for (const { contact, frame } of pairs) {
      const { distance, normal }: IAutoMoviePhysicalShapePairContact = contact(
        palmFrame,
        frame,
      );
      if (distance < -rigid)
        rows.push({
          index: [0, 1, 2],
          coef: [-normal.x, -normal.y, -normal.z],
          l: -distance,
          u: Infinity,
        });
    }
    if (rows.length === 0) return { success: true, value: wrist };
    const { x } = humanQuadraticProgramSolve({
      n: 3,
      band: 2,
      p: [Float64Array.of(1, 0, 0), Float64Array.of(1, 0), Float64Array.of(1)],
      q: Float64Array.of(0, 0, 0),
      rows,
    });
    const move: IAutoMovieVector3 = { x: x[0]!, y: x[1]!, z: x[2]! };
    const moved: IAutoMovieMotionHumanHand.IWrist = {
      point: AutoMovieEngineVector3.add(wrist.point, move),
      rotation: wrist.rotation,
    };
    const { joints, gaps } = prepareCloseHumanGrip(body, side, target.grip)(
      moved,
      target.colliders,
    );
    if (
      Math.abs(gaps.Thumb ?? Infinity) <= HUMAN_GRIP_PAD &&
      Math.abs(gaps.Index ?? Infinity) <= HUMAN_GRIP_PAD &&
      prepareHumanGripMaterial(body, side, target.colliders)(moved, joints)
    )
      return { success: true, value: moved };
    return refuseHumanMotion({
      kind: "reach",
      axis: "hand",
      value: 1000 * AutoMovieEngineVector3.length(move),
      reason:
        "the hand cannot close its pinch on the part without its palm or digits entering the part's material",
      fix: "grasp the part where the thumb and index reach its faces from outside the material",
    }, filmTime, moved.point);
  };
}
