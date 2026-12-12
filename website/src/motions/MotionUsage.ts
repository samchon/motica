import { PlaygroundAddress, SCENES } from "@automovie/gallery";
import type { IPlaygroundComposition, IScene } from "@automovie/gallery";
import { PlaygroundChain, SceneStatus } from "@automovie/gallery/compute";
import { MOTION_SOLO_DEFAULTS, MOTION_SOLO_TRIALS } from "./MOTION_SOLO_TRIALS";

/**
 * Where the site's scenes use each action or row: the reverse index the
 * reference pages show beside every name, and the first use, which a "Try it"
 * link starts from.
 */
export namespace MotionUsage {
  /** The uses of one name. */
  export interface IUse {
    /** The scenes that compose it, in the gallery's order. */
    scenes: { id: string; title: string }[];

    /** Its first use, in the first of `scenes`; null when no scene uses it. */
    first: IFirst | null;
  }

  /** The first use of a name. */
  export interface IFirst {
    /** The scene's id, the first of `IUse.scenes`. */
    scene: string;

    /**
     * The parameters of the scene's first performer action of that name; null
     * when the scene names it only as a mutual action, which no one performs
     * alone.
     */
    params: Record<string, unknown> | null;

    /** Whether that action runs over a carrier in the scene. */
    overlay: boolean;
  }

  /**
   * The uses of a name.
   *
   * @param name The action's or row's name.
   * @returns Its uses.
   */
  export function of(name: string): IUse {
    const scenes: { id: string; title: string }[] = [];
    let first: IFirst | null = null;
    for (const scene of SCENES) {
      if (scene.hidden === true || scene.composition === null) continue;

      // The scene's first performer action of the name, overlays included,
      // in the order the chains are written.
      let params: Record<string, unknown> | null = null;
      let overlay: boolean = false;
      function visit(
        action: IPlaygroundComposition.IAction,
        layered: boolean,
      ): void {
        if (action.name === name && params === null) {
          params = action.params;
          overlay = layered;
        }
        action.over?.forEach((inner): void => visit(inner, true));
      }
      for (const performer of scene.composition.performers)
        performer.actions.forEach((action): void => visit(action, false));
      const mutual: boolean = scene.composition.mutuals.some(
        (m: IPlaygroundComposition.IMutual): boolean =>
          m.name === name ||
          (PlaygroundChain.parts(m, scene.composition!.objects ?? []).value ?? []).some(
            ({ act }: PlaygroundChain.IPart): boolean => act.name === name,
          ),
      );
      if (params === null && !mutual) continue;
      scenes.push({ id: scene.id, title: scene.title });
      first ??= { scene: scene.id, params, overlay };
    }
    return { scenes, first };
  }

  /** Seconds a trial of one motion alone stands before the motion starts. */
  export const OPENING: number = 0.5;

  /** What a "Try it" link opens, and what it says. */
  export interface ITrial {
    /** The link's text. */
    label: string;

    /**
     * Whether the motion is tried by one person alone, rather than in the first
     * scene that performs it.
     */
    alone: boolean;

    /** The scene it is tried in; null when it is tried alone. */
    scene: string | null;

    /** The playground composition it opens. */
    composition: IPlaygroundComposition;
  }

  /**
   * What a "Try it" link opens. A standalone trial uses an authored action
   * sequence or copies compatible parameters from the action's first scene.
   * A use that needs its scene opens the first playing scene that performs it.
   *
   * @param name The action's or row's name.
   * @returns The link's text and composition, or null when no trial would play.
   */
  export function trial(name: string): ITrial | null {
    const use: IUse = of(name);
    const params: Record<string, unknown> | null = use.first?.params ?? null;
    const scene: IScene | undefined = SCENES.find(
      (s: IScene): boolean => s.id === use.first?.scene,
    );
    const copied: IPlaygroundComposition.IAction | undefined =
      params !== null &&
      use.first?.overlay !== true &&
      (scene?.composition?.forces?.length ?? 0) === 0 &&
      (scene === undefined ||
        scene.composition === null ||
        !names(scene.composition, params))
        ? { name, params }
        : undefined;
    const authored: readonly IPlaygroundComposition.IAction[] | undefined =
      MOTION_SOLO_TRIALS.get(name);
    const single: IPlaygroundComposition.IAction | undefined =
      use.first === null ? MOTION_SOLO_DEFAULTS.get(name) : copied;
    const actions: readonly IPlaygroundComposition.IAction[] | undefined =
      authored ?? (single === undefined ? undefined : [single]);
    if (actions !== undefined)
      return {
        label: "Try it alone",
        alone: true,
        scene: null,
        composition: {
          version: PlaygroundAddress.VERSION,
          seed: "try",
          performers: [
            {
              subject: "a",
              body: "m1",
              x: 0,
              z: 0,
              yaw: 0,
              proficiency: "trained",
              actions: [
                { name: "stand", params: { hold: OPENING } },
                ...actions,
              ],
            },
          ],
          mutuals: [],
        },
      };

    // The first scene that plays on the installed packages and uses the
    // name; none, and the name is offered nowhere it would be refused.
    const playing: IScene | undefined = SCENES.find(
      (s: IScene): boolean =>
        use.scenes.some((u: { id: string }): boolean => u.id === s.id) &&
        SceneStatus.of(s).kind === "plays",
    );
    if (playing === undefined || playing.composition === null) return null;
    return {
      label: `Try it in ${playing.title}`,
      alone: false,
      scene: playing.id,
      composition: {
        ...playing.composition,
        version: PlaygroundAddress.VERSION,
      },
    };
  }

  /**
   * Whether parameters name a person, an object or an anchor of a composition,
   * or a seat.
   */
  function names(
    composition: IPlaygroundComposition,
    params: Record<string, unknown>,
  ): boolean {
    const known: Set<string> = new Set<string>([
      ...composition.performers.map(
        (p: IPlaygroundComposition.IPerformer): string => p.subject,
      ),
      ...(composition.objects ?? []).map(
        (o: IPlaygroundComposition.IObject): string => o.subject,
      ),
    ]);
    function anchor(action: IPlaygroundComposition.IAction): void {
      if (action.anchor !== undefined) known.add(action.anchor);
      action.over?.forEach(anchor);
    }
    for (const performer of composition.performers)
      performer.actions.forEach(anchor);
    function visit(value: unknown): boolean {
      return typeof value === "string"
        ? known.has(value)
        : Array.isArray(value)
          ? value.some(visit)
          : typeof value === "object" && value !== null
            ? "$seat" in value || Object.values(value).some(visit)
            : false;
    }
    return visit(params);
  }
}
