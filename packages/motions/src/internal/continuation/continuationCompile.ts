import type {
  IAutoMovieComposition,
  IAutoMovieInteractionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanContinuation,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { checkFlights } from "./checkFlights";
import { checkTail } from "./checkTail";
import { count } from "./count";
import { entryState } from "./entryState";
import { joinEntry } from "./joinEntry";
import { refuse } from "./refuse";
import { same } from "./same";
import { timing } from "./timing";

/**
 * Rebuild an authored take with a replacement after complete action groups.
 * The provider supplies the same immutable input and deterministic registered
 * bindings as the saved take. The source reader owns seconds before the join.
 * The branch reader owns the join and later seconds on the same clock. Soft
 * props and physical airborne rotation require another route. Take-wide and
 * retained-action events keep their exact join time in the branch reader.
 */
export function continuationCompile(
  input: IAutoMovieMotionHumanPerformance.IInput,
  sourceTime: number,
  retainedParts: number,
  suffix: IAutoMovieComposition,
): IAutoMovieMotionHumanContinuation.Outcome {
  if (
    input.composition.type !== "sequence" ||
    !Number.isInteger(retainedParts) ||
    retainedParts < 1 ||
    retainedParts >= input.composition.parts.length
  )
    return failure(refuse("retainedParts", retainedParts,
      "choose complete leading groups of a source sequence with an existing tail",
      "give a count that keeps at least one group and leaves at least one in the original tail"));
  if (sourceTime < 0)
    return failure(refuse("sourceTime", sourceTime, "the source second must be nonnegative", "give a film second at or after zero"));
  const soft = input.props?.find((prop) => prop.soft !== undefined);
  if (soft !== undefined)
    return failure(refuse("props", soft.subject,
      "soft props require a different continuation route",
      "use the continuation route that supports deforming props"));

  const parts: readonly IAutoMovieComposition[] =
    input.composition.parts.slice(0, retainedParts);
  let retained: number = 0;
  for (const part of parts) {
    const found = count(part, false);
    if (!found.success) return found;
    retained += found.value;
  }
  const replacing = count(suffix, true);
  if (!replacing.success) return replacing;
  if (retained === 0 || replacing.value === 0)
    return failure(refuse("suffix", { retained, replacing: replacing.value },
      "the retained groups and replacement must both place actions", "retain one source action and supply one replacement action"));

  const source: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance(input);
  if (source.errors.length > 0) return { success: false, value: { source, branch: null }, errors: source.errors, warnings: source.warnings };
  const prefix: readonly IAutoMovieScheduleEntry[] =
    source.schedule.entries.filter(
      (entry: IAutoMovieScheduleEntry): boolean => entry.index < retained,
    );
  const branchStart: number = prefix.reduce(
    (end: number, entry: IAutoMovieScheduleEntry): number =>
      Math.max(end, entry.end),
    0,
  );
  const fallback: IAutoMovieMotionHumanContinuation.IFallback = { source, branch: null, branchStart };
  if (sourceTime >= branchStart || branchStart >= source.end)
    return failure(refuse("sourceTime", { sourceTime, branchStart, end: source.end },
      "the replacement must start after the saved second and before the original take ends",
      "choose a saved second before a group boundary with an original tail", branchStart), fallback, source.warnings);
  const originalTail = checkTail(source, retained, branchStart);
  if (originalTail !== undefined) return failure(originalTail, fallback, source.warnings);

  const branch: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      ...input,
      composition: { type: "sequence", parts: [...parts, suffix] },
    });
  const warnings = [...source.warnings, ...branch.warnings];
  if (branch.errors.length > 0) return { success: false, value: fallback, errors: branch.errors, warnings };
  const replacementTail = checkTail(branch, retained, branchStart);
  if (replacementTail !== undefined) return failure(replacementTail, fallback, warnings);
  const kept: readonly IAutoMovieScheduleEntry[] =
    branch.schedule.entries.filter(
      (entry: IAutoMovieScheduleEntry): boolean => entry.index < retained,
    );
  if (!same(prefix.map(timing), kept.map(timing)))
    return failure(refuse("suffix", suffix,
      "the replacement changed a retained action's placement, cut or cues",
      "preserve the original times, cuts and cues of the retained actions", branchStart), fallback, warnings);

  // Read the outgoing law outside the existing action entry allowance.
  const closing: number =
    branchStart - Math.max(2e-12, 2 * Number.EPSILON * branchStart);
  if (closing <= sourceTime)
    return failure(refuse("sourceTime", sourceTime, "the saved second is inside the motion solver's join allowance",
      "choose an earlier saved second", branchStart), fallback, warnings);
  const times: readonly number[] = [sourceTime, closing];
  for (const person of input.performers) {
    const id: IAutoMovieMotionHumanPerformer["subject"] = person.subject;
    const originalEntry: IAutoMovieMotionHumanEntryState | undefined =
      joinEntry(source, id, retained, branchStart);
    const branchEntry: IAutoMovieMotionHumanEntryState | undefined =
      joinEntry(branch, id, retained, branchStart);
    if (!same(entryState(originalEntry), entryState(branchEntry)))
      return failure(refuse("suffix.entry", id,
        `the replacement changed the join entry, supports or held state of ${id}`,
        "start the replacement from the original entry pose, supports and custody", branchStart), fallback, warnings);
    if (branch.overlays(id).some((overlay) => overlay.entry >= retained))
      return failure(refuse("suffix.overlay", id, "the replacement cannot add an overlay",
        "remove the overlay from the new actions", branchStart), fallback, warnings);
    const sourcePose: (t: number) => IAutoMoviePose = source.pose(id);
    const branchPose: (t: number) => IAutoMoviePose = branch.pose(id);
    for (const t of times)
      if (!same(sourcePose(t), branchPose(t)))
        return failure(refuse("suffix.pose", id,
          `the replacement changed the preserved pose of ${id} at ${t} s`,
          "keep the original displayed pose until the join", t), fallback, warnings);
  }
  for (const prop of input.props ?? []) {
    const flight = checkFlights(source, branch, prop, branchStart);
    if (flight !== undefined) return failure(flight, fallback, warnings);
    const sourceProp: (t: number) => IAutoMovieRigidTransform = source.prop(
      prop.subject,
    );
    const branchProp: (t: number) => IAutoMovieRigidTransform = branch.prop(
      prop.subject,
    );
    const sourceState: (t: number) => Record<string, number> = source.state(
      prop.subject,
    );
    const branchState: (t: number) => Record<string, number> = branch.state(
      prop.subject,
    );
    for (const t of [...times, branchStart])
      if (
        !same(sourceProp(t), branchProp(t)) ||
        !same(sourceState(t), branchState(t))
      )
        return failure(refuse("suffix.prop", prop.subject,
          `the replacement changed the preserved frame or articulation of ${prop.subject} at ${t} s`,
          "keep the original prop frame and articulation through the join", t), fallback, warnings);
  }
  function retainedEvent(event: IAutoMovieInteractionEvent): boolean {
    return (
      event.time < branchStart ||
      (event.time === branchStart &&
        (event.actionIndex === null || event.actionIndex < retained))
    );
  }
  if (
    !same(
      source.hits().filter(retainedEvent),
      branch.hits().filter(retainedEvent),
    )
  )
    return failure(refuse("suffix.interactions", suffix, "the replacement changed the retained interaction record",
      "preserve the original retained interactions and their seconds", branchStart), fallback, warnings);
  return { success: true, value: { source, branch, branchStart }, ...(warnings.length === 0 ? {} : { warnings }) };
}

function failure(
  error: IAutoMovieMotionError,
  value: IAutoMovieMotionHumanContinuation.IFallback | null = null,
  warnings: readonly IAutoMovieMotionError[] = [],
): IAutoMovieMotionHumanContinuation.Outcome {
  return { success: false, value, errors: [error], ...(warnings.length === 0 ? {} : { warnings }) };
}
