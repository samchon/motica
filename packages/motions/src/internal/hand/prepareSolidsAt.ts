import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieGripKind,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanColliderPlacementPlaced } from "../collider-placement/IHumanColliderPlacementPlaced";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import { readProp } from "../grip/readProp";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanPostureBones } from "../reference-frames/prepareHumanPostureBones";
import type { ISolids } from "./ISolids";
import { digitBones } from "./digitBones";
import { placed } from "./placed";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

export function prepareSolidsAt(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTargetSite,
  side: AutoMovieHumanSide,
  t: number,
): IAutoMovieResult<ISolids, IAutoMovieMotionError, null> {
  const entity: string = target.entity ?? context.subject;
  if (entity === context.subject) {
    const own: readonly AutoMovieHumanoidBone[] = [
      `${side}Hand`,
      `${side}LowerArm`,
      ...digitBones(side),
    ];
    const beneath: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
      context.beneath?.length
        ? prepareHumanBeneathObservation(context)(t)
        : { success: true, value: context.entry.posture };
    if (!beneath.success) return beneath;
    const pose: ReturnType<typeof prepareHumanPostureBones> =
      prepareHumanPostureBones(context.body);
    const place: ReturnType<typeof prepareHumanColliderPlacement> =
      prepareHumanColliderPlacement(context.body);
    const index: number = AutoMovieEngineBoneIndex[`${side}Hand`];
    const bones: IAutoMovieResolvedBones = pose(beneath.value);
    const wrist: IAutoMovieResolvedBone = bones[index]!;
    return {
      ...beneath,
      value: {
        grip: "power",
        colliders: placed(
          place(bones).filter(
            (part: IHumanColliderPlacementPlaced): boolean =>
              !own.includes(part.bone),
          ),
        ),
        wrist: { point: wrist.worldPosition, rotation: wrist.worldRotation },
      },
    };
  }
  const bound: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader | undefined>> =
    readHumanValidation(context, () => readProp(context, entity), t);
  if (!bound.success) return bound;
  const prop: IAutoMovieMotionHumanPropReader | undefined = bound.value;
  if (prop !== undefined) {
    const shapes: readonly IAutoMoviePhysicalShape[] = prop.prop.shapes ?? [];
    if (shapes.length === 0)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "target",
        value: entity,
        reason: "the prop has no solid for the digits to close on",
        fix: "give the prop its physical shapes, or hold a hand shape with `shape`",
      }, context.offset + t);
    const grip: AutoMovieGripKind =
      prop.prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === target.site,
      )?.grip ?? "power";
    return readHumanValidation(context, (): ISolids => {
      const frame: IAutoMovieRigidTransform = prop.frame(context.offset + t);
      return {
        grip,
        colliders: shapes.map(
          (
            shape: IAutoMoviePhysicalShape,
          ): IAutoMovieCurlChainUntilContact.ICollider => ({ shape, frame }),
        ),
      };
    }, t);
  }
  const partner: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, entity, t);
  if (!partner.success) return partner;
  const performer: IAutoMovieMotionHumanPerformerReader = partner.value;
  const place: ReturnType<typeof prepareHumanColliderPlacement> =
    prepareHumanColliderPlacement(performer.body);
  const bones: ReturnType<IAutoMovieMotionHumanPerformerReader["prepareBones"]> =
    performer.prepareBones();
  return readHumanValidation(context, (): ISolids => ({
    grip: "power", colliders: placed(place(bones(context.offset + t))),
  }), t);
}
