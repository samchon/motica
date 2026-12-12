import {
  AutoMovieEngineRigidTransform,
  type AutoMovieEnginePhysicsFaceContactTypes,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieGeometryError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanCollidersPlaced } from "../../collider-placement/prepareHumanCollidersPlaced";
import type { IHumanColliderPlacementPlaced } from "../../collider-placement/IHumanColliderPlacementPlaced";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IMaterialBodyContact } from "./IMaterialBodyContact";

/** Admit a single receiving outline and reuse its binding for each body region. */
export function prepareHumanMaterialContactRegions(
  body: IAutoMovieMotionHumanBody,
  contact: IMaterialBodyContact,
): IAutoMovieResult<
  (names: readonly AutoMovieHumanoidBone[]) =>
    (bones: IAutoMovieResolvedBones, frame: IAutoMovieRigidTransform) =>
      IAutoMovieMotionHumanContactWindow.IMaterial | undefined,
  IAutoMovieMotionError,
  null
> {
  function finding(source: IAutoMovieGeometryError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "affordance",
      axis: source.path,
      value: source.value,
      reason: source.reason,
      fix: source.fix,
      source,
    }, source.location?.filmTime, source.location?.point, source.severity);
  }
  const warnings: IAutoMovieMotionError[] | undefined = contact.warnings?.map(finding);
  if (!contact.success)
    return { success: false, value: null, errors: contact.errors.map(finding), warnings };
  const bind: AutoMovieEnginePhysicsFaceContactTypes.PrepareShape = contact.value;
  type Queries = readonly ReturnType<typeof bind>[];
  function region(
    names: readonly AutoMovieHumanoidBone[],
  ): (bones: IAutoMovieResolvedBones, frame: IAutoMovieRigidTransform) =>
    IAutoMovieMotionHumanContactWindow.IMaterial | undefined {
    const placed: ReturnType<typeof prepareHumanCollidersPlaced<Queries>> =
      prepareHumanCollidersPlaced(body, names, (segment: IAutoMovieMotionHumanColliders.ISegment): Queries =>
        segment.shapes.map(bind),
      );
    function read(
      bones: IAutoMovieResolvedBones,
      frame: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanContactWindow.IMaterial | undefined {
      const segments: IHumanColliderPlacementPlaced<Queries>[] = placed(bones);
      if (segments.length === 0) return undefined;
      const relative: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> = AutoMovieEngineRigidTransform.prepareRelative(frame);
      let best: IAutoMovieMotionHumanContactWindow.IMaterial | undefined;
      for (const { bone, pose, prepared } of segments) {
        const inFace: IAutoMovieRigidTransform = relative(pose);
        for (const query of prepared) {
          const candidate:
            | AutoMovieEnginePhysicsFaceContactTypes.IContact
            | undefined = query(inFace);
          if (
            candidate !== undefined &&
            (best === undefined || candidate.clearance < best.clearance)
          )
            best = { ...candidate, bone, normal: HUMAN_MATERIAL_CONTACT_NORMAL };
        }
      }
      return best;
    }
    return read;
  }
  return { success: true, value: region, warnings };
}
