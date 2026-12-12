import type {
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../IHumanPerformanceState";
import type { IGiven } from "./IGiven";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * The cues the placed actions give, in walk order: each cue at its action's
 * film start plus its second, inside the action's active span. A cue to an id
 * the performance does not place is refused.
 */
export function given(
  input: IAutoMovieMotionHumanPerformance.IInput,
  state: IHumanPerformanceState,
  entities: readonly IAutoMovieMotionHumanPerformance.IEntity[] = input.entities ?? [],
): readonly IGiven[] {
  const placed: string[] = [
    ...input.performers.map(
      (p: IAutoMovieMotionHumanPerformer): string => p.subject,
    ),
    ...(input.props ?? []).map(
      (p: IAutoMovieMotionHumanProp): string => p.subject,
    ),
    ...entities.map(
      (e: IAutoMovieMotionHumanPerformance.IEntity): string => e.id,
    ),
  ];
  return state.people.flatMap(
    (person: IAutoMovieMotionHumanSegment.IPerson): readonly IGiven[] =>
      [...person.segments, ...person.overlays].flatMap(
        (segment: IAutoMovieMotionHumanSegment): readonly IGiven[] =>
          segment.motion.cues.flatMap(
            (
              cue: IAutoMovieMotionHumanAuthoring.ICue,
              k: number,
            ): readonly IGiven[] => {
              if (!placed.includes(cue.entity))
                throw createHumanMotionAbort({
                  structural: true,
                  kind: "participant",
                  axis: `cues[${k}].entity`,
                  value: cue.entity,
                  feasible: { kind: "alternatives", values: placed },
                  reason: `the action cues "${cue.entity}", which the performance does not place`,
                  fix: "cue a performer, a prop or an entity the performance places",
                  performer: person.performer.subject,
                  act: segment.name,
                });
              const time: number = segment.offset + cue.time;
              return time < segment.entryTime || time > segment.end
                ? []
                : [
                    {
                      subject: cue.entity,
                      cue: { name: cue.name, time: time },
                    },
                  ];
            },
          ),
      ),
  );
}
