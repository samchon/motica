import type { Object3D } from "three";

import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksSupportPhase } from "../../scene/IAutoMovieRenderSelectPlacedChecksSupportPhase";
import { isDisplayed } from "../camera-inspection/isDisplayed";
import { isInstancedMesh } from "../three-kinds/isInstancedMesh";
import { isMesh } from "../three-kinds/isMesh";
import { POLYGON_CONTACT_PARTS } from "./POLYGON_CONTACT_PARTS";
import { contactPartOwnsSocket } from "./contactPartOwnsSocket";

/** Bind shallow contact to the role's exact drawn parts and active film range. */
export function bindContactAllowance(
  scene: Object3D,
  window: Pick<IAutoMovieRenderSelectPlacedChecksSupportPhase, "from" | "to" | "contactParts">,
  bound: readonly [Object3D, Object3D],
): IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance | undefined {
  const first: Object3D = window.contactParts?.first ?? POLYGON_CONTACT_PARTS.get(bound[0]) ?? bound[0];
  const second: Object3D = window.contactParts?.second ?? POLYGON_CONTACT_PARTS.get(bound[1]) ?? bound[1];
  const firstJoints: readonly string[] | undefined = window.contactParts?.firstJoints;
  const secondJoints: readonly string[] | undefined = window.contactParts?.secondJoints;
  if (
    first === second ||
    !isMesh(first) || !isMesh(second) ||
    isInstancedMesh(first) || isInstancedMesh(second) ||
    !contactPartOwnsSocket(first, bound[0], firstJoints) ||
    !contactPartOwnsSocket(second, bound[1], secondJoints) ||
    !isDisplayed(scene, first) || !isDisplayed(scene, second)
  )
    return undefined;
  return {
    first,
    second,
    startSeconds: window.from,
    endSeconds: window.to,
    maxPenetration: 0.015,
    ...(firstJoints === undefined ? {} : { firstJoints }),
    ...(secondJoints === undefined ? {} : { secondJoints }),
  };
}
