import {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  IAutoMovieVector3,
  type IAutoMovieDeliveryCrop,
  type IAutoMovieFormationBounds,
  type IAutoMovieFormationLodSelection,
  type IAutoMovieFormationSlotPlacement,
  type IAutoMovieGeometryActorReader,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryFormation,
  type IAutoMovieProjectToNdc,
  type IAutoMovieReadGeometryGround,
  type IAutoMovieResolvedCamera,
  type IAutoMovieSampledFormationMotion,
  type IAutoMovieTransform,
} from "@automovie/interface";

import { refuseGeometry } from "./geometry-result/refuseGeometry";
import { AutoMovieEngineBeat } from "../film/AutoMovieEngineBeat";
import { AutoMovieEngineCamera } from "../film/AutoMovieEngineCamera";
import { AutoMovieEngineProjection } from "../film/AutoMovieEngineProjection";
import { AutoMovieEnginePopulationFormation } from "../populationRuntime/AutoMovieEnginePopulationFormation";
import { createGeometryActorReader } from "./createGeometryActorReader";
import { prepareGeometryGround } from "./prepareGeometryGround";

/**
 * Measure one materialized formation at shot-local seconds: representative
 * ground contacts, bounds, route clearance and analytic chunk/hero visibility
 * and LOD.
 */
