import type {
  IAutoMovieMotionHumanCrowd,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanGroup,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { steer as humanCrowdSteer } from "../gait-admission/human-crowd/steer";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Steer members to their goals around one another and fixed obstacles.
 */
export function groupCrowd(
  props: IAutoMovieMotionHumanGroup.ICrowd,
): IAutoMovieMotionHumanGroup.ICrowdResult {
  const diagnostics: IAutoMovieMotionError[] = [];
  function report(finding: IHumanMotionFinding): void {
    diagnostics.push(toHumanMotionError(finding, props.start));
  }
  if (props.end <= props.start)
    report({
      kind: "parameter",
      axis: "end",
      value: props.end,
      feasible: { kind: "range", minimum: props.start, maximum: Infinity, unit: "s", open: "minimum" },
      reason: "steering needs a positive time window",
      fix: "end the pass after its start",
    });
  if (
    props.goals.length !== props.ensemble.members.length ||
    props.ensemble.members.some((member): boolean => !props.goals[member.index]?.length)
  )
    report({
      kind: "parameter",
      axis: "goals",
      value: props.goals,
      feasible: null,
      reason: "every member needs a nonempty goal list",
      fix: "give each member one or more goals, in member order",
    });
  const { mood, panic }: IAutoMovieMotionHumanGroup.ICrowd = props;
  if (mood === "panic" && panic === undefined)
    report({
      kind: "parameter",
      axis: "mood",
      value: mood,
      feasible: { kind: "alternatives", values: ["calm"] },
      reason: "panic needs an authored shoulder-disc response",
      fix: "give the pressure law in panic or use calm steering",
    });
  if (panic !== undefined && mood !== "panic")
    report({
      kind: "parameter",
      axis: "mood",
      value: mood,
      feasible: { kind: "alternatives", values: ["panic"] },
      reason: "a pressure law needs panic steering",
      fix: "set mood to panic or omit the pressure law",
    });
  if (panic !== undefined && (props.groups?.length ?? 0) > 0)
    report({
      kind: "parameter",
      axis: "groups",
      value: props.groups,
      feasible: null,
      reason: "a pressure law needs one steering disc per member",
      fix: "omit groups when steering with a pressure law",
    });
  if (panic !== undefined)
    for (const [parameter, minimumOpen, unit] of [
      ["body", false, "s^-2"],
      ["friction", false, "(m s)^-1"],
      ["speed", true, "m/s"],
    ] as const) {
      const value: number = panic[parameter];
      if (minimumOpen ? value <= 0 : value < 0)
        report({
          kind: "parameter",
          axis: `panic.${parameter}`,
          value,
          feasible: {
            kind: "range", minimum: 0, maximum: null, unit,
            ...(minimumOpen ? { open: "minimum" } : {}),
          },
          reason: minimumOpen ? "the panic speed must be positive" : "the panic coefficient cannot be negative",
          fix: minimumOpen ? "give a positive speed" : "give a nonnegative coefficient",
        });
    }
  if (diagnostics.length !== 0) return { success: false, value: null, errors: diagnostics };
  const request: IAutoMovieMotionHumanCrowd.IRequest = {
    goals: (member: IAutoMovieMotionHumanEnsemble.IMember): readonly IAutoMovieVector3[] =>
      props.goals[member.index]!,
    gait: props.gait,
    start: props.start,
    end: props.end,
    ...(props.latency === undefined ? {} : { latency: props.latency }),
    ...(props.obstacles === undefined ? {} : { obstacles: props.obstacles }),
    ...(props.groups === undefined ? {} : { groups: props.groups }),
    ...(panic === undefined ? {} : { panic }),
  };
  const result = readHumanValidation({ subject: "", offset: props.start }, () =>
    humanCrowdSteer(props.ensemble, request),
  );
  return result.success ? result.value : result;
}
