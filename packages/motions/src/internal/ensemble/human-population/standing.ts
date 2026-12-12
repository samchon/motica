import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPopulation,
  IAutoMoviePose,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareFindEnteredHumanSegment } from "../../action-placement/prepareFindEnteredHumanSegment";
import { floor as humanSupportFrameFloor } from "../../carrier-support/human-support-frame/floor";
import { humanFrameHeading } from "../../reference-frames/humanFrameHeading";
import { humanFrameTurn } from "../../reference-frames/humanFrameTurn";
import type { IPerformance as IHumanPopulationPerformance } from "./IPerformance";
import type { ISegment as IHumanPopulationSegment } from "./ISegment";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Hold the displayed pose at the chosen stand's `settled` event. Every phase
 * uses that pose with zero stride, expressed at the slot origin facing +Z
 * with the root height measured above the stand's floor. The segment's placed
 * duration gives the period of the pose take. The take may use a settled
 * event at the end when the performance still displays that stand at the
 * event.
 *
 * @param performance The performance containing the template stand.
 * @param template The template's subject id.
 * @param from Film second used to select the template's active stand.
 * @param samples Positive integral phase count below 2^32, matching other
 * takes baked with this one.
 * @returns A held `stand` take, or a finding when the selected action has no settled stand on
 * ground within its placed span or the sample count is invalid.
 */
export function standing(
  performance: IHumanPopulationPerformance,
  template: string,
  from: number,
  samples: number,
): IAutoMovieResult<IAutoMovieMotionHumanPopulation.ICycle, IAutoMovieMotionError, null> {
  if (!Number.isInteger(samples) || samples <= 0 || samples >= 2 ** 32)
    return refuseHumanMotion({
      kind: "parameter",
      performer: template,
      axis: "samples",
      value: samples,
      reason: "a standing take needs a positive whole phase count",
      fix: "give the same positive phase count as the other pose takes",
    }, from);
  const segments: readonly IHumanPopulationSegment[] =
    performance.segments(template);
  const terminal: IHumanPopulationSegment | undefined = segments.at(-1);
  const entered = prepareFindEnteredHumanSegment(segments);
  const selected: IHumanPopulationSegment | undefined = entered(from);
  const segment: IHumanPopulationSegment | undefined =
    selected !== undefined && (from < selected.end || (selected === terminal && from === selected.end))
      ? selected
      : undefined;
  const settled: IAutoMovieMotionEvent | undefined =
    segment?.motion.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "settled",
    );
  const t: number | null =
    segment === undefined || settled === undefined
      ? null
      : segment.offset + settled.time;
  // A successor entering at the event takes over the display. The last
  // segment can still supply its exact ending pose.
  if (
    segment?.name !== "stand" ||
    t === null ||
    t < segment.entryTime ||
    t > segment.end ||
    entered(t) !== segment ||
    segment.motion.contacts.some(
      (contact: IAutoMovieMotionHumanContactWindow): boolean =>
        contact.support.kind !== "ground",
    )
  )
    return refuseHumanMotion({
      kind: "participant",
      performer: template,
      axis: "standing",
      value: segment?.name ?? null,
      reason: `${template} has no settled stand on ground to hold at ${from.toFixed(3)} s`,
      fix: "select a stand whose settled pose is displayed on ground",
    }, from);

  const pose: IAutoMoviePose = performance.pose(template)(t);
  const floor: number = humanSupportFrameFloor(
    segment.context.body,
    segment.context.entry,
  );
  const held: IAutoMoviePose =
    pose.root === null
      ? pose
      : {
          ...pose,
          root: {
            ...pose.root,
            translation: { x: 0, y: pose.root.translation.y - floor, z: 0 },
            rotation: AutoMovieEngineQuaternion.multiply(
              humanFrameTurn(-humanFrameHeading(pose.root.rotation)),
              pose.root.rotation,
            ),
          },
        };
  return { success: true, value: {
    gait: "stand",
    period: segment.end - segment.entryTime,
    strideMeters: 0,
    poses: new Array<IAutoMoviePose>(samples).fill(held),
  } };
}
