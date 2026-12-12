import { AutoMovieEngineConvexFracture } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieGeometryError,
  IAutoMovieMotionProp,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import type { IPropMotionFinding } from "./IPropMotionFinding";
import { refusePropMotion } from "./refusePropMotion";

/**
 * Replace a convex set prop with its prepared pieces at a film cue.
 *
 * Supply the hull in the entity's model frame. The pieces appear at the
 * source's displayed placement at `time` and keep that world placement.
 * Keep the intact prop visible while the replacement reader returns null.
 *
 * @param props The rigid entity plan, the cue and the ordered local sites.
 * @returns The placed replacement or a typed cue, entity or geometry refusal.
 * @see AutoMovieEngineConvexFracture.partition
 * @evidence contracts/development/common.md#meaningful-documentation The signature and cue document the source frame, time and intact boundary.
 * @evidence contracts/development/implementation.md#principled-implementation The Engine partitions the convex hull in model metres; its site order and pieces are unchanged by one rigid world transform.
 * @evidence contracts/development/implementation.md#efficient-algorithms Preparation partitions once and samples the source once. The time reader only selects the captured replacement.
 */
export function fracture<Link extends string>(
  props: AutoMovieMotionProp.IFracture<Link>,
): IAutoMovieResult<
  AutoMovieMotionProp.IFracturePlan,
  IAutoMovieMotionProp.IError<"time" | "entity" | "geometry"> | IAutoMovieGeometryError,
  AutoMovieMotionProp.IFracturePlacement | null
> {
  const { source, time, geometry }: AutoMovieMotionProp.IFracture<Link> = props;
  function refuse(
    cause: "time" | "entity" | "geometry", finding: IPropMotionFinding,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionProp.IError<"time" | "entity" | "geometry">> {
    return refusePropMotion(source.entity.id, "fracture", null, cause, finding,
      cause === "time" ? { filmTime: time } : { filmTime: time, point: source.pose(time).root.position });
  }
  if (time < source.start || time > source.end)
    return refuse("time", {
      axis: "time",
      value: time,
      feasible: {
        kind: "range",
        minimum: source.start,
        maximum: source.end === Infinity ? null : source.end,
        unit: "s",
      },
      fix: "Give a film second within the source plan.",
    });
  const bones: IAutoMovieEntity<Link>["rig"]["bones"] =
    source.entity.rig.bones;
  if (
    bones.length !== 1 ||
    bones[0]!.parent !== null ||
    bones[0]!.joint.type !== "fixed"
  )
    return refuse("entity", {
      axis: "source.entity.rig",
      value: bones.length,
      feasible: null,
      fix: "Use an entity with one fixed root link.",
    });
  if (geometry.sites.length < 2)
    return refuse("geometry", {
      axis: "geometry.sites",
      value: geometry.sites.length,
      feasible: { kind: "range", minimum: 2, maximum: null, unit: "" },
      fix: "Give at least two distinct sites on or inside the hull.",
    });
  const partition = AutoMovieEngineConvexFracture.partition(
    geometry.corners,
    geometry.sites,
  );
  const { position, rotation }: IAutoMovieRigidTransform =
    source.pose(time).root;
  const frame = { position: { ...position }, rotation: { ...rotation } };
  const locate = (error: IAutoMovieGeometryError): IAutoMovieGeometryError => ({
    ...error,
    location: { subject: source.entity.id, filmTime: time, point: position, ...error.location },
  });
  const warnings = partition.warnings === undefined
    ? {}
    : { warnings: partition.warnings.map(locate) };
  if (!partition.success)
    return {
      success: false,
      value: partition.value === null ? null : { frame, shards: partition.value },
      errors: partition.errors.map(locate),
      ...warnings,
    };
  const placed: AutoMovieMotionProp.IFracturePlacement = {
    frame,
    shards: partition.value,
  };
  return {
    success: true,
    ...warnings,
    value: {
      instant: { name: "fracture", time },
      at: (t: number): AutoMovieMotionProp.IFracturePlacement | null => (t < time
        ? null
        : placed),
    },
  };
}
