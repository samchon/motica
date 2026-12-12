import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_PERFORMANCE_PROP_MATERIAL } from "../material-contact/site/HUMAN_PERFORMANCE_PROP_MATERIAL";
import type { IHumanPerformancePropMaterialReader } from "../material-contact/site/IHumanPerformancePropMaterialReader";
import { UP } from "../reference-frames/UP";
import type { ICarriedEntry as IPrepareBaseAstrideRideCarriedEntry } from "./prepare-base-astride-ride/ICarriedEntry";
import type { ISite } from "./prepareBaseAstrideRide-operations/ISite";
import { MIN_OPPOSITION } from "./prepareBaseAstrideRide-operations/MIN_OPPOSITION";
import { noRigidSite } from "./prepareBaseAstrideRide-operations/noRigidSite";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Carry one seated pose whose soles already meet pegs on its seat's prop.
 *
 * The seat and rests are fixed offsets on one carrier, as in Drake
 * FixedOffsetFrame (a09e1934c7ef, BSD-3-Clause). A single rigid transform
 * preserves the admitted sole gaps, opposed normals and thigh placement.
 */
export function prepareBaseAstrideRide(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRide<string>,
  feet: IAutoMovieMotionHumanBase.IFeet,
  entered: (carried: IPrepareBaseAstrideRideCarriedEntry) => IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (context.entry.base.kind !== "seated")
    return refuseHumanMotion({
      kind: "base", axis: "base", value: context.entry.base.kind,
      reason: "the pegs carry an already seated astride entry",
      fix: "mount the seat and set both feet on its pegs before riding",
    }, context.offset);
  if ((props.share ?? 0) !== 0 || (props.attitude ?? 0) !== 0 || props.average === true)
    return refuseHumanMotion({
      kind: "parameter", axis: "feet", value: feet,
      reason: "the seat, thighs and both pegs need one rigid carry frame",
      fix: "use zero lean and zero attitude compensation without averaging",
    }, context.offset);

  const subject: string | undefined = props.site.entity;
  if (subject === undefined || subject === context.subject)
    return noRigidSite("site", props.site, context.offset);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!binding.success) return binding;
  const reader: IHumanPerformancePropMaterialReader = binding.value;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  const material: IHumanPerformancePropMaterialReader[typeof HUMAN_PERFORMANCE_PROP_MATERIAL] =
    reader[HUMAN_PERFORMANCE_PROP_MATERIAL];
  if (prop.point !== undefined || prop.poseAt !== undefined || prop.articulate !== undefined ||
      (reader.prepareSite !== undefined &&
        !(material?.fixed === true && reader.prepareSite === material.prepareSite)))
    return noRigidSite("site", props.site, context.offset);

  const frame: IAutoMovieRigidTransform = reader.frame(context.offset);
  const position: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.preparePoint(frame);
  const { soleLeft, soleRight } = context.body.surfaces.sockets;
  const bones: IAutoMovieResolvedBones = context.body.poseResolution
    .prepareBones([soleLeft.bone, soleRight.bone]).map(context.entry.pose);
  const site: ReturnType<typeof rigidSite> = rigidSite(props.site, "site");
  const left: ReturnType<typeof plant> = plant("left", soleLeft);
  const right: ReturnType<typeof plant> = plant("right", soleRight);
  const warnings: IAutoMovieMotionError[] = [
    ...(binding.warnings ?? []), ...(site.warnings ?? []), ...(left.warnings ?? []), ...(right.warnings ?? []),
  ];
  if (!site.success || !left.success || !right.success)
    return {
      success: false, value: null, warnings,
      errors: [
        ...(site.success ? [] : site.errors),
        ...(left.success ? [] : left.errors),
        ...(right.success ? [] : right.errors),
      ],
    };
  const value: IAutoMovieMotionHumanPreparedPart = entered({
    opening: AutoMovieEngineRigidTransform.prepareCompose(frame)(site.value.local),
    input: { name: "ride.astride", target: props.site },
    contacts: [
      contact("seat", "seat", props.site),
      contact("leftUpperLeg", "bear", props.site),
      contact("rightUpperLeg", "bear", props.site),
      left.value,
      right.value,
    ],
  });
  return { success: true, value, warnings };

  function rigidSite(
    target: IAutoMovieMotionFrameTargetSite,
    axis: string,
  ): IAutoMovieResult<ISite, IAutoMovieMotionError, null> {
    if (target.entity !== subject) return noRigidSite(axis, target, context.offset);
    const affordance: IAutoMovieAffordance | undefined = prop.affordances?.find(
      ({ id }: IAutoMovieAffordance): boolean => id === target.site,
    );
    if (affordance !== undefined)
      return {
        success: true,
        value: {
          local: { position: affordance.frame.translation, rotation: affordance.frame.rotation },
          normal: AutoMovieEngineQuaternion.rotateVector(affordance.frame.rotation, UP),
        },
      };
    const point: IAutoMovieMotionHumanProp.IPointsEntry | undefined = prop.points[target.site];
    if (point === undefined) return noRigidSite(axis, target, context.offset);
    return {
      success: true,
      value: {
        local: {
          position: point.point,
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        normal: point.normal,
      },
    };
  }

  function plant(
    side: AutoMovieHumanSide,
    sole: IAutoMovieHumanoidSurfaces.IFrame,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedContact, IAutoMovieMotionError, null> {
    const target: IAutoMovieMotionFrameTargetSite = feet[side];
    const axis: string = `feet.${side}`;
    const measured: ReturnType<typeof rigidSite> = rigidSite(target, axis);
    if (!measured.success) return measured;
    const peg: ISite = measured.value;
    const actual: ReturnType<ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal>> = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(sole)(
      bones[AutoMovieEngineBoneIndex[sole.bone]]!,
    );
    const gap: number = AutoMovieEngineVector3.distance(
      actual.point,
      position(peg.local.position),
    );
    if (gap > AutoMovieEngineFilmTolerance.SITE)
      return refuseHumanMotion({
        kind: "reach", axis, value: gap,
        feasible: { kind: "range", minimum: 0, maximum: AutoMovieEngineFilmTolerance.SITE, unit: "m" },
        reason: `the displayed ${side} sole is away from its rigid peg at entry`,
        fix: "place the sole at the peg while keeping the astride seat before this ride",
      }, context.offset, actual.point);
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      peg.normal,
    );
    const opposition: number = -AutoMovieEngineVector3.dot(
      actual.normal,
      normal,
    );
    if (opposition < MIN_OPPOSITION)
      return refuseHumanMotion({
        kind: "reach", axis, value: Math.acos(Math.max(-1, opposition)) * 180 / Math.PI,
        feasible: { kind: "range", minimum: 0, maximum: AutoMovieEngineFilmTolerance.SITE_ATTITUDE, unit: "deg" },
        reason: `the displayed ${side} sole does not face its peg's surface at entry`,
        fix: "align the sole with the peg surface before this ride",
      }, context.offset, actual.point);
    return {
      success: true,
      value: {
        ...contact(`${side}Foot`, "plant", target),
        socket: { type: "point", point: sole.point },
      },
    };
  }

  function contact(
    part: IAutoMovieMotionHumanPreparedContact["part"],
    kind: IAutoMovieMotionHumanPreparedContact["kind"],
    target: IAutoMovieMotionFrameTargetSite,
  ): IAutoMovieMotionHumanPreparedContact {
    return {
      part,
      kind,
      start: 0,
      end: 1,
      support: {
        kind: "prop",
        subject: subject!,
        point: target.site,
        carries: false,
      },
    };
  }
}
