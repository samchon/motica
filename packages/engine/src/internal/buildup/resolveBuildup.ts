import type {
  IAutoMovieBuildup,
  IAutoMovieBuildupState,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

interface IPreparedBuildup {
  /** Completion indices of the admitted stages. */
  readonly positions: ReadonlyMap<string, number>;
  /** Resolve one stage using the prepared part intervals. */
  at(stage: string): IAutoMovieResult<IAutoMovieBuildupState, IAutoMovieConstraintError, null>;
}

/** Admit stage ids and part intervals once before reading any stage. */
export function prepareBuildup(
  buildup: IAutoMovieBuildup,
): IAutoMovieResult<IPreparedBuildup, IAutoMovieConstraintError, null> {
  const stages: IAutoMovieBuildup.IStage[] = [...buildup.stages];
  const parts: IAutoMovieBuildup.IPart[] = [...buildup.parts];
  const positions: Map<string, number> = new Map();
  for (const [index, entry] of stages.entries()) {
    if (positions.has(entry.id))
      return refuse(
        "type", `buildup.stages[${index}].id`, entry.id,
        "A unique stage id.",
        `Build-up stage "${entry.id}" is declared twice`,
        "Give each stage a distinct id.",
      );
    positions.set(entry.id, index);
  }

  const spans: [number, number][] = [];
  for (const [index, part] of parts.entries()) {
    const enters: number | undefined =
      part.enters === null ? -1 : positions.get(part.enters);
    const leaves: number | undefined =
      part.leaves === null ? stages.length : positions.get(part.leaves);
    if (enters === undefined || leaves === undefined) {
      const field: "enters" | "leaves" = enters === undefined ? "enters" : "leaves";
      return refuse(
        "type", `buildup.parts[${index}].${field}`, part[field],
        "A declared stage id or null.",
        `Build-up part "${part.pattern}" names undeclared stage "${part[field]}"`,
        "Choose a stage declared by this build-up.",
      );
    }
    if (leaves <= enters)
      return refuse(
        "temporal", `buildup.parts[${index}].leaves`, part.leaves,
        "A stage that follows the part's entry.",
        `Build-up part "${part.pattern}" leaves at "${part.leaves}", which does not come after it enters at "${part.enters}"`,
        "Choose a later stage or keep the part through the last stage.",
      );
    spans.push([enters, leaves]);
  }

  return {
    success: true,
    value: {
      positions,
      at(stage: string): IAutoMovieResult<IAutoMovieBuildupState, IAutoMovieConstraintError, null> {
        const index: number | undefined = positions.get(stage);
        if (index === undefined)
          return refuse(
            "type", "stage", stage, "A declared stage id.",
            `Build-up has no stage "${stage}"`,
            "Select a stage named by the build-up.",
          );
        const present: IAutoMovieBuildup.IPart[] = [];
        const absent: IAutoMovieBuildup.IPart[] = [];
        for (const [partIndex, part] of parts.entries()) {
          const [enters, leaves]: [number, number] = spans[partIndex]!;
          (enters <= index && index < leaves ? present : absent).push(part);
        }
        return {
          success: true,
          value: { stage: stages[index]!, index, present, absent },
        };
      },
    },
  };
}

/** Resolve one stage of an authored build-up. */
export function resolveBuildup(
  buildup: IAutoMovieBuildup,
  stage: string,
): IAutoMovieResult<IAutoMovieBuildupState, IAutoMovieConstraintError, null> {
  const prepared: ReturnType<typeof prepareBuildup> = prepareBuildup(buildup);
  return prepared.success ? prepared.value.at(stage) : prepared;
}

function refuse(
  kind: IAutoMovieConstraintError["kind"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  return {
    success: false,
    value: null,
    errors: [{ domain: "constraint", severity: "error", kind, path, value, expected, reason, fix }],
  };
}
