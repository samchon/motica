import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCrowd,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { WALK_FROUDE } from "../gait-admission/WALK_FROUDE";
import { STEP as HUMAN_CROWD_STEP } from "../gait-admission/human-crowd/STEP";
import { steer as humanCrowdSteer } from "../gait-admission/human-crowd/steer";
import type { IWalk as IHumanManoeuvreWalk } from "../locomotion/human-manoeuvre/IWalk";
import { SPAN as HUMAN_MANOEUVRE_SPAN } from "../locomotion/human-manoeuvre/SPAN";
import { STEERED as HUMAN_MANOEUVRE_STEERED } from "../locomotion/human-manoeuvre/STEERED";

/**
 * Each member's way to its new slot through the crowd's steering pass
 * (`HumanCrowd.steer`), the members walking from where they stand at the word:
 * the steered trajectory sampled every `STEERED` seconds, ending on the slot. The
 * pass runs for `SPAN` times the time the longest straight way takes at the
 * slowest member's walk, which leaves room to go round.
 */
export function manoeuvreSteered(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  manoeuvre: IAutoMovieMotionHumanManoeuvre,
  walks: readonly IHumanManoeuvreWalk[],
): IAutoMovieResult<IAutoMovieVector3[][], IAutoMovieMotionError, IAutoMovieMotionHumanCrowd.IResult | null> {
  const longest: number = Math.max(
    1e-3,
    ...walks.map((walk: IHumanManoeuvreWalk): number =>
      Math.hypot(walk.end.at.x - walk.start.x, walk.end.at.z - walk.start.z),
    ),
  );
  const slowest: number = Math.min(
    ...ensemble.members.map(
      (m: IAutoMovieMotionHumanEnsemble.IMember): number =>
        Math.sqrt(
          WALK_FROUDE.normal *
            AutoMovieEngineGravity.STANDARD *
            m.body.measure.hipHeight,
        ),
    ),
  );
  const end: number =
    manoeuvre.time + (HUMAN_MANOEUVRE_SPAN * longest) / slowest;
  const placed: IAutoMovieMotionHumanEnsemble.IEnsemble = {
    ...ensemble,
    members: walks.map(
      (walk: IHumanManoeuvreWalk): IAutoMovieMotionHumanEnsemble.IMember => ({
        ...walk.member,
        place: { at: walk.start, yaw: walk.member.place.yaw },
      }),
    ),
  };
  const result = humanCrowdSteer(
    placed,
    {
      goals: (m: IAutoMovieMotionHumanEnsemble.IMember): IAutoMovieVector3 =>
        walks[m.index]!.end.at,
      gait: manoeuvre.gait === "run" ? "run" : "walk",
      start: manoeuvre.time,
      end,
    },
    Math.max(1, Math.round(HUMAN_MANOEUVRE_STEERED / HUMAN_CROWD_STEP)),
  );
  if (!result.success) return result;
  return { ...result, value: result.value.trajectories.map(
    (
      { frame }: IAutoMovieMotionHumanCrowd.ITrajectory,
      i: number,
    ): IAutoMovieVector3[] => {
      const way: IAutoMovieVector3[] = frame.samples.map(
        (s: IAutoMovieMotionHumanFormation.ISample): IAutoMovieVector3 => ({
          x: s.x,
          y: 0,
          z: s.z,
        }),
      );
      return [...way, walks[i]!.end.at];
    },
  ) };
}
