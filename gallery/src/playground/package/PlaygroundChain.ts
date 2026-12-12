import { AutoMovieEngineScheduleCut } from "@automovie/engine";
import type {
  IAutoMovieChain,
  IAutoMovieComposition,
  IAutoMovieConstraintError,
  IAutoMovieError,
  IAutoMovieMotionHumanMutual,
  IAutoMovieResult,
} from "@automovie/interface";
import { AutoMovieMotionHumanChain } from "@automovie/motions";

import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import { MotionInventory } from "../../motions/package/MotionInventory";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundObjects } from "./PlaygroundObjects";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

/** Bind the playground's saved action names to the templates played by the SDK. */
export namespace PlaygroundChain {
  /** The saved action's registered binding is missing. */
  export const MISSING_ACTION_PATH = PlaygroundConstraintRefusal.MISSING_ACTION_PATH;

  export function build(
    data: IPlaygroundComposition,
    models?: ReadonlyMap<string, SceneArchetype.Model>,
    hold?: true,
  ): IAutoMovieResult<IAutoMovieComposition, IAutoMovieError> {
    const objects: readonly IPlaygroundComposition.IObject[] = data.objects ?? [];
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [];

    function prefix(
      chain: AutoMovieMotionHumanChain,
      actions: readonly IPlaygroundComposition.IAction[],
      subject: string,
    ): AutoMovieMotionHumanChain {
      let next = chain;
      for (const action of actions) {
        const binding = MotionInventory.templates.get(action.name);
        if (binding === undefined) {
          errors.push(missingAction(action.name, MotionInventory.missingAction(action.name), subject));
          break;
        }
        const params = PlaygroundObjects.resolve(action.params, objects, models);
        warnings.push(...(params.warnings ?? []));
        if (!params.success) {
          errors.push(...params.errors);
          break;
        }
        const result = PlaygroundConstraintRefusal.located(binding.bind(params.value, action.anchor), subject);
        warnings.push(...(result.warnings ?? []));
        if (!result.success) {
          errors.push(...result.errors);
          break;
        }
        const base = result.value;
        next = next.play(action.catching === undefined
          ? base
          : { ...base, catching: action.catching });
        if (action.until !== undefined)
          next = next.until(AutoMovieEngineScheduleCut.normalize(action.until));
        const over = action.over;
        if (over !== undefined && over.length !== 0)
          next = next.over((overlay) => prefix(overlay, over, subject));
        if (action.sync !== undefined) next = next.sync(action.sync);
      }
      return next;
    }

    const chains: AutoMovieMotionHumanChain[] = data.performers
      .filter((performer) => performer.actions.length !== 0)
      .map((performer) =>
        prefix(
          AutoMovieMotionHumanChain.subject(performer.subject),
          performer.actions,
          performer.subject,
        ),
      );

    const joined: IAutoMovieChain[] = [];
    for (const mutual of errors.length === 0 ? data.mutuals : []) {
      const roles = parts(mutual, objects, models);
      warnings.push(...(roles.warnings ?? []));
      if (!roles.success) {
        errors.push(...roles.errors);
        break;
      }
      const before = errors.length;
      const bound = roles.value.flatMap(({ subject, act }) => {
        const binding = MotionInventory.templates.get(act.name);
        if (binding === undefined) {
          errors.push(missingAction(act.name, MotionInventory.missingAction(act.name), subject));
          return [];
        }
        const result = PlaygroundConstraintRefusal.located(binding.bind(act.params), subject);
        warnings.push(...(result.warnings ?? []));
        if (result.success)
          return [{ chain: AutoMovieMotionHumanChain.subject(subject), playing: result.value }];
        errors.push(...result.errors);
        return [];
      });
      if (errors.length > before) break;
      joined.push(AutoMovieMotionHumanChain.together(bound));
    }
    const people: IAutoMovieChain | undefined =
      chains.length <= 1 ? chains[0] : chains[0]!.with(...chains.slice(1));
    const head: IAutoMovieChain | undefined = people ?? joined[0];
    const rest: IAutoMovieChain[] = people === undefined ? joined.slice(1) : joined;
    if (head === undefined && errors.length === 0 && hold !== true)
      errors.push(PlaygroundConstraintRefusal.finding(
        data.performers[0]?.subject ?? "composition", "performers.actions", [],
        "The composition has no action.",
        "Add an action to a performer.",
      ));
    const value: IAutoMovieComposition = head === undefined
      ? { type: "sequence", parts: [] }
      : (rest.length === 0 ? head : head.next(...rest)).node;
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  }

  export interface IPart {
    subject: string;
    act: IAutoMovieMotionHumanMutual.IAct;
  }

  /** Select each mutual role's act before handing its template to together. */
  export function parts(
    mutual: IPlaygroundComposition.IMutual,
    objects: readonly IPlaygroundComposition.IObject[],
    models?: ReadonlyMap<string, SceneArchetype.Model>,
  ): IAutoMovieResult<IPart[], IAutoMovieError, null> {
    const binding: MotionInventory.IMutualBinding | undefined =
      MotionInventory.mutual(mutual.name);
    if (binding === undefined)
      return {
        success: false,
        value: null,
        errors: [missingAction(mutual.name, `the mutual action "${mutual.name}" in @automovie/motions`)],
      };
    const uncast: string[] = binding.record.roles.filter(
      (role) => (mutual.cast[role] ?? "") === "",
    );
    if (uncast.length !== 0)
      return PlaygroundConstraintRefusal.unavailable(
        mutual.name, "cast", uncast,
        `The mutual action ${mutual.name} has no performer cast as ${uncast.join(", ")}.`,
        "Choose one performer for each role.",
      );
    const params = PlaygroundObjects.resolve(mutual.params, objects, models);
    if (!params.success) return params;
    const value = binding.record.roles.map((role) => ({
      subject: mutual.cast[role]!,
      act: binding.record.act(role, params.value, mutual.cast),
    }));
    return { ...params, value };
  }

  /** Keep an unavailable saved action with the authored chain prefix. */
  function missingAction(
    action: string,
    need: string,
    subject?: string,
  ): IAutoMovieConstraintError {
    return {
      domain: "constraint",
      kind: "type",
      severity: "error",
      path: MISSING_ACTION_PATH,
      value: action,
      expected: need,
      reason: `The composition needs ${need}`,
      fix: "Use a published action or install the package that supplies the named action.",
      location: { ...(subject === undefined ? {} : { subject }), act: action },
    };
  }
}
