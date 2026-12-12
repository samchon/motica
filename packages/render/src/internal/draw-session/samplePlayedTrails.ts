import { AutoMovieEnginePlayback } from "@automovie/engine";
import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionRequest,
  IAutoMovieInspectionTrail,
  IAutoMoviePlaybackEntry,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import { sampleInspectionTrails } from "../diagnostic-overlays/sampleInspectionTrails";
import { planInspectionTrailTimes } from "../inspection-identity/planInspectionTrailTimes";
import { MAXIMUM_PATTERNS } from "./MAXIMUM_PATTERNS";
import { placeDrawLayer } from "./placeDrawLayer";
import { planDrawPicture } from "./planDrawPicture";
import { readMotionTrailSample } from "./readMotionTrailSample";

/**
 * Sample bounded world-origin trails for the paths matching the drawn pose.
 * Each time uses the entry the film picture actually shows. Entry changes,
 * declared playback breaks and missing samples separate segments. An object
 * or ancestor change also starts a segment unless the producer authorizes the
 * same supported origin within that occurrence. Positions are sampled world
 * metres. Stationary segments describe only sampled positions. With
 * `inspectMotionTrail`, each sample can also carry the source route, exact
 * shot clock, placed forward, delivery-camera projection and selected support
 * observation. Changes in route or support identity split segments.
 *
 * An empty trail request takes no placements. Invalid time or more than 16
 * patterns rejects before placement, and more than 64 selected paths rejects
 * before sampling. Selection first places the drawn second; sampling then
 * shares one awaited placement across paths at each planned second. The
 * caller must place the drawn second again before observing or painting it.
 * An optional current check stops obsolete work between placements and
 * discards its results.
 */
export async function samplePlayedTrails(
  name: string,
  scene: IAutoMovieRenderDrawScene<never>,
  request: IAutoMovieInspectionRequest,
  seconds: number,
  current?: () => boolean,
): Promise<IAutoMovieInspectionTrail[]> {
  if (request.trail.length === 0 || current?.() === false) return [];
  if (request.trail.length > MAXIMUM_PATTERNS)
    throw new Error(
      "A trail can request at most " + MAXIMUM_PATTERNS + " path patterns",
    );
  const times: number[] = planInspectionTrailTimes({
    request,
    seconds,
    durationSeconds: scene.durationSeconds,
  });
  const producer = scene.inspectMotionTrail;
  const {
    cut,
    sequence,
    trailDiscontinuities,
  }: IAutoMovieRenderDrawScene<never> = scene;
  const interrupted =
    cut === undefined ||
    sequence === undefined ||
    trailDiscontinuities === undefined ||
    trailDiscontinuities.length === 0
      ? undefined
      : (before: number, after: number): boolean => {
          const relation =
            AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary({
              sequence,
              timeline: cut,
              before,
              after,
              discontinuities: trailDiscontinuities,
            });
          const boundary = relation.value?.boundary;
          return boundary === "discontinuity" || boundary === "cut";
        };
  let time: IAutoMovieInspectionDiagnostics.ITime;
  let entryIndex: number | null = null;
  async function seek(at: number): Promise<number | null> {
    const plan = planDrawPicture(name, scene, at);
    await placeDrawLayer(name, scene, plan.placed, at);
    entryIndex = plan.placed?.entry ?? null;
    if (producer !== undefined) {
      const entry: IAutoMoviePlaybackEntry | undefined =
        entryIndex === null ? undefined : scene.cut?.entries[entryIndex];
      const index: number = Math.round(at * scene.fps);
      time = {
        filmTime: at,
        ...(index >= 0 && index / scene.fps === at && at < scene.durationSeconds
          ? { outputFrame: index }
          : {}),
        ...(entry === undefined
          ? {}
          : {
              shot: {
                path: entry.shot,
                time: AutoMovieEnginePlayback.playbackEntryTime(entry, at),
              },
            }),
      };
      const aspect: number = scene.width / scene.height;
      if (scene.camera.aspect !== aspect) {
        scene.camera.aspect = aspect;
        scene.camera.updateProjectionMatrix();
      }
      scene.camera.updateWorldMatrix(true, false);
    }
    return entryIndex;
  }
  await seek(seconds);
  if (current?.() === false) return [];
  return sampleInspectionTrails({
    scene: scene.scene,
    patterns: request.trail,
    times,
    seek,
    ...(interrupted === undefined ? {} : { interrupted }),
    ...(producer === undefined
      ? {}
      : {
          inspect: (path, object, origin) => {
            const query = { time, entry: entryIndex, path, object };
            return readMotionTrailSample(
              scene,
              query,
              origin,
              producer.read(query),
            );
          },
        }),
    ...(current === undefined ? {} : { current }),
  });
}
