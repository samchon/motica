import { AutoMovieEnginePlayback } from "@automovie/engine";
import type { IAutoMovieInspectionDiagnostics, IAutoMovieSceneCollision } from "@automovie/interface";

import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import type { IAutoMovieRenderObservePlacedSceneCheck } from "../../scene/IAutoMovieRenderObservePlacedSceneCheck";
import { isDisplayed } from "../camera-inspection/isDisplayed";
import { observePlacedInspectionCamera } from "../camera-inspection/observePlacedInspectionCamera";
import { collectCollisionParts } from "../collision-inspection/collectCollisionParts";
import { createPersistentCollisionWorld } from "../collision-inspection/createPersistentCollisionWorld";
import { createVersionedGeometryReadings } from "../collision-inspection/createVersionedGeometryReadings";
import { observePersistentLayerCollisions } from "../collision-inspection/observePersistentLayerCollisions";
import { prepareSettledCollisionPartsReader } from "../collision-inspection/prepareSettledCollisionPartsReader";
import { readCollisionInstances } from "../collision-inspection/readCollisionInstances";
import { syncPersistentCollisionWorld } from "../collision-inspection/syncPersistentCollisionWorld";
import type { ICollisionMotionInstant } from "../inspection-identity/ICollisionMotionInstant";
import type { IObserveLayerSettled } from "../inspection-identity/IObserveLayerSettled";
import { PLACED_CONTACT_ROLES } from "../inspection-identity/PLACED_CONTACT_ROLES";
import { observePlacedScene } from "../inspection-identity/observePlacedScene";
import { observePlacedSceneCollisionMotion } from "../inspection-identity/observePlacedSceneCollisionMotion";
import { observePlacedSceneCollisions } from "../inspection-identity/observePlacedSceneCollisions";
import { readInstant } from "../inspection-identity/readInstant";
import { readRenderInspectionEntityPath } from "../inspection-identity/readRenderInspectionEntityPath";
import { selectPlacedContactRoles } from "../inspection-identity/selectPlacedContactRoles";
import { FILM_COLLISION_CACHES } from "./FILM_COLLISION_CACHES";
import type { IFilmProductionCollisionCache } from "./IFilmProductionCollisionCache";
import type { IInspectFilmProductionProps } from "./IInspectFilmProductionProps";
import { PLACED_COLLISION_LIMITS } from "./PLACED_COLLISION_LIMITS";
import { PLACED_MOTION_LIMITS } from "./PLACED_MOTION_LIMITS";
import { isSnapshottedInstant } from "./isSnapshottedInstant";
import { prepareFilmCollisionMotion } from "./prepareFilmCollisionMotion";

/**
 * Collect stock review checks from the same world that will be drawn.
 *
 * The film adapter checks the placed scene and camera and consumes the existing
 * native performance frame when offered. Without authored layers the whole
 * scene is one automatic collision layer: every drawn box, closed prop, skin,
 * formation member and cord segment is checked, and its unresolved coverage is
 * reported without blocking delivery. Authored shot layers mark their own
 * collision obligations required. When the subject places synchronously, the
 * motion since the preceding output instant is subdivided at placed instants to
 * find crossings no drawn frame shows, except across a cut or declared break of
 * the production's playback; the drawn second is placed again before returning.
 * Random seeks and sequential playback examine the same span, so they report
 * the same result.
 *
 * A capture or delivery sample also carries the film's human performance
 * verdicts when the mount supplies its reader: every finding and coverage row
 * of the whole-performance report, the same in each packet of the run. The
 * interactive viewer samples only the findings retained during preparation.
 *
 * @param props Film identity, production inspection sources, prepared geometry
 *   queries, the run's verdict reader and the one settled draw sample.
 * @returns One serializable packet carrying the scene, collision and authored
 *   camera observations.
 */
