import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryQuery,
  IAutoMovieProductionDesign,
  IAutoMovieSceneNode,
  IAutoMovieShotContract,
} from "@automovie/interface";

import { AutoMovieEngineGeometryObservation } from "../../../index";
import { createModel } from "./createModel";


/** A 200 by 100 frame: aspect two, 24 frames per second, no crop. */
const production: Pick<IAutoMovieProductionDesign, "frameFormat"> = {
  frameFormat: { width: 200, height: 100, fps: 24, colorSpace: "srgb" },
};

function cameraQueryRoot(
  id: string,
  z: number,
  x: number = 0,
): IAutoMovieSceneNode {
  return {
    id,
    model: "prop",
    transform: {
      translation: { x, y: 0, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    motion: null,
    pose: null,
  };
}

/**
 * A camera at the origin looking down -Z with a 90 degree vertical field of
 * view, so a root `depth` metres ahead maps `x` to `x / (2 * depth)` across the
 * frame and `y` to `y / depth` up it.
 */
function cameraQueryShot(
  cameraId: string = "cam",
): IAutoMovieCompiledShotSource {
  return {
    eventSamples: [],
    scene: {
      id: "look-scene",
      name: null,
      nodes: [
        cameraQueryRoot("front", -5),
        cameraQueryRoot("wide", -5, 15),
        cameraQueryRoot("behind", 5),
        cameraQueryRoot("distant", -200),
      ],
      cameras: [
        {
          id: "cam",
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          fovY: 90,
          near: 0.1,
          far: 100,
          depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
        },
      ],
      lights: [],
    },
    motions: [],
    shot: {
      id: "look",
      name: null,
      scene: "look-scene",
      camera: cameraId,
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
    },
    models: [{ ...createModel(null), id: "prop" }],
    formations: [],
    instanceSets: [],
    formationMotions: [],
    formationSlotMotions: [],
    effects: [],
  };
}

const contract: Pick<IAutoMovieShotContract, "participants" | "camera"> = {
  participants: [],
  camera: {
    intent: "hold the front subject",
    requiredSubjects: [],
    maxOcclusionRatio: 0.25,
  },
};

/** Dispatch a geometry query using the camera fixture for default records. */
function askCameraGeometry(props: {
  request: IAutoMovieGeometryQuery;
  compiled?: ReadonlyMap<string, IAutoMovieCompiledShotSource>;
  contracts?: ReadonlyMap<
    string,
    Pick<IAutoMovieShotContract, "participants" | "camera">
  >;
  production?: Pick<IAutoMovieProductionDesign, "frameFormat"> | null;
}): ReturnType<typeof AutoMovieEngineGeometryObservation.measure> {
  return AutoMovieEngineGeometryObservation.measure({
      request: props.request,
      design: {
        production:
          props.production === undefined ? production : props.production,
        world: null,
        formations: new Map(),
        shots: props.contracts ?? new Map([["look", contract]]),
      },
      compiled: props.compiled ?? new Map([["look", cameraQueryShot()]]),
  });
}

function measureCameraGeometry(
  props: Parameters<typeof askCameraGeometry>[0],
): Record<string, number | string | boolean> {
  const result = askCameraGeometry(props);
  if (!result.success || result.value.kind !== "measurement")
    throw new Error("a measurement was expected");
  return result.value.values;
}

function cameraGeometryQuery(
  subjects: string[],
  time: number = 1,
  shot: string = "look",
): IAutoMovieGeometryQuery {
  return {
    query: "camera",
    shot,
    time,
    subjects,
  };
}

/** Share the authored camera shot and its geometry-query inputs. */
export const cameraGeometryQueryFixture = {
  root: cameraQueryRoot,
  shot: cameraQueryShot,
  camera: cameraGeometryQuery,
  ask: askCameraGeometry,
  measure: measureCameraGeometry,
};
