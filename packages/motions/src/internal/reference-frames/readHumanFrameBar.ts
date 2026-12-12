import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { HUMAN_FRAME_BAR_LENGTH_AXIS } from "./HUMAN_FRAME_BAR_LENGTH_AXIS";
import { HUMAN_FRAME_BAR_LEVEL } from "./HUMAN_FRAME_BAR_LEVEL";
import { UP } from "./UP";
import { frameHumanSurface } from "./frameHumanSurface";
import { missingHumanFrameBar } from "./missingHumanFrameBar";
import { readHumanFrameProp } from "./readHumanFrameProp";
import { squareHumanFrameVector } from "./squareHumanFrameVector";

/** Intersect a named bar's finite run with a world height. */
export function readHumanFrameBar(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "prop"> & {
    entry: { posture: { root: IAutoMovieVector3 } };
  },
  props: IAutoMovieMotionHumanFrame.IBarProps,
): IAutoMovieMotionHumanFrame.IPlaceResult {
  const { target, height } = props;
  if (target.type !== "site" || target.entity === undefined)
    return humanValidationFailure(context, [missingHumanFrameBar(props)], props.time);
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(
    context,
    target.entity,
  );
  if (reader === undefined)
    return humanValidationFailure(context, [missingHumanFrameBar(props)], props.time);
  const bar: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (site: IAutoMovieAffordance): boolean =>
      site.id === target.site && site.kind === "bar",
  );
  if (bar?.length === undefined || bar.length <= 0)
    return humanValidationFailure(context, [missingHumanFrameBar(props)], props.time);

  const film: number = context.offset + props.time;
  const checked: ReturnType<ReturnType<NonNullable<typeof reader.prepareSite>>> | undefined =
    reader.prepareSite?.(target.site)(film);
  if (checked !== undefined && !checked.success) return { ...checked, value: null };
  const site: IAutoMovieRigidTransform =
    checked?.value ??
    AutoMovieEngineRigidTransform.prepareCompose(reader.frame(film))({
      position: bar.frame.translation,
      rotation: bar.frame.rotation,
    });
  const direction: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    site.rotation,
    HUMAN_FRAME_BAR_LENGTH_AXIS,
  );
  const axis: IAutoMovieVector3 =
    direction.y <= -HUMAN_FRAME_BAR_LEVEL
      ? AutoMovieEngineVector3.scale(direction, -1)
      : direction;
  const level: boolean = Math.abs(axis.y) < HUMAN_FRAME_BAR_LEVEL;
  const rise: number = level
    ? 0
    : Math.abs(axis.y * bar.length * bar.frame.scale.x) / 2;
  const minimum: number = site.position.y - rise;
  const maximum: number = site.position.y + rise;
  const refinement: number = AutoMovieEngineFilmTolerance.REFINEMENT;
  if (
    height !== undefined &&
    (height < minimum - refinement || height > maximum + refinement)
  )
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "height",
      value: height,
      feasible: { kind: "range", minimum, maximum, unit: "m" },
      reason: `the bar spans world heights ${minimum} to ${maximum} m`,
      fix: "choose a height within the bar's ends",
    }], props.time, site.position), checked);
  const position: IAutoMovieVector3 =
    height === undefined || level
      ? { ...site.position }
      : AutoMovieEngineVector3.addScaled(
          site.position,
          axis,
          (Math.min(maximum, Math.max(minimum, height)) - site.position.y) /
            axis.y,
        );
  // ropeLine.prepareAim projects the entry root across the bar. At the axis
  // itself, the site's +Y supplies a perpendicular facing.
  const across: IAutoMovieVector3 = squareHumanFrameVector(
    AutoMovieEngineVector3.subtract(context.entry.posture.root, site.position),
    axis,
  );
  const normal: IAutoMovieVector3 =
    AutoMovieEngineVector3.length(across) > HUMAN_FRAME_BAR_LEVEL
      ? AutoMovieEngineVector3.normalize(across)
      : AutoMovieEngineQuaternion.rotateVector(site.rotation, UP);
  return withContactWarnings({ success: true, value: frameHumanSurface(position, normal, axis) }, checked);
}
