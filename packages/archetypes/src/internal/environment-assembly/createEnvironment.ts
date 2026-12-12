import {
  AutoMovieEngineBuiltEnvironmentWorkflow,
  AutoMovieEngineProductionValidation,
  AutoMovieEngineProp,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSubjects,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieClip,
  IAutoMovieEnvironment,
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieEnvironmentRecipe,
  IAutoMovieEnvironmentSupportReport,
  IAutoMovieError,
  IAutoMovieModel,
  IAutoMoviePropSpec,
  IAutoMovieResult,
  IAutoMovieSpace,
  IAutoMovieStageSetPiece,
  IAutoMovieSubjectContribution,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWallMount,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { environmentItemPath as itemPath } from "./environmentItemPath";
import { environmentFrameError } from "./environmentFrameError";
import { environmentPathError } from "./environmentPathError";
import { invalidEnvironmentId } from "./invalidEnvironmentId";

/**
 * Place typed modules and prepare the stage and runtime pieces a shot uses.
 *
 * Item keys are stable within the recipe. References address an item's origin
 * or its named anchors. Each module is evaluated once after its inputs resolve.
 * Emitted arrays keep source item order even when a reference is forward.
 *
 * @param recipe Named items, optional seed and optional rigid world frame.
 * @returns The stage set and space, compile runtime records, architectural
 *   records, named world frames, the support of every set piece, judged
 *   against the merged space, the other pieces, the walls furnishing relations
 *   hung pieces on and each building's own sweep at its placement height, and
 *   where each building opening's moving leaf meets a staged piece.
 *   Findings identify malformed placements or identities, missing or cyclic
 *   references and invalid support or prop declarations.
 */
export function createEnvironment(
  recipe: IAutoMovieEnvironmentRecipe,
): IAutoMovieResult<IAutoMovieEnvironment, IAutoMovieError, IAutoMovieEnvironment | null> {
  type Frame = IAutoMovieResult<IAutoMovieTransform, IAutoMovieError, null>;
  const invalidId: string | undefined = environmentPathError(recipe.id, "$input.id");
  if (invalidId !== undefined) return refuse("$input.id", recipe.id, invalidId);
  const root: IAutoMovieTransform =
    recipe.frame ?? AutoMovieEngineTransform.identity();
  const invalidRoot: string | undefined = environmentFrameError(root, "$input.frame");
  if (invalidRoot !== undefined) return refuse("$input.frame", root, invalidRoot);

  const items: Map<string, IAutoMovieEnvironmentItem> = new Map(
    Object.entries(recipe.items),
  );
  const errors: Set<IAutoMovieError> = new Set();
  const warnings: Set<IAutoMovieError> = new Set();
  for (const key of items.keys()) {
    const path: string = itemPath(key);
    const invalid: string | undefined = key.includes("/")
      ? `${path}: item keys must be single path segments`
      : environmentPathError(key, path);
    if (invalid === undefined) continue;
    errors.add(refuse(path, key, invalid).errors[0]!);
    items.delete(key);
  }

  const frames: Map<string, Frame> = new Map();
  const resolved: Map<string, IAutoMovieEnvironmentModule.IResult> = new Map();
  const stack: Set<string> = new Set();

  function refuse(path: string, value: unknown, reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: recipe.id,
      axis: path,
      value,
      reason,
      fix: "Correct the environment item, anchor or frame at this path.",
    });
  }

  function refuseCombination(findings: readonly IAutoMovieError[]): IAutoMovieResult.IFailure<null, IAutoMovieError> {
    return { success: false, value: null, errors: [...new Set([...errors, ...findings])], warnings: [...warnings] };
  }

  function refuseIdentity(label: string, id: string): IAutoMovieResult.IFailure<null, IAutoMovieError> {
    const path: string = `$input.${label}`;
    return refuseCombination(refuse(path, id, `${path}: invalid or duplicate id "${id}"`).errors);
  }

  /**
   * Read a referenced item's origin or named anchor with the caller's
   * diagnostic path.
   */
  function anchor(reference: string, caller: string): Frame {
    const invalid: string | undefined = environmentPathError(reference, caller);
    if (invalid !== undefined) return refuse(caller, reference, invalid);
    const separator: number = reference.indexOf("/");
    const key: string =
      separator === -1 ? reference : reference.slice(0, separator);
    if (separator === -1) return place(key, caller);
    const name: string = reference.slice(separator + 1);
    const item = resolve(key, caller);
    const entries: IAutoMovieEnvironmentContribution["anchors"] = item.value?.anchors;
    if (entries !== undefined && Object.hasOwn(entries, name))
      return { success: true, value: entries[name]!, warnings: item.warnings };
    if (!item.success) return { ...item, value: null };
    return refuse(caller, reference, `${caller}: unknown environment anchor "${reference}"`);
  }

  /**
   * Track one active dependency and release it even when a producer refuses.
   */
  function withTask<Value, Fallback>(
    task: string,
    caller: string,
    run: () => IAutoMovieResult<Value, IAutoMovieError, Fallback>,
  ): IAutoMovieResult<Value, IAutoMovieError, Fallback | null> {
    if (stack.has(task))
      return refuse(caller, task,
        `${caller}: environment reference cycle ${[...stack, task].join(" -> ")}`,
      );
    stack.add(task);
    try {
      return run();
    } finally {
      stack.delete(task);
    }
  }

  /**
   * Resolve an item's world pose independently of geometry built at that pose.
   */
  function place(key: string, caller: string): Frame {
    const existing: Frame | undefined = frames.get(key);
    if (existing !== undefined) return existing;
    const task: string = `${key}/placement`;
    const item: IAutoMovieEnvironmentItem | undefined = items.get(key);
    if (item === undefined)
      return refuse(caller, key, `${caller}: unknown environment item "${key}"`);
    const located = withTask(task, caller, (): Frame => {
      const path: string = itemPath(key);
      const at: IAutoMovieEnvironmentItem["at"] = item.at;
      const localOrigin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      let offset: IAutoMovieVector3 = localOrigin;
      let parent: IAutoMovieTransform = root;
      let warnings: readonly IAutoMovieError[] | undefined;
      if (at !== undefined) {
        // Tagged and saved untagged anchor placements both name an anchor, which an absolute point never has.
        if (at.anchor !== undefined) {
          offset = at.offset ?? localOrigin;
          const reference = anchor(at.anchor, `${path}.at`);
          if (!reference.success) return reference;
          parent = reference.value;
          warnings = reference.warnings;
        } else offset = { x: at.x, y: at.y, z: at.z };
      }
      const local: IAutoMovieTransform = AutoMovieEngineTransform.of(
        offset,
        item.rotation ?? AutoMovieEngineQuaternion.identity(),
      );
      const invalidLocal: string | undefined = environmentFrameError(local, `${path}.placement`);
      if (invalidLocal !== undefined) return refuse(`${path}.placement`, local, invalidLocal);
      const frame: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
        parent,
        local,
      );
      const invalidFrame: string | undefined = environmentFrameError(frame, `${path}.frame`);
      if (invalidFrame !== undefined) return refuse(`${path}.frame`, frame, invalidFrame);
      return { success: true, value: frame, warnings };
    });
    frames.set(key, located);
    return located;
  }

  /**
   * Resolve one contribution, evaluating its definition at most once.
   */
  function resolve(
    key: string,
    caller: string,
  ): IAutoMovieEnvironmentModule.IResult {
    const existing: IAutoMovieEnvironmentModule.IResult | undefined =
      resolved.get(key);
    if (existing !== undefined) return existing;
    const item: IAutoMovieEnvironmentItem | undefined = items.get(key);
    if (item === undefined)
      return refuse(caller, key, `${caller}: unknown environment item "${key}"`);
    const located = place(key, caller);
    const task: string = `${key}/use`;
    const path: string = itemPath(key);
    const result = withTask(task, caller, (): IAutoMovieEnvironmentModule.IResult => {
      if (!located.success) return located;
      const id: string = `${recipe.id}/${key}`;
      const contribution = item.use({
        id,
        frame: located.value,
        seed:
          recipe.seed === undefined
            ? undefined
            : deriveArchetypeSeed(recipe.seed, id),
        anchor: (reference: string): Frame => anchor(reference, `${path}.use`),
      });
      if (contribution.value === null) return contribution;
      const anchors: Record<string, IAutoMovieTransform> = Object.create(null);
      const invalid: IAutoMovieError[] = [];
      for (const [name, value] of Object.entries(contribution.value.anchors ?? {})) {
        const anchorPath: string = `${path}.anchors[${JSON.stringify(name)}]`;
        const invalidName: string | undefined = environmentPathError(name, anchorPath);
        const error: string | undefined = invalidName ?? environmentFrameError(value, anchorPath);
        if (error === undefined) anchors[name] = value;
        else invalid.push(...refuse(anchorPath, invalidName === undefined ? value : name, error).errors);
      }
      return invalid.length === 0 ? contribution : {
        success: false,
        value: { ...contribution.value, anchors },
        errors: [...(contribution.success ? [] : contribution.errors), ...invalid],
        warnings: contribution.warnings,
      };
    });
    resolved.set(key, result);
    return result;
  }

  const anchors: Array<readonly [string, IAutoMovieTransform]> = [];
  const contributions: IAutoMovieEnvironmentContribution[] = [];
  const objectMotions: IAutoMovieClip[] = [];
  const mounts: IAutoMovieWallMount[] = [];
  const buildings: IAutoMovieEnvironmentSupportReport.IBuilding[] = [];
  for (const key of items.keys()) {
    const contribution = resolve(key, itemPath(key));
    for (const warning of contribution.warnings ?? []) warnings.add(warning);
    if (!contribution.success)
      for (const error of contribution.errors) errors.add(error);
    const item: IAutoMovieEnvironmentContribution | null = contribution.value;
    if (item === null) continue;
    const placed = frames.get(key)!;
    if (!placed.success) throw new Error(`Missing placement for ${key}`);
    const frame: IAutoMovieTransform = placed.value;
    anchors.push([key, frame]);
    for (const [name, value] of Object.entries(item.anchors ?? {}))
      anchors.push([`${key}/${name}`, value]);
    contributions.push(item);
    for (const clip of item.objectMotions ?? []) objectMotions.push(clip);
    mounts.push(...(item.mounts ?? []));

    // A building's sweep grounds its bodies at its own placement height.
    for (const environment of item.builtEnvironments ?? [])
      buildings.push({ environment, groundY: frame.translation.y });
  }
  if (errors.size !== 0 && contributions.length === 0)
    return { success: false, value: null, errors: [...errors], warnings: [...warnings] };

  const merged: IAutoMovieSubjectContribution =
    AutoMovieEngineSubjects.mergeContributions(contributions);
  const set: readonly IAutoMovieStageSetPiece[] = merged.set ?? [];
  const props: readonly IAutoMoviePropSpec[] = merged.props ?? [];
  const builtEnvironments: readonly IAutoMovieBuiltEnvironment[] =
    merged.builtEnvironments ?? [];
  const models: Map<string, IAutoMovieModel> = new Map();
  for (const model of merged.models ?? []) {
    const prior: IAutoMovieModel | undefined = models.get(model.id);
    if (prior !== undefined && prior !== model)
      return refuseCombination(refuse("$input.models", model.id, `$input.models: conflicting model "${model.id}"`).errors);
    if (model.id.trim().length === 0)
      return refuseCombination(refuse("$input.models", model.id, "$input.models: model id must be nonblank").errors);
    models.set(model.id, model);
  }
  const invalidSet: string | undefined = invalidEnvironmentId(
    set,
    (piece: IAutoMovieStageSetPiece): string => piece.node,
  );
  if (invalidSet !== undefined) return refuseIdentity("set", invalidSet);
  const invalidBuilding: string | undefined = invalidEnvironmentId(
    builtEnvironments,
    (environment: IAutoMovieBuiltEnvironment): string => environment.id,
  );
  if (invalidBuilding !== undefined) return refuseIdentity("builtEnvironments", invalidBuilding);
  const invalidMotion: string | undefined = invalidEnvironmentId(
    objectMotions,
    (clip: IAutoMovieClip): string => clip.id,
  );
  if (invalidMotion !== undefined) return refuseIdentity("objectMotions", invalidMotion);
  const piecesByModel: Map<string, number> = new Map();
  for (const piece of set)
    piecesByModel.set(piece.model, (piecesByModel.get(piece.model) ?? 0) + 1);
  for (const prop of props) {
    if (models.get(prop.node) !== prop.model)
      return refuseCombination(refuse("$input.props", prop.node,
        `$input.props: prop "${prop.node}" must publish its own model in the runtime`,
      ).errors);
    if (piecesByModel.get(prop.node) !== 1)
      return refuseCombination(refuse("$input.props", prop.node,
        `$input.props: prop "${prop.node}" must have exactly one staged model occurrence`,
      ).errors);
  }
  if (props.length !== 0) {
    const validation = AutoMovieEngineProp.validatePropPlacements({ set, props, builtEnvironments });
    for (const warning of validation.warnings ?? []) warnings.add(warning);
    if (!validation.success) return refuseCombination(validation.errors);
  }

  const spaces: readonly IAutoMovieSpace[] = merged.spaces ?? [];
  const invalidSpace: string | undefined = invalidEnvironmentId(spaces, (space: IAutoMovieSpace): string => space.id);
  if (invalidSpace !== undefined) return refuseIdentity("spaces", invalidSpace);
  const space: IAutoMovieSpace | undefined =
    spaces.length !== 0
      ? AutoMovieEngineBuiltEnvironmentWorkflow.mergeAutoMovieSpaces(
          recipe.id,
          spaces,
        )
      : undefined;
  if (space !== undefined) {
    const validation = AutoMovieEngineProductionValidation.validateSpace({ space });
    for (const warning of validation.warnings ?? []) warnings.add(warning);
    if (!validation.success) return refuseCombination(validation.errors);
  }

  const worldIds: ReadonlyArray<
    readonly [string, readonly { readonly id: string }[] | undefined]
  > = [
    ["surfaces", merged.surfaces],
    ["landmarks", merged.landmarks],
    ["routes", merged.routes],
    ["effectRecipes", merged.effectRecipes],
    ["effectZones", merged.effectZones],
    ["instanceSets", merged.instanceSets],
  ];
  for (const [label, values] of worldIds) {
    const invalid: string | undefined = invalidEnvironmentId(
      values ?? [],
      (value: { readonly id: string }): string => value.id,
    );
    if (invalid !== undefined) return refuseIdentity(`world.${label}`, invalid);
  }

  const support = AutoMovieEngineBuiltEnvironmentWorkflow.environmentSupportReport({
    set,
    models: [...models.values()],
    props,
    ...(space !== undefined ? { space } : {}),
    mounts,
    buildings,
  });
  for (const warning of support.warnings ?? []) warnings.add(warning);
  if (!support.success)
    for (const error of support.errors) errors.add(error);
  const value: IAutoMovieEnvironment = {
    stage: {
      set: [...set],
      ...(space !== undefined ? { space } : {}),
    },
    runtime: {
      models: [...models.values()],
      props,
      objectMotions,
      world: {
        id: recipe.id,
        units: "meter",
        surfaces: [...(merged.surfaces ?? [])],
        landmarks: [...(merged.landmarks ?? [])],
        routes: [...(merged.routes ?? [])],
        effectRecipes: [...(merged.effectRecipes ?? [])],
        effectZones: [...(merged.effectZones ?? [])],
        instanceSets: [...(merged.instanceSets ?? [])],
      },
    },
    anchors: Object.fromEntries(anchors),
    builtEnvironments,
    support: support.value,
    clearance:
      AutoMovieEngineBuiltEnvironmentWorkflow.environmentOpeningClearance({
        set,
        models: [...models.values()],
        buildings: builtEnvironments,
      }),
  };
  return errors.size === 0
    ? { success: true, value, warnings: [...warnings] }
    : { success: false, value, errors: [...errors], warnings: [...warnings] };
}
