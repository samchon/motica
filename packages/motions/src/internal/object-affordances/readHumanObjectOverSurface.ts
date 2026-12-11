import {
  AutoMovieEngineMath,
  AutoMovieEnginePlanarGeometry,
  AutoMovieEnginePlanarRegion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanObjectOver,
  IAutoMoviePlanarPoint,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Measure a point above the authored supporting face and its outline. */
export function readHumanObjectOverSurface(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanObject.IOver,
): IAutoMovieResult<IAutoMovieMotionHumanObjectOver, IAutoMovieMotionError, null> {
  const time: number = context.offset + props.time;
  let fixed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareFace>>;
  try {
    fixed = AutoMovieMotionHumanFrame.prepareFace(context, {
      prop: props.prop,
      site: props.site,
    })(props.time);
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", props.prop)) throw error;
    return { success: false, value: null, errors: [toHumanMotionError({ ...error, axis: "prop" }, time)] };
  }
  if (!fixed.success) return fixed;
  const face: IAutoMovieMotionHumanFrame.IFace | null = fixed.value;
  if (face === null)
    return surfaceFailure(
      `"${props.prop}" has no surface "${props.site}" with an extent`,
      "name a surface affordance of the prop that states its outline or extent",
    );
  const outline: readonly IAutoMoviePlanarPoint[] = face.outline.map(
    ({ x, z }: IAutoMovieVector3): IAutoMoviePlanarPoint => ({ x, y: z }),
  );
  const invalid: string | null = AutoMovieEnginePlanarRegion.failure({
    outer: outline,
  });
  if (invalid !== null)
    return surfaceFailure(invalid, "give the surface a simple outline with nonzero area", face.frame.position);
  const target: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target })(props.time);
  if (!target.success) return withContactWarnings(target, fixed);
  const point: IAutoMovieVector3 = target.value.position;
  const local: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(
    face.frame,
  )(point);
  const flat: IAutoMovieVector3 = { x: local.x, y: 0, z: local.z };
  const edge: number = Math.min(
    ...face.outline.map((corner: IAutoMovieVector3, i: number): number => {
      const next: IAutoMovieVector3 =
        face.outline[(i + 1) % face.outline.length]!;
      return AutoMovieEngineMath.preparePointSegmentDistance(
        { x: corner.x, y: 0, z: corner.z },
        { x: next.x, y: 0, z: next.z },
      )(flat);
    }),
  );
  if (
    !AutoMovieEnginePlanarGeometry.pointInPolygon(
      { x: local.x, y: local.z },
      outline,
    )
  )
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject,
      kind: "reach",
      axis: "target",
      value: edge,
      reason: `the point lies ${edge} m outside the outline of "${props.prop}"'s ${props.site}`,
      fix: "move the point onto the surface, or read another surface",
    }, time, point), fixed, target);
  return withContactWarnings({ success: true, value: { height: local.y, inside: edge } }, fixed, target);

  function surfaceFailure(reason: string, fix: string, point?: IAutoMovieVector3): IAutoMovieResult<never, IAutoMovieMotionError, null> {
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject, kind: "affordance", axis: "site", value: props.site, reason, fix,
    }, time, point), fixed);
  }
}
