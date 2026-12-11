import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCover,
  IAutoMovieMotionHumanCoverWindow,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { ICoverFace } from "./ICoverFace";
import { coverLane } from "./coverLane";
import { coverTravel } from "./coverTravel";
import { readCoverWall } from "./readCoverWall";
import { refuseCoverWall } from "./refuseCoverWall";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Pass a window crouched below its sill. The ordinary walk follows a lane on
 * the room's side of the window's wall. It lowers the pelvis and pitches the
 * trunk so the head stays below the sill.
 *
 * Refuses a window that moves or lacks an aperture width or a sill, and a sill
 * too low for the deepest crouch to pass the head under.
 */
export function coverWindow(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCover.IParams>,
  p: IAutoMovieMotionHumanCoverWindow,
): ReturnType<typeof coverTravel> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const wall: ReturnType<typeof readCoverWall> = readCoverWall(context, p.window, "aperture");
  if (!wall.success) return wall;
  const face: ICoverFace = wall.value;
  const reader: IAutoMovieMotionHumanPropReader = context.prop(p.window);
  const sill: IAutoMovieAffordance | undefined =
    reader.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean => item.id === "sill",
    );
  if (sill === undefined)
    return withContactWarnings(refuseCoverWall("window", p.window, "the window has no sill", context.offset), wall);
  const sillHeightFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: {
      type: "offset",
      of: { type: "root", entity: p.window },
      transform: {
        position: sill.frame.translation,
        rotation: sill.frame.rotation,
      },
    },
  })(0);
  if (!sillHeightFrame.success) return withContactWarnings(sillHeightFrame, wall);
  const sillHeight: number = sillHeightFrame.value.position.y;
  const margin: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "cover.sillMargin" });
  const crouch: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "cover.crouch" });
  const deepest: number = crouch.value * body.measure.hipHeight;
  const drop: number = Math.max(
    0,
    body.measure.headHeight - (sillHeight - margin.value),
  );
  if (drop > deepest)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "window",
      value: p.window,
      feasible: {
        kind: "range",
        minimum: body.measure.headHeight - deepest + margin.value,
        maximum: null,
        unit: "m",
      },
      reason: "the sill is lower than the crouched head can pass under",
      fix: "pass a higher window or crawl under it",
    }]), wall, sillHeightFrame);

  // The lane runs along the room's side of the window wall, a step off it.
  const gap: number = body.measure.chestDepth + body.measure.footLength;
  const here: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(context.entry.posture.root, face.center),
    face.axis,
  );
  const pitch: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "cover.pitch" });
  const creep: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "cover.creep" });
  return withContactWarnings(coverTravel(
    context,
    {
      target: coverLane(face, gap, p.along),
      via: [coverLane(face, gap, here)],
      arrivalFacing: "path",
      pace: "slow",
      gait: {
        froude: creep.value,
        lean: pitch.value * (drop / deepest),
        bob: { mean: -drop / body.measure.hipHeight, amplitude: 0 },
      },
    },
    [margin.use, crouch.use, pitch.use, creep.use],
  ), wall, sillHeightFrame);
}