export function measureGeometryFormation(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryFormation,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const reader: IAutoMovieGeometryActorReader = createGeometryActorReader(
    props.compiled,
  );
  const shots: ReadonlyMap<string, IAutoMovieCompiledShotSource> =
    props.compiled;

  const formation: ReturnType<typeof props.design.formations.get> =
    props.design.formations.get(request.formation);

  if (formation === undefined)
    return refuseGeometry("measurement",
      `Formation "${request.formation}" does not exist. Inspect current formation ids.`,
      { path: "$input.request.formation", value: request.formation },
    );

  const participatingShots: string[] = [...props.design.shots]
    .filter(
      ([, contract]: [
        string,
        NonNullable<ReturnType<typeof props.design.shots.get>>,
      ]): boolean =>
        contract.participants.some(
          (participant: (typeof contract.participants)[number]): boolean =>
            participant.kind === "formation" &&
            participant.id === request.formation,
        ),
    )
    .map(
      ([id]: [
        string,
        NonNullable<ReturnType<typeof props.design.shots.get>>,
      ]): string => id,
    );

  const runtimes: IAutoMovieCompiledShotSource["formations"] =
    participatingShots.flatMap(
      (id: string): IAutoMovieCompiledShotSource["formations"] => {
        const runtime:
          | IAutoMovieCompiledShotSource["formations"][number]
          | undefined = shots
          .get(id)
          ?.formations.find(
            (
              candidate: IAutoMovieCompiledShotSource["formations"][number],
            ): boolean => candidate.id === formation.id,
          );
        return runtime === undefined ? [] : [runtime];
      },
    );

  const firstParticipatingShot: string | undefined = participatingShots[0];

  if (
    firstParticipatingShot === undefined ||
    runtimes.length !== participatingShots.length ||
    runtimes.some(
      (runtime: IAutoMovieCompiledShotSource["formations"][number]): boolean =>
        runtime.count !== formation.count ||
        runtime.digest !== runtimes[0]!.digest ||
        runtime.chunks.length === 0,
    )
  )
    return refuseGeometry("measurement",
      `Formation "${request.formation}" is not fully materialized in every current participating shot. Recompile its source and builder-owned slots.`,
      { path: "$input.request.formation", value: request.formation },
    );

  const runtime: IAutoMovieCompiledShotSource["formations"][number] =
    runtimes[0]!;

  if (
    request.shot !== undefined &&
    participatingShots.includes(request.shot) === false
  )
    return refuseGeometry("measurement",
      `Shot "${request.shot}" does not participate in formation "${request.formation}". Select one of ${participatingShots.join(", ")}.`,
      { path: "$input.request.shot", value: request.shot },
    );

  const selectedShot: string = request.shot ?? firstParticipatingShot;

  const compiled: IAutoMovieCompiledShotSource = shots.get(selectedShot)!;

  const sampledTime: number = request.time ?? 0;

  if (sampledTime < 0 || sampledTime > compiled.shot.duration)
    return refuseGeometry("measurement",
      `Formation sample time ${sampledTime} is outside current shot "${selectedShot}". Choose a time from 0 through ${compiled.shot.duration}.`,
      { path: "$input.request.time", value: sampledTime },
    );

  const sampledMotion: IAutoMovieSampledFormationMotion =
    AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
      compiled.formationMotions,
      formation.id,
    )(sampledTime);

  const representative: number[] = [
    ...new Set(
      runtime.chunks.flatMap(
        (chunk: (typeof runtime.chunks)[number]): number[] => [
          chunk.start,
          chunk.start + Math.floor((chunk.count - 1) / 2),
          chunk.start + chunk.count - 1,
        ],
      ),
    ),
  ];

  // A member the shot has taken out of this unit is standing nowhere, so
  // reporting it as a unit standing over a void would be a lie about a
  // member nobody can see. A member displaced by its own cue is reported
  // where its cue really put it, which is the same reason.
  const readGround: ReturnType<typeof prepareGeometryGround> =
    prepareGeometryGround(props.design.world);
  const placeSlot = AutoMovieEnginePopulationFormation.preparePlaceFormationSlot(
    runtime.anchor,
    runtime.facingDeg,
  )(sampledMotion);
  const slotPosition = AutoMovieEnginePopulationFormation.prepareFormationSlotPosition(
    runtime,
  );
  const sampleSlot = AutoMovieEnginePopulationFormation.prepareSampleFormationSlotMotions(
    compiled.formationSlotMotions,
    formation.id,
    representative,
  );
  const groundViolations: number[] = representative.filter(
    (slot: number): boolean => {
      const placed: IAutoMovieFormationSlotPlacement = placeSlot({
        position: slotPosition(slot),
        facingDeg: runtime.facingDeg,
        member: sampleSlot(slot)(sampledTime),
      });
      if (placed.present === false) return false;
      const sample: IAutoMovieReadGeometryGround.IResult = readGround(placed.position);
      return (
        sample.walkable === false ||
        Math.abs(sample.height - placed.position.y) > 1e-6
      );
    },
  );

  const bounds: IAutoMovieFormationBounds = AutoMovieEnginePopulationFormation.prepareTransformFormationBounds(
    runtime.bounds,
    runtime.anchor,
    runtime.facingDeg,
  )(sampledMotion);

  const transformPoint = AutoMovieEnginePopulationFormation.prepareTransformFormationPoints(
    runtime.anchor,
    runtime.facingDeg,
  )(sampledMotion);
  const centroid: IAutoMovieVector3 = transformPoint(runtime.centroid);

  const width: number = bounds.max.x - bounds.min.x;

  const depth: number = bounds.max.z - bounds.min.z;

  // No world design is no route to clear, as it is no ground to stand on.
  const routes: NonNullable<
    IAutoMovieGeometryMeasurementInput["design"]["world"]
  >["routes"] = props.design.world?.routes ?? [];

  const routeClearance: number =
    routes.length === 0
      ? 0
      : routes.reduce(
          (clearance: number, route: (typeof routes)[number]): number =>
            Math.min(clearance, route.allowedFormationWidth - width),
          Number.POSITIVE_INFINITY,
        );

  const camera:
    | IAutoMovieCompiledShotSource["scene"]["cameras"][number]
    | undefined = compiled.scene.cameras.find(
    (
      candidate: IAutoMovieCompiledShotSource["scene"]["cameras"][number],
    ): boolean => candidate.id === compiled.shot.camera,
  );

  if (camera === undefined)
    return refuseGeometry("measurement",
      `Shot "${selectedShot}" has no current compiled camera "${compiled.shot.camera}".`,
      { path: "$input.request.shot", value: selectedShot },
    );

  const resolvedCamera: IAutoMovieResolvedCamera = AutoMovieEngineCamera.prepareResolveCameraAt(
    camera.transform,
    compiled.shot.cameraMotion,
    camera.id,
  )(request.time ?? 0);

  const halfY: number = Math.tan((camera.fovY * Math.PI) / 360);

  const production: IAutoMovieGeometryMeasurementInput["design"]["production"] =
    props.design.production;

  if (production === null)
    return refuseGeometry("measurement",
      "Formation measurement requires current production frame format. Restore production design and compile.",
      { path: "$input.design.production", value: null },
    );

  const aspect: number =
    production.frameFormat.width / production.frameFormat.height;

  const crop: IAutoMovieDeliveryCrop = AutoMovieEngineProjection.resolveAutoMovieDeliveryCrop(
    production.frameFormat.crop,
  );
  const sphereVisible =
    AutoMovieEngineProjection.preparePerspectiveFrustumSphere({
      camera: resolvedCamera,
      near: camera.near,
      far: camera.far,
      halfY,
      aspect,
      crop,
    });

  const chunkMeasurements: IMeasureGeometryFormationChunkMeasurement[] =
    runtime.chunks.map(
      (
        chunk: (typeof runtime.chunks)[number],
      ): { distance: number; projectedPixels: number; visible: boolean } => {
        const center: IAutoMovieVector3 = transformPoint(chunk.centroid);
        const transformedBounds: IAutoMovieFormationBounds =
          AutoMovieEnginePopulationFormation.prepareTransformFormationBounds(
            chunk.bounds,
            runtime.anchor,
            runtime.facingDeg,
          )(sampledMotion);
        const radius: number =
          Math.max(
            0.01,
            Math.hypot(
              Math.max(
                Math.abs(transformedBounds.min.x - center.x),
                Math.abs(transformedBounds.max.x - center.x),
              ),
              Math.max(
                Math.abs(transformedBounds.min.y - center.y),
                Math.abs(transformedBounds.max.y - center.y),
              ),
              Math.max(
                Math.abs(transformedBounds.min.z - center.z),
                Math.abs(transformedBounds.max.z - center.z),
              ),
            ),
          ) + runtime.projectionRadius;
        const distance: number = Math.hypot(
          center.x - resolvedCamera.position.x,
          center.y - resolvedCamera.position.y,
          center.z - resolvedCamera.position.z,
        );
        const projection: IAutoMovieProjectToNdc.IResult = AutoMovieEngineProjection.projectToNdc(
          resolvedCamera,
          center,
          halfY,
          aspect,
          crop,
        );
        const projectedPixels: number =
          (runtime.projectionRadius * production.frameFormat.height) /
          (halfY *
            Math.max(0.001, projection.depth) *
            (crop.bottom - crop.top));
        return {
          distance,
          projectedPixels,
          visible: sphereVisible(center, radius),
        };
      },
    );

  const tierCounts: IMeasureGeometryFormationTierCounts = {
    hero: 0,
    near: 0,
    far: 0,
  };
  let nearestDistance: number = Number.POSITIVE_INFINITY;
  let farthestDistance: number = Number.NEGATIVE_INFINITY;
  let minimumProjectedPixels: number = Number.POSITIVE_INFINITY;
  let maximumProjectedPixels: number = Number.NEGATIVE_INFINITY;
  let culled: number = 0;

  runtime.chunks.forEach(
    (chunk: (typeof runtime.chunks)[number], index: number): void => {
      const measurement: (typeof chunkMeasurements)[number] =
        chunkMeasurements[index]!;
      nearestDistance = Math.min(nearestDistance, measurement.distance);
      farthestDistance = Math.max(farthestDistance, measurement.distance);
      minimumProjectedPixels = Math.min(
        minimumProjectedPixels,
        measurement.projectedPixels,
      );
      maximumProjectedPixels = Math.max(
        maximumProjectedPixels,
        measurement.projectedPixels,
      );
      if (measurement.visible === false) {
        culled += chunk.anonymousCount;
        return;
      }
      const lod: IAutoMovieFormationLodSelection["lod"] =
        AutoMovieEnginePopulationFormation.selectFormationLod({
          lod: runtime.lod,
          distance: measurement.distance,
          projectedPixels: measurement.projectedPixels,
          previous: null,
        }).lod;
      tierCounts[lod.tier] += chunk.anonymousCount;
    },
  );

  let heroVisible: number = 0;
  for (const hero of runtime.heroes) {
      const node:
        | IAutoMovieCompiledShotSource["scene"]["nodes"][number]
        | undefined = compiled.scene.nodes.find(
        (
          candidate: IAutoMovieCompiledShotSource["scene"]["nodes"][number],
        ): boolean => candidate.id === hero.actor,
      );
      if (node === undefined) continue;
      const found = reader.find(
        hero.actor,
        compiled.shot.id,
      );
      if (!found.success) return found;
      const sampled = reader.prepareSpatial(found.value)(sampledTime);
      if (!sampled.success) return sampled;
      const source = sampled.value;
      const formed: IAutoMovieTransform = AutoMovieEnginePopulationFormation.prepareComposeFormationHeroTransform(
        hero.transform,
        runtime.anchor,
        runtime.facingDeg,
      )(source.nodeTransform, sampledMotion);
      const point: IAutoMovieVector3 =
        source.poseRoot === null
          ? formed.translation
          : AutoMovieEngineBeat.placeTransformedPoint(formed, source.poseRoot.translation);
      const projectionRadius: number =
        runtime.projectionRadius *
        Math.max(
          Math.abs(formed.scale.x),
          Math.abs(formed.scale.y),
          Math.abs(formed.scale.z),
        );
      if (sphereVisible(point, projectionRadius)) heroVisible++;
  }

  return {
    success: true,
    value: {
      kind: "measurement",
      values: {
        designCount: formation.count,
        materializedCount: runtime.count,
        anonymousCount: runtime.anonymousCount,
        heroCount: runtime.heroes.length,
        chunkCount: runtime.chunks.length,
        participatingShots: participatingShots.length,
        width,
        depth,
        centroidX: centroid.x,
        centroidY: centroid.y,
        centroidZ: centroid.z,
        facingDeg: formation.facingDeg,
        sampledTime,
        motionOffsetX: sampledMotion.translation.x,
        motionOffsetY: sampledMotion.translation.y,
        motionOffsetZ: sampledMotion.translation.z,
        motionFacingOffsetDeg: sampledMotion.facingOffsetDeg,
        lateralSpacingScale: sampledMotion.spacingScale.lateral,
        depthSpacingScale: sampledMotion.spacingScale.depth,
        routeClearance,
        representativeSlots: representative.length,
        groundViolations: groundViolations.length,
        nearestDistance,
        farthestDistance,
        minimumProjectedPixels,
        maximumProjectedPixels,
        heroVisible,
        nearVisible: tierCounts.near,
        farVisible: tierCounts.far,
        culled,
        compiledDigest: runtime.digest,
        state: "compiled",
      },
    },
  };
}

interface IMeasureGeometryFormationChunkMeasurement {
  distance: number;
  projectedPixels: number;
  visible: boolean;
}

interface IMeasureGeometryFormationTierCounts {
  hero: number;
  near: number;
  far: number;
}
