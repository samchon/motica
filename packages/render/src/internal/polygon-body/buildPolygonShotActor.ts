import { AutoMovieEngineProduction } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieProductionRenderLayer,
  IAutoMovieResult,
} from "@automovie/interface";
import { Quaternion, Vector3 } from "three";

import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IBuildPolygonShotActorInput } from "./IBuildPolygonShotActorInput";
import type { IBuildPolygonShotActorResult } from "./IBuildPolygonShotActorResult";
import type { IPolygonShotParentFrame } from "./IPolygonShotParentFrame";
import { buildHumanPolygon } from "./buildHumanPolygon";
import { readPolygonActorFrame } from "./readPolygonActorFrame";

/**
 * Build a polygon actor and its source-frame sampler for a compiled shot. A
 * film host mounts the drawing in the shot scene and supplies `drawLayer` as a
 * layer preparation callback. Its source frame accounts for cuts and trims. If
 * an actor frame is supplied, the sampler also places the drawing at that world
 * frame under its rigid parent. Without a supplied frame the cue's shot axes
 * coincide with the drawing's axes at the origin. Dispose the drawing with the
 * usual polygon drawing owner.
 */
export function buildPolygonShotActor(
  input: IBuildPolygonShotActorInput,
): IAutoMovieResult<IBuildPolygonShotActorResult, IAutoMovieMotionError> {
  const {
    shot,
    subject,
    opening,
    poseAt,
    actorFrameAt,
    frameRate,
    partColors,
  } = input;
  const drawing: ReturnType<typeof buildHumanPolygon> = buildHumanPolygon(
    opening,
    partColors === undefined ? {} : { partColors },
  );
  let prepared: ReturnType<typeof drawing.preparePresentation>;
  try {
    prepared = drawing.preparePresentation({
      subject,
      cues: shot.polygonBodyCues ?? [],
      poseAt,
      ...(actorFrameAt === undefined ? {} : { actorFrameAt }),
    });
  } catch (error: unknown) {
    reportSceneRetirement([drawing.dispose], { error });
    throw error;
  }
  const drawAt: (typeof prepared)["value"] = prepared.value;
  const parentFrame: IPolygonShotParentFrame | undefined =
    actorFrameAt === undefined
      ? undefined
      : {
          position: new Vector3(),
          rotation: new Quaternion(),
          scale: new Vector3(),
        };
  const shotId: string = shot.id;
  const value: IBuildPolygonShotActorResult = {
    drawing,
    drawLayer: (layer: IAutoMovieProductionRenderLayer): IAutoMovieResult<null, IAutoMovieMotionError> => {
      if (layer.shot !== shotId)
        return refuseLayer("shot", layer.shot, shotId,
          `Polygon actor ${subject} belongs to shot ${shotId}`,
          "Apply the actor to a layer of its source shot.");
      const seconds: number =
        AutoMovieEngineProduction.productionFrameBoundaryToSeconds({
          frame: layer.sourceFrame,
          frameRate,
        });
      if (actorFrameAt === undefined) return drawAt(seconds);
      const staged: ReturnType<typeof readPolygonActorFrame> =
        readPolygonActorFrame(actorFrameAt, seconds, subject);
      if (!staged.success) return staged;
      const parent = drawing.object.parent;
      if (parent === null) return drawAt(seconds, staged.value, staged.value);
      const position: Vector3 = parent.worldToLocal(staged.value.position.clone());
      const frame: IPolygonShotParentFrame = parentFrame!;
      parent.matrixWorld.decompose(frame.position, frame.rotation, frame.scale);
      const rotation: Quaternion = staged.value.rotation.clone().premultiply(frame.rotation.invert());
      return drawAt(seconds, { position, rotation }, staged.value);
    },
  };
  return { ...prepared, value };

  function refuseLayer(
    axis: string,
    observed: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return {
      success: false,
      value: null,
      errors: [{
        domain: "motion", kind: "rule", severity: "error", axis,
        performer: subject, act: "drawLayer", instance: 0,
        path: `$input.${axis}`, value: observed, expected, reason, fix,
        feasible: null, location: { subject },
      }],
    };
  }
}
