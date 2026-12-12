import {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  IAutoMovieVector3,
  type IAutoMovieGeometryActorReader,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryCamera,
  type IAutoMovieProjectToNdc,
  type IAutoMovieResolvedCamera,
} from "@automovie/interface";

import { refuseGeometry } from "./geometry-result/refuseGeometry";
import { AutoMovieEngineCamera } from "../film/AutoMovieEngineCamera";
import { AutoMovieEngineProjection } from "../film/AutoMovieEngineProjection";
import { createGeometryActorReader } from "./createGeometryActorReader";

/**
 * Project unique requested actor root points through the sampled camera and
 * delivery crop at shot-local seconds; report depth/frame counts and margins,
 * with occlusionMeasured=false.
 */
export function measureGeometryCamera(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryCamera,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const reader: IAutoMovieGeometryActorReader = createGeometryActorReader(
    props.compiled,
  );
  const shots: ReadonlyMap<string, IAutoMovieCompiledShotSource> =
    props.compiled;

  const compiled: IAutoMovieCompiledShotSource | undefined = shots.get(
    request.shot,
  );

  const contract: ReturnType<typeof props.design.shots.get> =
    props.design.shots.get(request.shot);

  if (compiled === undefined || contract === undefined)
    return refuseGeometry("measurement",
      `Shot "${request.shot}" is not current compiled output. Compile it before a camera query.`,
      { path: "$input.request.shot", value: request.shot },
    );

  if (request.time < 0 || request.time > compiled.shot.duration)
    return refuseGeometry("measurement",
      `Camera sample time ${request.time} is outside shot "${request.shot}" duration 0..${compiled.shot.duration}. Choose a current in-range time.`,
      { path: "$input.request.time", value: request.time },
    );

  if (
    request.subjects.length === 0 ||
    new Set(request.subjects).size !== request.subjects.length
  )
    return refuseGeometry("measurement",
      "Camera subjects must be a non-empty list of unique compiled scene-node ids. Correct the subjects.",
      { path: "$input.request.subjects", value: request.subjects },
    );

  const camera:
    | IAutoMovieCompiledShotSource["scene"]["cameras"][number]
    | undefined = compiled.scene.cameras.find(
    (item: IAutoMovieCompiledShotSource["scene"]["cameras"][number]): boolean =>
      item.id === compiled.shot.camera,
  );

  if (camera === undefined)
    return refuseGeometry("measurement",
      `Shot "${request.shot}" references missing camera "${compiled.shot.camera}". Recompile corrected source.`,
      { path: "$input.request.shot", value: request.shot },
    );

  if (props.design.production === null)
    return refuseGeometry("measurement",
      "Camera measurement requires current production frame format. Restore production design and compile.",
      { path: "$input.design.production", value: null },
    );

  const resolvedCamera: IAutoMovieResolvedCamera = AutoMovieEngineCamera.prepareResolveCameraAt(
    camera.transform,
    compiled.shot.cameraMotion,
    camera.id,
  )(request.time);

  const halfY: number = Math.tan((camera.fovY * Math.PI) / 360);

  const aspect: number =
    props.design.production.frameFormat.width /
    props.design.production.frameFormat.height;

  const crop: typeof props.design.production.frameFormat.crop =
    props.design.production.frameFormat.crop;

  const subjects: string[] = request.subjects.filter((subject) =>
    compiled.scene.nodes.some((node) => node.id === subject),
  );
  const positionResult = reader.preparePositions(compiled, subjects)(
    request.time,
  );
  if (!positionResult.success) return positionResult;
  const positions = positionResult.value;
  const samples: IMeasureGeometryCameraSample[] = positions.map(
    (point: IAutoMovieVector3): IMeasureGeometryCameraSample => {
      const projection: IAutoMovieProjectToNdc.IResult = AutoMovieEngineProjection.projectToNdc(
        resolvedCamera,
        point,
        halfY,
        aspect,
        crop,
      );
      return { projection };
    },
  );

  const inDepth: typeof samples = samples.filter(
    ({ projection }: (typeof samples)[number]): boolean =>
      projection.depth >= camera.near && projection.depth <= camera.far,
  );

  const inFrame: typeof samples = inDepth.filter(
    ({ projection }: (typeof samples)[number]): boolean =>
      Math.abs(projection.ndcX) <= 1 && Math.abs(projection.ndcY) <= 1,
  );

  const minimumRootPointMargin: number =
    samples.length === 0
      ? -1
      : samples.reduce(
          (margin: number, { projection }: (typeof samples)[number]): number =>
            Math.min(
              margin,
              1 - Math.abs(projection.ndcX),
              1 - Math.abs(projection.ndcY),
            ),
          Number.POSITIVE_INFINITY,
        );

  return {
    success: true,
    value: {
      kind: "measurement",
      values: {
        requestedSubjects: request.subjects.length,
        resolvedSubjectRootPoints: samples.length,
        missingSubjects: request.subjects.length - samples.length,
        inDepthRangeRootPoints: inDepth.length,
        inFrameRootPoints: inFrame.length,
        clippedOrBehindRootPoints: samples.length - inDepth.length,
        outsideFrameRootPoints: inDepth.length - inFrame.length,
        minimumRootPointMargin,
        maxAllowedOcclusionRatio: contract.camera.maxOcclusionRatio,
        occlusionMeasured: false,
        sampledTime: request.time,
      },
    },
  };
}

interface IMeasureGeometryCameraSample {
  projection: IAutoMovieProjectToNdc.IResult;
}
