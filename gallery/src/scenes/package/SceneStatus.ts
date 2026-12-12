import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { MotionInventory } from "../../motions/package/MotionInventory";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IScene } from "../structures/IScene";

/**
 * Whether a scene plays, is set aside until a missing command's issue lands,
 * or is only planned, and what a record names that the packages do not ship.
 *
 * A composition naming a missing piece is a broken record, not a state: the
 * gallery's unit suite fails on it, unless the piece is a filed missing
 * command and the scene is set aside for its issue.
 */
export namespace SceneStatus {
  export type Status =
    | IPlayable
    | IRefused
    | IPlanned;

  /** An issue as the GitHub API returns it, by the fields a mark reads. */
  export interface IIssue {
    /** `open` or `closed`. */
    state: string;

    /** Present when the number is a pull request's. */
    pull_request?: object;
  }

  export function of(scene: IScene): Status {
    if (scene.composition === null) return { kind: "planned" };
    return scene.refusedUntil === undefined
      ? { kind: "plays" }
      : { kind: "refused", until: scene.refusedUntil };
  }

  /**
   * The templates, mutuals and archetypes a composition names that the
   * packages do not export.
   *
   * @param composition The composition.
   * @returns One line per missing piece.
   */
  export function lacks(composition: IPlaygroundComposition): string[] {
    return [
      ...unbound(composition).map(MotionInventory.missingAction),
      ...unshipped(composition),
    ];
  }

  /**
   * What a scene record names that the packages do not ship and its mark does
   * not set aside, and each mark that sets nothing aside.
   *
   * A template the inventory does not bind passes only as a filed missing
   * command in a scene marked `refusedUntil` with the issue of one of its
   * missing commands. A missing mutual or archetype never passes, and neither
   * does a mark on a scene whose every act is bound.
   *
   * @param scene The scene record.
   * @param filed Each filed missing command's issue, by name.
   * @returns One line per flaw.
   */
  export function flaws(
    scene: IScene,
    filed: Readonly<Record<string, number>>,
  ): string[] {
    if (scene.composition === null) {
      const found: string[] = [];
      if (scene.takes.length !== 0) found.push("a planned scene cannot publish a take");
      if (scene.refusedUntil !== undefined) found.push("a planned scene cannot carry a refusal mark");
      if (scene.needs.length === 0) found.push("a planned scene needs a tracked limit");
      return found;
    }
    const names: string[] = unbound(scene.composition);
    const mark: number | undefined = scene.refusedUntil;
    const found: string[] = unshipped(scene.composition);
    if (scene.takes.length === 0) found.push("a composed scene must publish at least one take");
    for (const name of names)
      if (Object.hasOwn(filed, name) === false)
        found.push(MotionInventory.missingAction(name));
      else if (mark === undefined)
        found.push(
          `"${name}", filed as #${filed[name]}, in a scene not set aside: mark it refusedUntil: ${filed[name]}`,
        );
    if (mark === undefined) return found;
    const issues: number[] = names
      .filter((name: string): boolean => Object.hasOwn(filed, name))
      .map((name: string): number => filed[name]!);
    if (names.length === 0)
      found.push(
        `refusedUntil #${mark} sets nothing aside: every act is bound, so lift the mark`,
      );
    else if (issues.includes(mark) === false)
      found.push(
        `refusedUntil #${mark} files none of its missing commands, whose issues are ${
          issues.length === 0 ? "not filed" : issues.map((issue: number): string => `#${issue}`).join(", ")
        }`,
      );
    return found;
  }

  /**
   * Why a `refusedUntil` mark tracks no missing command, or null when its
   * number is an open issue.
   *
   * @param issue The mark's number.
   * @param found What the repository holds under it.
   * @returns The reason, or null for an open issue.
   */
  export function untracked(issue: number, found: IIssue): string | null {
    if (found.pull_request !== undefined) return `#${issue} is a pull request`;
    return found.state === "open" ? null : `#${issue} is ${found.state}`;
  }

  /**
   * The names of the actions a composition calls that the inventory does not
   * bind, each once: nested `over` actions included, and the law each role of
   * a shipped mutual acts with, as the playground selects it.
   *
   * @param composition The composition.
   * @returns The unbound names.
   */
  export function unbound(composition: IPlaygroundComposition): string[] {
    const names: Set<string> = new Set();
    function visit(action: IPlaygroundComposition.IAction): void {
      if (!MotionInventory.templates.has(action.name)) names.add(action.name);
      action.over?.forEach(visit);
    }
    for (const performer of composition.performers)
      performer.actions.forEach(visit);
    for (const mutual of composition.mutuals) {
      const binding: MotionInventory.IMutualBinding | undefined =
        MotionInventory.mutual(mutual.name);
      for (const role of binding?.record.roles ?? []) {
        const law: string = binding!.record.act(role, mutual.params, mutual.cast).name;
        if (!MotionInventory.templates.has(law)) names.add(law);
      }
    }
    return [...names];
  }

  /** The mutuals and archetypes a composition names that are not exported. */
  function unshipped(composition: IPlaygroundComposition): string[] {
    const missing: Set<string> = new Set();
    for (const mutual of composition.mutuals)
      if (MotionInventory.mutual(mutual.name) === undefined)
        missing.add(`the mutual action "${mutual.name}" in @automovie/motions`);
    const exported: Set<string> = new Set(ArchetypeRegistry.rootIds());
    for (const object of composition.objects ?? [])
      if (!exported.has(object.producer))
        missing.add(`the archetype ${object.producer}`);
    return [...missing];
  }

  interface IPlayable {
    kind: "plays";
  }

  interface IRefused {
    kind: "refused";
    until: number;
  }

  interface IPlanned {
    kind: "planned";
  }
}
