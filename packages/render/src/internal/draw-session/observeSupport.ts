import { AutoMovieEngineCollision } from "@automovie/engine";
import type { IAutoMovieInspectionTrail } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderMotionTrailSource } from "../../draw/IAutoMovieRenderMotionTrailSource";
import { PLACED_FRAME_TOLERANCE } from "../collision-inspection/PLACED_FRAME_TOLERANCE";
import { readNativeRigidFrame } from "../collision-inspection/readNativeRigidFrame";
import { readRenderInspectionEntityPath } from "../inspection-identity/readRenderInspectionEntityPath";
import { pointOf } from "./pointOf";
import { readPlacedMatrix } from "./readPlacedMatrix";

/** Read one author-bound socket and its displayed support frame from the same pose. */
export function observeSupport(
  scene: THREE.Scene,
  binding: NonNullable<IAutoMovieRenderMotionTrailSource.IObservation["support"]>,
): IAutoMovieInspectionTrail.ISupport {
  const socket = readPlacedMatrix(scene, binding.socket);
  const frame = readNativeRigidFrame(
    readPlacedMatrix(scene, binding.support),
    PLACED_FRAME_TOLERANCE,
  );
  if (socket === undefined || frame === undefined) return { success: false };
  const observed: THREE.Vector3 = new THREE.Vector3().setFromMatrixPosition(
    socket,
  );
  const result = AutoMovieEngineCollision.measurePlacedContact({
    kind: "support",
    path: "motion-trail-support",
    sample: { point: pointOf(observed), frame, anchor: binding.anchor },
    maxGap: 0,
    maxSlip: 0,
  });
  if (result.value.type !== "measured" || result.value.kind !== "support") return { success: false };
  return {
    success: true,
    path: readRenderInspectionEntityPath({
      root: scene,
      object: binding.support,
    }),
    local: result.value.local,
    gap: result.value.gap,
    slip: result.value.slip,
  };
}