export function inspectFilmProduction(
  props: IInspectFilmProductionProps,
): IAutoMovieInspectionDiagnostics {
  const { name, production, geometry, sample } = props;
  const authored: IAutoMovieInspectionDiagnostics | undefined =
    production.inspectPlaced?.(sample);
  const checks: readonly IAutoMovieRenderObservePlacedSceneCheck[] | undefined =
    production.inspectionChecks?.(sample);
  const placedRoles: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance[] =
    (checks ?? []).flatMap(({ input, contactAllowance }) =>
      (input.kind === "scene-support" || input.kind === "scene-grip") &&
      contactAllowance !== undefined
        ? [contactAllowance]
        : [],
    );
  const roleSource: ReturnType<typeof PLACED_CONTACT_ROLES.get> =
    checks === undefined ? undefined : PLACED_CONTACT_ROLES.get(checks);

  function layersAt(
    seconds: number,
  ): AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"] {
    const entries = production.playback?.timeline.entries;
    const current: boolean = seconds === sample.time.filmTime;
    const entry = current || entries === undefined
      ? undefined
      : AutoMovieEnginePlayback.playbackEntryAt(entries, seconds);
    const placed: typeof sample = current ? sample : {
      ...sample,
      time: {
        filmTime: seconds,
        ...(entry === undefined ? {} : { shot: {
          path: entry.shot,
          time: AutoMovieEnginePlayback.playbackEntryTime(entry, seconds),
        } }),
      },
    };
    const layers: AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"] =
      production.inspectionLayers?.(placed) ??
      [{ id: name, root: sample.scene, localSeconds: seconds }];
    const roles: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance[] =
      current || roleSource === undefined
        ? placedRoles
        : selectPlacedContactRoles(roleSource, seconds);
    const resolved: AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"] =
      roles.length === 0 ? layers : layers.map((layer) => {
        const frontiers: NonNullable<Parameters<typeof readRenderInspectionEntityPath>[0]["frontiers"]> = new Map();
        const roleWindows: IAutoMovieSceneCollision.IAllowance[] = [];
        for (const { first, second, ...role } of roles)
          if (isDisplayed(layer.root, first) && isDisplayed(layer.root, second))
            roleWindows.push({
              ...role,
              first: readRenderInspectionEntityPath({ root: layer.root, object: first, frontiers }),
              second: readRenderInspectionEntityPath({ root: layer.root, object: second, frontiers }),
            });
        return roleWindows.length === 0
          ? layer
          : { ...layer, filmContactAllowances: [...(layer.filmContactAllowances ?? []), ...roleWindows] };
      });
    return sample.place === undefined || props.fps === undefined
      ? resolved
      : resolved.map((layer) => layer.sweeps === undefined ? { ...layer, sweeps: [] } : layer);
  }
  const layers: AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"] =
    layersAt(sample.time.filmTime);
  const native: Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> =
    observePlacedScene({
      scene: sample.scene,
      camera: sample.camera,
      time: sample.time,
      physicalFrame: production.performance?.frame(),
      checks,
    });
  let cache: IFilmProductionCollisionCache | undefined =
    FILM_COLLISION_CACHES.get(production);
  if (cache === undefined) {
    cache = {
      readings: createVersionedGeometryReadings(),
      pairCache: new Map(),
    };
    FILM_COLLISION_CACHES.set(production, cache);
  }
  const sweep: AutoMovieRenderInspection.IPlacedSceneCollisionMotionProps | undefined =
    prepareFilmCollisionMotion(props, layersAt);
  const canReuseSettled: boolean =
    sample.mode !== "viewer" && production.inspectionLayers === undefined;
  const collectSettled =
    production.inspectionLayers === undefined &&
    sweep?.continuous === true &&
    sweep.fromSeconds < sample.time.filmTime
      ? prepareSettledCollisionPartsReader(cache.readings)
      : (
          layer: Parameters<typeof collectCollisionParts>[0],
          budget: Parameters<typeof collectCollisionParts>[1],
        ) =>
          collectCollisionParts(
            layer,
            budget,
            readCollisionInstances,
            cache.readings,
          );
  const settledEnd: Map<string, IObserveLayerSettled> | undefined =
    canReuseSettled ? new Map() : undefined;

  const collisionProps: AutoMovieRenderInspection.IPlacedSceneCollisionProps = {
    time: sample.time,
    layers,
    geometry,
    // Region bounds gave the same findings and coverage as group bounds and
    // were faster on sparse and 2,048 and 8,192 member formation scenes.
    refinement: "region",
    limits: PLACED_COLLISION_LIMITS[sample.mode],
  };

  let collision: Pick<
    IAutoMovieInspectionDiagnostics,
    "findings" | "coverage"
  >;
  const singleLayer: AutoMovieRenderInspection.IPlacedSceneCollisionLayer | undefined =
    canReuseSettled && layers.length === 1 ? layers[0] : undefined;
  const canUsePersistentWorld: boolean =
    singleLayer !== undefined &&
    singleLayer.opaque === undefined &&
    singleLayer.ownership === undefined &&
    (singleLayer.allowances?.length ?? 0) === 0 &&
    (singleLayer.filmContactAllowances?.length ?? 0) === 0 &&
    (singleLayer.sweeps?.length ?? 0) === 0;

  if (canUsePersistentWorld && singleLayer !== undefined) {
    if (
      cache.world === undefined ||
      cache.world.root !== singleLayer.root ||
      cache.world.layerId !== singleLayer.id ||
      !syncPersistentCollisionWorld(cache.world)
    )
      cache.world = createPersistentCollisionWorld(
        singleLayer.root,
        singleLayer.id,
        cache.readings,
      );
    if (!cache.world.unsupportedForPersistent) {
      const observed: ReturnType<typeof observePersistentLayerCollisions> =
        observePersistentLayerCollisions(
          cache.world,
          collisionProps,
          singleLayer,
        );
      collision = observed.result;
      settledEnd?.set(observed.settled.layerId, observed.settled);
    } else {
      collision = observePlacedSceneCollisions(
        collisionProps,
        collectSettled,
        settledEnd === undefined
          ? undefined
          : (settled: IObserveLayerSettled): void => {
              settledEnd.set(settled.layerId, settled);
            },
        cache.pairCache,
      );
    }
  } else {
    collision = observePlacedSceneCollisions(
      collisionProps,
      collectSettled,
      settledEnd === undefined
        ? undefined
        : (settled: IObserveLayerSettled): void => {
            settledEnd.set(settled.layerId, settled);
          },
      canReuseSettled ? cache.pairCache : undefined,
    );
  }

  const previous: IFilmProductionCollisionCache["previous"] = cache.previous;
  const previousInstant: ICollisionMotionInstant | undefined =
    canReuseSettled &&
    sweep !== undefined &&
    sweep.continuous &&
    sweep.fromSeconds < sample.time.filmTime &&
    previous !== undefined &&
    previous.name === name &&
    previous.seconds === sweep.fromSeconds &&
    previous.mode === sample.mode &&
    previous.fps === props.fps &&
    previous.root === sample.scene &&
    previous.geometry === geometry
      ? previous.instant
      : undefined;
  let endInstant: ICollisionMotionInstant | undefined;
  const motion: Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> =
    sweep === undefined
      ? { findings: [], coverage: [] }
      : observePlacedSceneCollisionMotion(sweep, collectSettled, {
          readings: cache.readings,
          ...(settledEnd === undefined ? {} : { settledEnd }),
          ...(previousInstant === undefined ? {} : { previousInstant }),
          ...(canReuseSettled
            ? {
                onEndInstant: (instant: ICollisionMotionInstant): void => {
                  endInstant = instant;
                },
              }
            : {}),
        });
  if (
    canReuseSettled &&
    endInstant === undefined &&
    props.fps !== undefined &&
    settledEnd !== undefined &&
    settledEnd.size === layers.length
  )
    endInstant = readInstant(
      sample.time.filmTime,
      layers,
      { ...PLACED_MOTION_LIMITS[sample.mode] },
      geometry,
      true,
      collectSettled,
      settledEnd,
      undefined,
      previousInstant,
    );
  cache.previous =
    canReuseSettled &&
    props.fps !== undefined &&
    endInstant !== undefined &&
    isSnapshottedInstant(endInstant)
      ? {
          name,
          seconds: sample.time.filmTime,
          mode: sample.mode,
          fps: props.fps,
          root: sample.scene,
          geometry,
          instant: endInstant,
        }
      : undefined;
  const required: IAutoMovieRenderFilmProduction.IInspectionCamera | undefined =
    production.inspectionCamera?.(sample);
  const camera: Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> =
    observePlacedInspectionCamera({
      sample,
      targets: required?.targets ?? [],
      ...(required?.nearSurface === undefined
        ? {}
        : { nearSurface: required.nearSurface }),
    });
  const human: IAutoMovieRenderFilmProduction.IVerdicts =
    sample.mode === "viewer" || props.verdicts === undefined
      ? { findings: [], coverage: [] }
      : props.verdicts();
  const preparedMotion: ReturnType<NonNullable<IInspectFilmProductionProps["motionDiagnostics"]>> | undefined =
    sample.mode === "viewer"
      ? props.previewMotion?.(sample.time.filmTime)
      : props.motionDiagnostics?.(
          sample.time.filmTime,
          sample.witnessWindow,
          sample.mode === "capture" && sample.time.outputFrame === undefined,
        );
  const shot: IAutoMovieInspectionDiagnostics.IShotTime | undefined =
    layers.length === 1 && layers[0]!.shotPath !== undefined
      ? { path: layers[0]!.shotPath, time: layers[0]!.localSeconds }
      : undefined;
  return {
    scope:
      authored?.scope ??
      JSON.stringify([
        name,
        ...layers.map((layer: (typeof layers)[number]): string => layer.id),
      ]),
    time: authored?.time ?? {
      ...sample.time,
      ...(shot === undefined ? {} : { shot }),
    },
    findings: [
      ...native.findings,
      ...collision.findings,
      ...motion.findings,
      ...camera.findings,
      ...human.findings,
      ...(props.playbackDiagnostics?.findings ?? []),
      ...(preparedMotion?.findings ?? []),
      ...(authored?.findings ?? []),
    ],
    coverage: [
      ...native.coverage,
      ...collision.coverage,
      ...motion.coverage,
      ...camera.coverage,
      ...human.coverage,
      ...(props.playbackDiagnostics?.coverage ?? []),
      ...(preparedMotion?.coverage ?? []),
      ...(authored?.coverage ?? []),
    ],
  };
}
