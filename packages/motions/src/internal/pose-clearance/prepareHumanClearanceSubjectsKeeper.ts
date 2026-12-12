import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import type { IHumanClearanceSubjectReader } from "./IHumanClearanceSubjectReader";
import type { IHumanClearanceSubjectsLaid } from "./IHumanClearanceSubjectsLaid";
import { prepareHumanClearanceSubjectsLay } from "./prepareHumanClearanceSubjectsLay";

/**
 * An arm's kept subjects laid on its goals (`IAutoMovieMotionHumanReach.IArm`'s
 * `keep`): the goal read at a second gains the subjects' performer segments
 * in its `clear`, their other shapes in its `clearExternal` and the kept
 * clearance, so the planner holds the arm that far out of them. The fixed
 * profiles are bound on first demand and the transforms follow the goal's second.
 * Parameter context: The occurrence's context.
 * Parameter keep: The kept subjects and clearance.
 * Returns: The goal at a second with the subjects laid on it.
 * Refuses as `framed`, when a goal is first read at a second.
 */
export function prepareHumanClearanceSubjectsKeeper(
  context: IAutoMovieMotionHumanActionContext,
  keep: IAutoMovieMotionHumanReach.IKeep,
): (goal: IAutoMovieHumanLimbGoal, t: number) => IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  const lays: readonly IHumanClearanceSubjectReader[] =
    keep.subjects.map(
      (subject: IAutoMovieMotionHumanReach.IKeep["subjects"][number]): IHumanClearanceSubjectReader =>
        prepareHumanClearanceSubjectsLay(context, subject),
    );
  return (
    goal: IAutoMovieHumanLimbGoal,
    t: number,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
    const each: IHumanClearanceSubjectsLaid[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const film: number = context.offset + t;
    for (const lay of lays) {
      const read: ReturnType<typeof lay.read> = lay.read(film);
      warnings.push(...(read.warnings ?? []));
      if (!read.success) return { ...read, ...(warnings.length === 0 ? {} : { warnings }) };
      each.push(read.value);
    }
    const laid: IHumanClearanceSubjectsLaid = {
      clear: each.flatMap(
        (
          one: IHumanClearanceSubjectsLaid,
        ): readonly IAutoMovieMotionHumanColliders.IPlaced[] => one.clear,
      ),
      external: each.flatMap(
        (
          one: IHumanClearanceSubjectsLaid,
        ): readonly IAutoMovieMotionHumanColliders.IExternal[] => one.external,
      ),
    };
    const value: IAutoMovieHumanLimbGoal = {
      ...goal,
      ...(laid.clear.length === 0
        ? {}
        : {
            clear:
              goal.clear === undefined
                ? laid.clear
                : [...goal.clear, ...laid.clear],
          }),
      ...(laid.external.length === 0
        ? {}
        : {
            clearExternal:
              goal.clearExternal === undefined
                ? laid.external
                : [...goal.clearExternal, ...laid.external],
          }),
      ...(keep.clearance === undefined
        ? {}
        : { clearance: Math.max(goal.clearance ?? 0, keep.clearance) }),
    };
    return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
