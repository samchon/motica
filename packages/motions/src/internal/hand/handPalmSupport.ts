import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
const faceCosine: number = Math.cos(
  (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180,
);

/** Resolve the placed face of a pad or the wall of a round handle. */
export function handPalmSupport(
  context: IAutoMovieMotionHumanActionContext,
  { target, normal }: IAutoMovieMotionHumanHand.IPalmSupport,
): IAutoMovieResult<IAutoMovieMotionHumanHand.IPalmSupportFace, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, target.entity);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const site: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    ({ id }: IAutoMovieAffordance): boolean => id === target.site,
  );
  if (site === undefined) return refuse("the prop declares no such material site");
  const sampled: ReturnType<ReturnType<NonNullable<typeof reader.prepareSite>>> | undefined =
    reader.prepareSite?.(target.site)(context.offset);
  if (sampled?.success === false) return { ...sampled, value: null };
  const placed: IAutoMovieRigidTransform = sampled?.value ??
    AutoMovieEngineRigidTransform.prepareCompose(reader.frame(context.offset))({
      position: site.frame.translation,
      rotation: site.frame.rotation,
    });
  const outward: IAutoMovieVector3 = AutoMovieEngineRigidTransform
    .prepareLocalDirection(placed)(AutoMovieEngineVector3.normalize(normal));
  if (site.kind === "surface") {
    const width: number = Math.min(site.width ?? 0, site.depth ?? 0);
    if (width <= 0)
      return withContactWarnings(refuse("the face has no positive material width and depth", placed.position), sampled);
    if (!(outward.y >= faceCosine))
      return withContactWarnings(refuse("the face's outward normal does not oppose the pressure", placed.position), sampled);
    return withContactWarnings({ success: true, value: { target, width } }, sampled);
  }
  if (
    (site.kind !== "handle" && site.kind !== "bar") ||
    site.symmetry !== "round"
  )
    return withContactWarnings(refuse("the site declares no flat surface or round handle wall", placed.position), sampled);
  const radius: number =
    site.aperture !== undefined
      ? site.aperture / 2
      : site.kind === "bar"
        ? (site.radius ?? 0)
        : 0;
  if (radius <= 0)
    return withContactWarnings(refuse("the round site has no positive authored cross-section", placed.position), sampled);
  const radial: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: 0,
    y: outward.y,
    z: outward.z,
  });
  if (!(AutoMovieEngineVector3.dot(radial, outward) >= faceCosine))
    return withContactWarnings(refuse("the round wall cannot oppose pressure along the handle axis", placed.position), sampled);
  return withContactWarnings<ReturnType<typeof handPalmSupport>>({
    success: true,
    value: {
      target: {
        type: "offset",
        of: target,
        transform: {
          position: AutoMovieEngineVector3.scale(radial, radius),
          rotation: turn((Math.atan2(radial.z, radial.y) * 180) / Math.PI),
        },
      },
      width: Math.min(2 * radius, site.length ?? Infinity),
    },
  }, sampled);

  function refuse(
    reason: string,
    point?: IAutoMovieVector3,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "target",
      value: target,
      reason,
      fix: "name a sized material face or round handle facing the pressure",
    }], 0, point);
  }
}
