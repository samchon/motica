import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { validateInitialPropMounts } from "../rider-placement/validateInitialPropMounts";
import type { IInitialHumanPropCustody } from "./IInitialHumanPropCustody";
import type { IHeld } from "./prepare-initial-prop-holds/IHeld";
import { prepareInitialPropHolds } from "./prepareInitialPropHolds";

/** Admit initial hand authority before any prop reader binds its declaration. */
export function prepareInitialHumanPropCustody(
  input: Pick<IAutoMovieMotionHumanPerformance.IInput, "props" | "performers">,
): IInitialHumanPropCustody {
  const diagnostics: IAutoMovieMotionError[] = [];
  const declared: Map<string, IAutoMovieMotionHumanProp> = new Map();
  // The last declaration of a prop owns its first declaration's position.
  for (const prop of input.props ?? []) declared.set(prop.subject, prop);
  const mounts = validateInitialPropMounts([...declared.values()]);
  if (!mounts.success) diagnostics.push(...mounts.errors);
  const props: readonly IAutoMovieMotionHumanProp[] = mounts.value;
  const holds: Map<string, readonly IHeld[]> = new Map();
  if (!props.some(({ held }: IAutoMovieMotionHumanProp): boolean => held !== undefined))
    return { props, holds, diagnostics };
  const people: ReadonlyMap<string, IAutoMovieMotionHumanPerformer> = new Map(
    input.performers.map(
      (performer: IAutoMovieMotionHumanPerformer): [string, IAutoMovieMotionHumanPerformer] =>
        [performer.subject, performer],
    ),
  );
  const byHolder: Map<string, IAutoMovieMotionHumanProp[]> = new Map();
  for (const prop of props) {
    if (prop.held === undefined) continue;
    const subject: string = prop.held.subject;
    if (!people.has(subject)) {
      diagnostics.push(toHumanMotionError({
        kind: "participant",
        axis: `props.${prop.subject}.held.subject`,
        value: subject,
        feasible: { kind: "alternatives", values: [...people.keys()] },
        reason: `no performer named ${subject} holds ${prop.subject}`,
        fix: "name a performer of this performance as the prop's holder",
      }, 0, prop.frame.position));
      continue;
    }
    const own: IAutoMovieMotionHumanProp[] | undefined = byHolder.get(subject);
    if (own === undefined) byHolder.set(subject, [prop]);
    else own.push(prop);
  }
  const admitted: Set<string> = new Set();
  for (const [subject, own] of byHolder) {
    const performer: IAutoMovieMotionHumanPerformer = people.get(subject)!;
    const fitted: ReturnType<typeof prepareInitialPropHolds> = prepareInitialPropHolds(
      performer.body,
      subject,
      own,
    );
    for (const warning of fitted.warnings ?? []) record(warning);
    if (!fitted.success) for (const error of fitted.errors) record(error);
    holds.set(subject, fitted.value);
    for (const { prop } of fitted.value) admitted.add(prop);

    function record(finding: IAutoMovieMotionError): void {
      diagnostics.push({
        ...finding,
        performer: subject,
        act: "initial",
        location: {
          subject,
          act: "initial",
          filmTime: finding.location?.filmTime ?? 0,
          point: finding.location?.point ?? performer.at,
        },
      });
    }
  }
  return {
    props: props.map((prop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanProp => {
      const { held, ...placed } = prop;
      return held === undefined || admitted.has(prop.subject) ? prop : placed;
    }),
    holds,
    diagnostics,
  };
}
