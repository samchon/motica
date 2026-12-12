import { AutoMovieEngineAffordanceArticulation } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceArticulation,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanObjectSettlement } from "./prepare-human-object-settlement/IHumanObjectSettlement";
import type { IHumanObjectWriter } from "./prepare-human-object-settlement/IHumanObjectWriter";
import { prepareSettledHumanObjectTravel } from "./prepare-human-object-settlement/prepareSettledHumanObjectTravel";
import { readHumanObjectArticulation } from "./readHumanObjectArticulation";
import { locateHumanObjectFinding } from "./locateHumanObjectFinding";

/** Admit each prop's writers, then publish their settled readers together. */
export function prepareHumanObjectSettlement(
  self: IHumanPerformanceState,
): IAutoMovieResult<() => void, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const settled: IHumanObjectSettlement[] = self.props.map((state): IHumanObjectSettlement => {
    const { prop }: IAutoMovieMotionHumanPerformanceState.IPropState = state;
    const all: readonly IHumanObjectWriter[] = state.writers(
      (error): void => {
        (error.severity === "warning" ? warnings : errors).push({
          ...error,
          location: { ...error.location, point: error.location?.point ?? prop.frame.position },
        });
      },
    );
    if (!all.some((writer): boolean => writer.source !== undefined))
      return { state, all, travel: prepareSettledHumanObjectTravel(all) };

    const candidates: IHumanObjectWriter[] = [];
    const conflicts: IAutoMovieMotionError[] = [];
    const accepted: IHumanObjectWriter[] = [];
    const latest: Map<string, IHumanObjectWriter> = new Map();
    const affordances: Map<string, IAutoMovieAffordance> = new Map();
    for (const site of prop.affordances ?? []) affordances.set(site.id, site);
    const check: ReturnType<typeof AutoMovieEngineAffordanceArticulation.prepareInputs> | undefined =
      prop.articulate === undefined ? undefined : AutoMovieEngineAffordanceArticulation.prepareInputs(affordances);
    for (const writer of all) {
      if (writer.source === undefined) {
        candidates.push(writer);
        accepted.push(writer);
        continue;
      }
      if (check !== undefined && affordances.has(writer.articulation)) {
        let valid: boolean = true;
        for (const time of [writer.start, writer.end]) {
          const value: number = writer.travel(time);
          const admitted: IAutoMovieAffordanceArticulation.IInput = check(writer.articulation, value);
          if (!admitted.success) {
            for (const error of admitted.errors)
              errors.push(toHumanMotionError(range(prop, writer, time, value, error.reason, error),
                time, prop.frame.position));
            valid = false;
            break;
          }
        }
        if (!valid) continue;
      }
      candidates.push(writer);
      const previous: IHumanObjectWriter | undefined = latest.get(writer.leader);
      if (previous !== undefined && writer.start < previous.end) {
        conflicts.push(toHumanMotionError(conflict(prop, previous, writer), writer.start, prop.frame.position));
        continue;
      }
      accepted.push(writer);
      latest.set(writer.leader, writer);
    }
    let writes: readonly IHumanObjectWriter[] = accepted.length === all.length ? all : accepted;
    let travel: IAutoMovieMotionHumanPerformanceState.IPropState["travel"] =
      prepareSettledHumanObjectTravel(writes);
    const modelWarnings: IAutoMovieMotionError[] = [];
    const blocked: IHumanObjectModelFinding | undefined = prop.articulate === undefined || latest.size === 0
      ? undefined
      : rejectModel(prop, writes, travel, modelWarnings);
    if (blocked !== undefined) {
      // A rejected writer frees its interval. Reconsider all independently
      // valid writers on this prop in authored order, including overlaps.
      latest.clear();
      conflicts.length = 0;
      modelWarnings.length = 0;
      let recovered: readonly IHumanObjectWriter[] = candidates.filter(
        (writer: IHumanObjectWriter): boolean => writer.source === undefined,
      );
      travel = prepareSettledHumanObjectTravel(recovered);
      for (const writer of candidates) {
        if (writer.source === undefined) continue;
        const previous: IHumanObjectWriter | undefined = latest.get(writer.leader);
        if (previous !== undefined && writer.start < previous.end) {
          conflicts.push(toHumanMotionError(conflict(prop, previous, writer), writer.start, prop.frame.position));
          continue;
        }
        const candidate: readonly IHumanObjectWriter[] = [...recovered, writer]
          .sort((a: IHumanObjectWriter, b: IHumanObjectWriter): number => a.start - b.start);
        const same: boolean = candidate.length === writes.length &&
          candidate.every((item: IHumanObjectWriter, index: number): boolean => item === writes[index]);
        const trial: IAutoMovieMotionHumanPerformanceState.IPropState["travel"] =
          same ? travel : prepareSettledHumanObjectTravel(candidate);
        const trialWarnings: IAutoMovieMotionError[] = [];
        const rejected: IHumanObjectModelFinding | undefined = same
          ? blocked
          : rejectModel(prop, candidate, trial, trialWarnings);
        if (rejected !== undefined) {
          warnings.push(...rejected.warnings);
          const { time }: IHumanObjectModelFinding = rejected;
          const value: number = writer.travel(Math.min(writer.end, Math.max(writer.start, time)));
          for (const error of rejected.errors)
            errors.push(toHumanMotionError(range(prop, writer, time, value, error.reason, error),
              error.location?.filmTime ?? time, error.location?.point ?? prop.frame.position, error.severity));
        } else {
          modelWarnings.length = 0;
          modelWarnings.push(...trialWarnings);
          latest.set(writer.leader, writer);
          recovered = candidate;
          travel = trial;
        }
      }
      writes = recovered;
    }
    errors.push(...conflicts);
    warnings.push(...modelWarnings);
    return { state, all: writes, travel };
  });
  function apply(): void {
    for (const { state, all, travel } of settled) {
      state.writers = (): readonly IHumanObjectWriter[] => all;
      state.travel = travel;
    }
  }
  return errors.length === 0
    ? { success: true, value: apply, warnings }
    : { success: false, value: apply, errors, warnings };

  function rejectModel(
    prop: IAutoMovieMotionHumanProp,
    writers: readonly IHumanObjectWriter[],
    travel: IAutoMovieMotionHumanPerformanceState.IPropState["travel"],
    notices: IAutoMovieMotionError[],
  ): IHumanObjectModelFinding | undefined {
    const tested: Set<number> = new Set();
    for (const writer of writers) {
      if (writer.source === undefined) continue;
      for (const time of [writer.start, writer.end]) {
        if (tested.has(time)) continue;
        tested.add(time);
        const result: IAutoMovieMotionHumanProp.ArticulationResult =
          readHumanObjectArticulation(prop, travel(time)!);
        const located: IAutoMovieMotionError[] = (result.warnings ?? []).map(
          (warning: IAutoMovieArchetypeError): IAutoMovieMotionError =>
            locateHumanObjectFinding(warning, time, prop.frame.position),
        );
        if (!result.success) return { time, errors: result.errors, warnings: located };
        notices.push(...located);
      }
    }
    return undefined;
  }

  function conflict(
    prop: IAutoMovieMotionHumanProp,
    previous: IHumanObjectWriter,
    writer: IHumanObjectWriter,
  ): IHumanMotionFinding {
    return {
      kind: "cut",
      performer: writer.source!.subject,
      act: writer.source!.name,
      axis: "drives",
      value: `${prop.subject}.${writer.leader}`,
      feasible: {
        kind: "range",
        minimum: Math.ceil(previous.end * 1000) / 1000,
        maximum: null,
        unit: "s",
      },
      reason: `${previous.source!.subject}'s ${previous.source!.name} drives ${prop.subject}'s ${previous.articulation} from ${previous.start.toFixed(2)} s to ${previous.end.toFixed(2)} s, and ${writer.source!.subject}'s ${writer.source!.name} drives it from ${writer.start.toFixed(2)} s, while the first still does`,
      fix: `start ${writer.source!.name} after ${previous.source!.name} lets go of ${previous.articulation}`,
    };
  }

  function range(
    prop: IAutoMovieMotionHumanProp,
    writer: IHumanObjectWriter,
    time: number,
    value: number,
    reason: string,
    source?: IAutoMovieArchetypeError | IAutoMovieAffordanceArticulation.IError,
  ): IHumanMotionFinding {
    return {
      kind: "parameter",
      performer: writer.source!.subject,
      act: writer.source!.name,
      axis: "drives",
      value,
      reason: `${writer.source!.name} drives ${prop.subject}'s ${writer.articulation} to ${value.toFixed(3)} at ${time.toFixed(2)} s, which the prop refuses: ${reason}`,
      fix: source?.fix ?? `drive ${writer.articulation} within its range`,
      ...(source === undefined ? {} : { source }),
    };
  }
}

/** The time and reason of a combined articulation rejection. */
interface IHumanObjectModelFinding {
  time: number;
  errors: readonly IAutoMovieArchetypeError[];
  warnings: readonly IAutoMovieMotionError[];
}
