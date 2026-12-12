import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import type { IPickUpLift } from "./IPickUpLift";
import { placePickUpTargetAlongGrip } from "./placePickUpTargetAlongGrip";
import { planPickUpGrasp } from "./planPickUpGrasp";

/**
 * Fit a standing capsule grasp with the wrist and fingers coupled.
 *
 * Only prepare this trajectory when the displayed fingers cannot seat on the
 * capsule at the first wrist.
 */
export function planCalibratedPickUpGrasp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
  side: AutoMovieHumanSide,
  lift: IPickUpLift,
): ReturnType<typeof planPickUpGrasp> {
  const { params, entry }: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams> = context;
  if (
    context.carrier !== undefined ||
    entry.base.kind !== "standing" ||
    params.use !== undefined ||
    entry.holds.left === params.prop ||
    entry.holds.right === params.prop
  )
    return { success: true, value: undefined };
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, params.prop);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  if (
    prop.shapes?.length !== 1 ||
    prop.shapes[0]?.kind !== "capsule" ||
    prop.fixed === true ||
    prop.soft !== undefined ||
    prop.motion !== undefined ||
    prop.hasArticulations === true ||
    prop.mounted !== undefined ||
    prop.worn !== undefined ||
    prop.held !== undefined ||
    reader.holderAt?.(context.offset) !== undefined ||
    reader.mountAt?.(context.offset) !== undefined ||
    reader.launchAt?.(context.offset) !== undefined
  )
    return { success: true, value: undefined };
  const aperture: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (site: IAutoMovieAffordance): boolean => site.id === params.handle,
  );
  if (aperture === undefined || (aperture.grip ?? "power") !== "power")
    return { success: true, value: undefined };
  const material: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(prop, aperture, context.offset);
  if (!material.success) return material;
  const target: ReturnType<typeof placePickUpTargetAlongGrip<IAutoMovieMotionHumanGrasp.ITarget>> = placePickUpTargetAlongGrip(
    context,
    material.value.at(reader.frame(context.offset)),
  );
  if (!target.success) return material.warnings === undefined ? target
    : { ...target, warnings: [...material.warnings, ...(target.warnings ?? [])] };
  const warnings: readonly IAutoMovieMotionError[] = [...(material.warnings ?? []), ...(target.warnings ?? [])];
  if (Math.abs(target.value.width - 2 * prop.shapes[0].radius) >= 1e-8)
    return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
  const plan: ReturnType<typeof planPickUpGrasp> = planPickUpGrasp(context, side, lift, { type: "stationary", target: target.value });
  return warnings.length === 0 ? plan : { ...plan, warnings: [...warnings, ...(plan.warnings ?? [])] };
}
