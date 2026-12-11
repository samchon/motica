import {
  AutoMovieEnginePlanarGeometry,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePlanarPoint,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { HUMAN_FRAME_WALL_REFINEMENT_SINE } from "./HUMAN_FRAME_WALL_REFINEMENT_SINE";
import { UP } from "./UP";
import { frameHumanSurface } from "./frameHumanSurface";
import { missingHumanFrameWallFace } from "./missingHumanFrameWallFace";
import { prepareExternalHumanFrame } from "./prepareExternalHumanFrame";
import { readHumanFrameProp } from "./readHumanFrameProp";

/** Project a displayed toe onto the finite named face at the requested height. */
export function readHumanFrameWall(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFrame.IWallProps,
): IAutoMovieMotionHumanFrame.IPlaceResult {
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(
    context,
    props.wall,
  );
  if (reader === undefined)
    return humanValidationFailure(context, [{
      kind: "participant",
      axis: "wall",
      value: props.wall,
      feasible: null,
      reason: `the performance has no wall named ${props.wall}`,
      fix: "name the prop whose face the foot meets",
    }], props.time);

  const site: IHumanPreparedMaterialContactSite | undefined =
    prepareHumanMaterialContact(reader, "face")(context.offset + props.time);
  if (site === undefined)
    return humanValidationFailure(context, [missingHumanFrameWallFace(props.wall)], props.time);
  const opening: ReturnType<typeof site.opening> = site.opening();
  if (!opening.success) return { ...opening, value: null };
  const face: IHumanMaterialContactFace = opening.value;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    face.frame.rotation,
    UP,
  );
  const horizontal: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
    UP,
    normal,
  );
  const horizontalLength: number = AutoMovieEngineVector3.length(horizontal);
  if (horizontalLength < HUMAN_FRAME_WALL_REFINEMENT_SINE)
    return withContactWarnings(
      humanValidationFailure(context, [missingHumanFrameWallFace(props.wall)], props.time, face.frame.position),
      opening,
    );

  // wallRunHumanWallRun.before keeps the toe's coordinate along the wall.
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    horizontal,
    1 / horizontalLength,
  );
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.cross(normal, axis);
  const toeFrame: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, {
    type: "link",
    link: props.side === "left" ? "leftToes" : "rightToes",
  });
  const placed: ReturnType<typeof toeFrame.at> = toeFrame.at(props.time);
  if (!placed.success) return withContactWarnings(placed, opening);
  const toe: IAutoMovieRigidTransform = placed.value;
  const forward: IAutoMovieVector3 = humanFrameForward(
    context.entry.posture.yaw,
  );
  const sign: number = AutoMovieEngineVector3.dot(forward, axis) < -HUMAN_FRAME_WALL_REFINEMENT_SINE
    ? -1
    : 1;
  const along: number =
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(toe.position, face.frame.position),
      axis,
    ) + sign * (props.along ?? 0);
  const feet: IAutoMovieMotionHumanEntryState["feet"] = context.entry.feet;
  const other: IAutoMovieMotionHumanEntryState.IFoot =
    feet[props.side === "left" ? "right" : "left"];
  const foot: IAutoMovieMotionHumanEntryState.IFoot = feet[props.side];
  const support: IAutoMovieMotionHumanEntryState.IFoot | undefined =
    foot.planted ? foot : other.planted ? other : undefined;
  // A quiet stance lowers the root without lowering the planted ankles.
  const floor: number = support === undefined
    ? context.entry.posture.root.y
    : support.ankle.y - context.body.measure.ankleHeight;
  const elevation: number = floor + props.height;
  const position: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    AutoMovieEngineVector3.addScaled(face.frame.position, axis, along),
    up,
    (elevation - face.frame.position.y) / up.y,
  );
  const local: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    AutoMovieEngineRigidTransform.inverse(face.frame),
  )(position);
  const outline: IAutoMoviePlanarPoint[] = face.outline.map(
    (corner: IAutoMovieVector3): IAutoMoviePlanarPoint => ({
      x: corner.x,
      y: corner.z,
    }),
  );
  if (!AutoMovieEnginePlanarGeometry.pointInPolygon({ x: local.x, y: local.z }, outline))
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "height",
      value: props.height,
      feasible: null,
      reason: `the point at height ${props.height} m and along offset ${props.along ?? 0} m lies off ${props.wall}'s face`,
      fix: "choose a height and along offset within the face",
    }], props.time, position), opening, placed);
  return withContactWarnings({ ...placed, value: frameHumanSurface(position, normal, up) }, opening);
}
