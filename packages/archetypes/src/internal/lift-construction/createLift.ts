import { AutoMovieEngineBuiltEnvironmentWorkflow } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { createElevatorArchetype } from "../passenger-conveyance/createElevatorArchetype";
import type { IBuildLiftEnvironmentResult } from "./IBuildLiftEnvironmentResult";
import type { ILiftInterval } from "./ILiftInterval";
import type { ILiftStopHeightsStop } from "./ILiftStopHeightsStop";
import { buildLiftEnvironment } from "./buildLiftEnvironment";
import { liftObjectMotion } from "./liftObjectMotion";
import { liftStopHeights } from "./liftStopHeights";
import { prepareLiftSchedule } from "./prepareLiftSchedule";

/**
 * Define a lift whose cab, door panels and stopped landings can be staged
 * together by `createEnvironment`. Local +Y is up and +Z points out of the cab.
 * The module exports `<stop>` at the sill, `<stop>/approach` at the landing's
 * outer edge and `<stop>/call` on the fixed button. The cab and landing are
 * ordinary props with `floor` and aperture-width `sill` affordances. Their
 * existing motion-transfer inputs come from `transfer` for a checked open
 * interval.
 *
 * @param input Lift geometry, named stops and timeline in shot-local seconds.
 * @returns The definition and crossing query, or input findings.
 */
export function createLift(
  input: AutoMovieArchetypeEnvironment.ILiftProps,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEnvironment.ILiftDefinition> {
  const props: AutoMovieArchetypeEnvironment.ILiftProps =
    structuredClone(input);
  const dimensions: IAutoMovieArchetypeError[] = [];
  if (props.gap <= 0)
    dimensions.push(...refuseArchetypeOperation({
      archetype: "lift", kind: "parameter", axis: "gap", value: props.gap,
      reason: "Lift gap must be a positive number of metres.",
      fix: "Provide a positive gap in metres.",
    }).errors);
  if (props.landingDepth <= 0)
    dimensions.push(...refuseArchetypeOperation({
      archetype: "lift", kind: "parameter", axis: "landingDepth", value: props.landingDepth,
      reason: "Lift landing depth must be a positive number of metres.",
      fix: "Provide a positive landing depth in metres.",
    }).errors);
  const schedule: ReturnType<typeof prepareLiftSchedule> = prepareLiftSchedule(props);
  if (!schedule.success)
    return { ...schedule, errors: [...dimensions, ...schedule.errors] };
  if (dimensions.length !== 0)
    return { success: false, value: null, errors: dimensions, warnings: schedule.warnings };
  const windows: Map<string, ILiftInterval[]> = schedule.value;
  function use(
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult {
    const admitted: ReturnType<typeof createElevatorArchetype> = createElevatorArchetype(props.car, context.seed);
    if (!admitted.success) return admitted;
    const car: typeof admitted.value = admitted.value;
    const placed: ReturnType<typeof liftStopHeights> = liftStopHeights(
      context,
      props.stops,
      car.affordance("entrance").height!,
    );
    if (!placed.success) return { ...placed, warnings: [...(admitted.warnings ?? []), ...(placed.warnings ?? [])] };
    const stops: ILiftStopHeightsStop[] = placed.value;
    const built: ReturnType<typeof buildLiftEnvironment> = buildLiftEnvironment({
      context,
      car,
      stops,
      gap: props.gap,
      landingDepth: props.landingDepth,
      first: props.schedule[0]!,
    });
    const warnings: IAutoMovieError[] = [...(admitted.warnings ?? []), ...(placed.warnings ?? []), ...(built.warnings ?? [])];
    if (!built.success) return { ...built, warnings };
    const assembly: IBuildLiftEnvironmentResult = built.value;
    const lowered: ReturnType<typeof AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment> =
      AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(
        assembly.environment,
      );
    const findings: IAutoMovieError[] = [...warnings, ...(lowered.warnings ?? [])];
    if (!lowered.success) return { ...lowered, warnings: findings };
    const value: IAutoMovieEnvironmentContribution = {
      ...lowered.value,
      anchors: assembly.anchors,
      props: assembly.props,
      objectMotions: [
        liftObjectMotion(
          assembly.environment,
          car,
          stops,
          props.schedule,
          props.gap,
        ),
      ],
    };
    return { success: true, value, warnings: findings };
  }
  function transfer(
    crossing: AutoMovieArchetypeEnvironment.ILiftCrossing,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEnvironment.ILiftTransfer> {
    const { id, stop, direction, start, duration: seconds, lead, landing } = crossing;
    const crossingErrors: IAutoMovieArchetypeError[] = [];
    const known: boolean = Object.hasOwn(props.stops, stop);
    if (!known)
      crossingErrors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "site", axis: "stop", value: stop,
        reason: `Lift ${id} has no stop named ${stop}.`,
        fix: "Choose a named stop on this lift.",
      }).errors);
    if (id.trim() !== id || id.length === 0)
      crossingErrors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "site", axis: "id", value: id,
        reason: "A transfer must name the lift's scoped instance id.",
        fix: "Supply the placed instance id without surrounding whitespace.",
      }).errors);
    if (
      seconds <= 0 ||
      (known && !windows
        .get(stop)
        ?.some(
          (interval: ILiftInterval): boolean =>
            interval.from <= start && start + seconds <= interval.to,
        ))
    )
      crossingErrors.push(...refuseArchetypeOperation({
        archetype: "lift", kind: "parameter", axis: seconds <= 0 ? "duration" : "start",
        value: seconds <= 0 ? seconds : start,
        reason: `Lift ${id} stop ${stop} is not fully open and docked throughout the transfer.`,
        fix: "Fit a positive duration entirely inside a docked, open interval.",
      }).errors);
    if (crossingErrors.length !== 0)
      return { success: false, value: null, errors: crossingErrors };
    const cab: AutoMovieArchetypeEnvironment.ILiftSurface = {
      prop: `${id}/cab`,
      surface: "sill",
    };
    const pad: AutoMovieArchetypeEnvironment.ILiftSurface = {
      prop: `${id}/stops/${stop}/landing`,
      surface: "sill",
    };
    const value: AutoMovieArchetypeEnvironment.ILiftTransfer = {
      from: direction === "board" ? pad : cab,
      to: direction === "board" ? cab : pad,
      lead,
      duration: seconds,
      ...(landing === undefined ? {} : { landing }),
    };
    return { success: true, value };
  }
  return { ...schedule, value: Object.assign(use, { transfer }) };
}
