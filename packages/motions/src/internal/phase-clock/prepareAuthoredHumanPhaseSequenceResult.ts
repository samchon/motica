import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionClockPhase,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPhaseTimingAxis } from "./IPhaseTimingAxis";
import { MOTION_CLOCK_END } from "./MOTION_CLOCK_END";
import { MOTION_CLOCK_START } from "./MOTION_CLOCK_START";
import { fixedPhaseLengths } from "./fixedPhaseLengths";
import { motionClockSequence } from "./motionClockSequence";
import { motionMannerTime } from "./motionMannerTime";
import { prepareHumanPhaseAliases } from "./prepareHumanPhaseAliases";
import { preparePhaseTiming } from "./preparePhaseTiming";
import { readAuthoredHumanPhases } from "./readAuthoredHumanPhases";
import { readMotionManner } from "./readMotionManner";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the action's named phases together with any timing refusal. */
export function prepareAuthoredHumanPhaseSequenceResult<
  Name extends string,
  Alias extends string = never,
>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPhases.ISequence<Name, Alias>,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<Name | "start" | "end" | Alias>, IAutoMovieMotionError, null> {
  const names: Set<string> = new Set();
  const lengths: IPhaseTimingAxis[] = [];
  for (const [i, phase] of props.phases.entries()) {
    const name: string = phase.name;
    const reserved: boolean =
      name === MOTION_CLOCK_START || name === MOTION_CLOCK_END;
    if (reserved || names.has(name))
      return refuseHumanMotion({
        kind: "parameter",
        performer: context.subject,
        axis: `phases[${i}].name`,
        value: name,
        reason: reserved
          ? `"${name}" is an instant every clock has`
          : `"${name}" names an earlier phase too`,
        fix: "give each phase its own name other than start and end",
      }, context.offset);
    names.add(name);
    lengths.push({ opening: name, axis: `phases[${i}].length`, length: phase.length });
  }
  const holds: string[] = props.phases.flatMap(
    (phase: IAutoMovieMotionHumanPhases.IPhase<Name>): string[] =>
      phase.still === true ? [phase.name] : [],
  );
  const fixed: string[] = props.phases.flatMap(
    (phase: IAutoMovieMotionHumanPhases.IPhase<Name>): string[] =>
      phase.still !== true && phase.fixed === true ? [phase.name] : [],
  );
  const silent: string[] = props.phases.flatMap(
    (phase: IAutoMovieMotionHumanPhases.IPhase<Name>): string[] =>
      phase.event === false ? [phase.name] : [],
  );
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(
    context,
    props.manner,
  );
  if (!manner.success) return locate(manner);
  const modifiers: IAutoMovieMotionManner.IModifiers = manner.value;
  const spans = (): IAutoMovieMotionManner.ISpans => ({
    holds,
    fixed: [...fixed, ...fixedPhaseLengths(lengths)],
  });
  const timing: ReturnType<typeof preparePhaseTiming> = preparePhaseTiming(
    context,
    lengths,
    (durations: readonly number[]): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> => {
      const phases: IAutoMovieMotionClockPhase[] = lengths.map(
        (axis: IPhaseTimingAxis, i: number): IAutoMovieMotionClockPhase => ({
          name: axis.opening,
          duration: durations[i]!,
        }),
      );
      if (
        phases.every(
          (p: IAutoMovieMotionClockPhase): boolean => p.duration === 0,
        )
      )
        return refuseHumanMotion({
          kind: "parameter",
          performer: context.subject,
          axis: "phases",
          value: props.phases.length,
          reason: "the phases have no length at all",
          fix: "give at least one phase a positive length in seconds or as a timed movement",
        }, context.offset);
      return { success: true, value: motionMannerTime(motionClockSequence(phases), modifiers, spans()) };
    },
    () => ({
      modifiers,
      manner: spans(),
      spans: [
        { opening: MOTION_CLOCK_START, duration: 0 },
        ...lengths.map(({ opening }, index) => ({ opening, index })),
      ],
    }),
  );
  if (!timing.success) return locate(timing);
  const aliases: ReturnType<typeof prepareHumanPhaseAliases> = prepareHumanPhaseAliases(
    "names", props.names ?? {}, timing.value.clock, [], (instant: string): string => instant,
  );
  const warnings: IAutoMovieMotionError[] = [
    ...(manner.warnings ?? []),
    ...(timing.warnings ?? []),
    ...(aliases.warnings ?? []),
  ];
  const notices: Pick<typeof timing, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!aliases.success) return locate({ ...aliases, ...notices });
  return {
    success: true,
    value: readAuthoredHumanPhases<Name | "start" | "end" | Alias>(timing.value.clock, {
      placement: { subject: context.subject, offset: context.offset },
      aliases: aliases.value,
      silent,
      uses: timing.value.uses,
    }),
    ...notices,
  };

  function locate(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return {
      ...failure,
      errors: failure.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => {
        const performer: string = finding.performer || context.subject;
        return {
          ...finding,
          performer,
          location: {
            ...finding.location,
            subject: finding.location?.subject ?? performer,
            filmTime: finding.location?.filmTime ?? context.offset,
          },
        };
      }),
    };
  }
}
