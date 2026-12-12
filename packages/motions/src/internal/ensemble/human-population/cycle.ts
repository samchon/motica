import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPopulation,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { WALK_LANDING_EVENT } from "../../walk-step-schedule/WALK_LANDING_EVENT";
import type { ICycleNextS } from "./ICycleNextS";
import type { ICycleStrikesB } from "./ICycleStrikesB";
import type { IPerformance as IHumanPopulationPerformance } from "./IPerformance";
import type { ISegment as IHumanPopulationSegment } from "./ISegment";
import { prepareTravelled } from "./prepareTravelled";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Background members handed to the instanced population layer: their places as
 * one formation design, and their motion as a cycle of a performed template
 * member's own displayed poses, so a background soldier marches the march the
 * foreground marches.
 *
 * A population is a detail the author declares (`IHumanEnsemble.detail`), never
 * a camera's choice. A population uses steady motion because a population
 * member cannot be synced, cut or reached, so `cycle` refuses a template whose
 * window is not inside one stepping action. `standing` holds the pose of one
 * settled stand at every phase. The design lays the formation's blocks for the
 * engine's own `formationSlotPosition`, whose placement with the facing turned
 * about is the formation's (`HumanFormation`), so a population member stands on
 * the slot it would have had as a performer; the performed members are its hero
 * overrides.
 */

/**
 * A template member's cycle: its displayed poses over one stride from the
 * first heel strike at or after `from`, at `samples` even phases.
 *
 * @param performance The performance the template is performed in.
 * @param template The template's subject.
 * @param from The film second the cycle is sought from.
 * @param samples How many phases; positive.
 * @returns The cycle, or a finding when no stepping action of the template holds a
 * whole stride from `from`.
 */
export function cycle(
  performance: IHumanPopulationPerformance,
  template: string,
  from: number,
  samples: number,
): IAutoMovieResult<IAutoMovieMotionHumanPopulation.ICycle, IAutoMovieMotionError, null> {
  const segment: IHumanPopulationSegment | undefined = performance
    .segments(template)
    .find(
      (s: IHumanPopulationSegment): boolean =>
        s.entryTime <= from && from < s.end,
    );
  const strikes: ICycleNextS[] = (segment?.motion.events ?? [])
    .filter((e: IAutoMovieMotionEvent): boolean =>
      WALK_LANDING_EVENT.test(e.name),
    )
    .map(
      (e: IAutoMovieMotionEvent): ICycleNextS => ({
        time: segment!.offset + e.time,
        side: e.name.startsWith("left") ? "left" : "right",
      }),
    )
    .filter(
      (s: ICycleStrikesB): boolean =>
        s.time >= from && s.time < segment!.end,
    )
    .sort((a: ICycleStrikesB, b: ICycleStrikesB): number => a.time - b.time);
  const start: ICycleNextS | undefined = strikes[0];
  const next: ICycleNextS | undefined = strikes.find(
    (s: ICycleNextS): boolean =>
      start !== undefined && s.side === start.side && s.time > start.time,
  );
  if (
    segment === undefined ||
    start === undefined ||
    next === undefined ||
    samples <= 0
  )
    return refuseHumanMotion({
      kind: "participant",
      performer: template,
      axis: "cycle",
      value: segment?.name ?? null,
      reason:
        segment === undefined
          ? `${template} performs nothing at ${from.toFixed(3)} s`
          : `${template}'s ${segment.name} holds no whole stride from ${from.toFixed(3)} s, so it is no steady cycle`,
      fix: "take the cycle from a template stepping steadily through a whole stride",
    }, from);

  // The poses over the stride, moved to the origin facing +Z with the travel taken out.
  const period: number = next.time - start.time;
  const shown: (t: number) => IAutoMoviePose = performance.pose(template);
  const first: IAutoMoviePose = shown(start.time);
  const last: IAutoMoviePose = shown(next.time);
  const origin: IAutoMovieVector3 = first.root?.translation ?? {
    x: 0,
    y: 0,
    z: 0,
  };
  const end: IAutoMovieVector3 = last.root?.translation ?? origin;
  const stride: number = Math.hypot(end.x - origin.x, end.z - origin.z);
  const heading: number =
    stride > 1e-9 ? Math.atan2(end.x - origin.x, end.z - origin.z) : 0;
  const back: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    { x: 0, y: 1, z: 0 },
  )((-heading * 180) / Math.PI);
  const travelled: ReturnType<typeof prepareTravelled> = prepareTravelled(
    origin,
    back,
    stride,
  );
  const poses: IAutoMoviePose[] = [];
  for (let i: number = 0; i < samples; ++i) {
    const ratio: number = i / samples;
    poses.push(travelled(ratio, shown(start.time + ratio * period)));
  }
  return { success: true, value: {
    gait: segment.name,
    period: period,
    strideMeters: stride,
    poses,
  } };
}
