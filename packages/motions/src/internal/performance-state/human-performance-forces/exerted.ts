import type {
  IAutoMovieMotionHumanForceSustainedInput,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSustainedForce,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../../law/AutoMovieMotionHumanRefusal";
import { warnHumanRefusal } from "../../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../IHumanPerformanceState";
import { film } from "./film";

/**
 * Every placed action's forces in film seconds, in performer order and then
 * placement order, each clipped to the seconds its action plays; a force left
 * with no seconds is dropped.
 */
export function exerted(
  input: IAutoMovieMotionHumanPerformance.IInput,
  state: IHumanPerformanceState,
): IAutoMovieMotionHumanSustainedForce[] {
  const performers: string[] = input.performers.map(
    (p: IAutoMovieMotionHumanPerformer): string => p.subject,
  );
  const result: IAutoMovieMotionHumanSustainedForce[] = [];
  for (const person of state.people) {
    const subject: string = person.performer.subject;
    for (const segment of [...person.segments, ...person.overlays])
      segment.motion.forces.forEach(
        (force: IAutoMovieMotionHumanForceSustainedInput, k: number): void => {
          if (!performers.includes(force.subject)) {
            warnHumanRefusal(
              new AutoMovieMotionHumanRefusal({
                kind: "participant",
                axis: `forces[${k}].subject`,
                value: force.subject,
                feasible: { kind: "alternatives", values: performers },
                reason: `the action exerts a force on "${force.subject}", whom the performance does not perform`,
                fix: "exert the force on a performer of the performance",
                performer: subject,
                act: segment.name,
              }),
            );
            return;
          }
          const moved: IAutoMovieMotionHumanSustainedForce | null = film(
            force,
            segment,
          );
          if (moved !== null) result.push(moved);
        },
      );
  }
  return result;
}
