import { AutoMovieEngineScheduleCut } from "@automovie/engine";
import type { IAutoMovieConstraintError, IAutoMovieIntent, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import type { AutoMovieMotionHumanPerformance } from "@automovie/motions";

import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

/**
 * The objects of a composition that wait on its actions' instants
 * (`IPlaygroundComposition.Seconds`): a vehicle departing once its occupants
 * are in, a door closing after them.
 *
 * A trajectory holds until its own start is placed. Each articulation keeps
 * the keys before its first unplaced key. Each placement reads the action
 * prefixes whose cue tracks are already available. A departure that depends
 * on an action waiting on its own ride track is refused.
 */
export namespace playgroundObjectInstants {
  type Blocked = ReadonlyMap<string, ReadonlySet<IPlaygroundComposition.IInstant>>;

  export function waiting(composition: IPlaygroundComposition): boolean {
    return (composition.objects ?? []).some(
      (object: IPlaygroundComposition.IObject): boolean => instants(object).length !== 0,
    );
  }

  interface IWaitingCheck {
    blocked: Blocked;
    errors: readonly IAutoMovieConstraintError[];
    anchors: ReadonlyMap<string, IFound>;
  }

  interface IDependency {
    anchor: string;
    path: string[];
  }

  /**
   * Refuse a composition whose waiting object waits on an action that is placed
   * only after that object: the action, or one before it in its performer's
   * chain, syncs to or is cut on the object's own cue tracks.
   *
   * @param composition The composition.
   * @returns Each unplaced or cyclic dependency and its authored instant.
   */
  export function check(
    composition: IPlaygroundComposition,
  ): IWaitingCheck {
    const errors: IAutoMovieConstraintError[] = [];
    const anchors: ReadonlyMap<string, IFound> = indexAnchors(composition);
    const blocked: Map<string, ReadonlySet<IPlaygroundComposition.IInstant>> = new Map();
    const rides: Map<string, ReadonlySet<string>> = new Map();
    const routes: Map<string, readonly IPlaygroundComposition.IInstant[]> = new Map();
    for (const object of composition.objects ?? []) {
      const route: readonly IPlaygroundComposition.IInstant[] = references(object.trajectory?.at);
      if (route.length === 0) continue;
      const rideTracks: ReadonlySet<string> = tracks(composition, [object.subject]);
      rides.set(object.subject, rideTracks);
      for (const track of rideTracks) routes.set(track, route);
    }
    for (const object of composition.objects ?? []) {
      const denied: Set<IPlaygroundComposition.IInstant> = new Set();
      const route: readonly IPlaygroundComposition.IInstant[] = references(object.trajectory?.at);
      const rideTracks: ReadonlySet<string> | undefined = rides.get(object.subject);
      for (const instant of new Set(instants(object))) {
        if (!anchors.has(instant.of)) {
          denied.add(instant);
          errors.push(PlaygroundConstraintRefusal.finding(
            object.subject, "object.cue", instant,
            `The object ${object.subject} waits on ${instant.of}.${instant.event}, and the composition places no action anchored ${instant.of}`,
            "Choose an anchor already placed by a performer.",
            "temporal",
          ));
          continue;
        }
        if (rideTracks === undefined || !route.includes(instant)) continue;
        const cycle: readonly string[] | undefined = dependencyCycle(anchors, instant.of, rideTracks, routes);
        if (cycle !== undefined) {
          denied.add(instant);
          errors.push(PlaygroundConstraintRefusal.finding(
            object.subject, "object.cue", instant,
            `The object ${object.subject} waits on ${instant.of}.${instant.event}, whose dependency path returns to its ride: ${cycle.join(" → ")}`,
            "Break the cycle by starting the object at an independent cue.",
            "temporal",
          ));
        }
      }
      if (denied.size !== 0) blocked.set(object.subject, denied);
    }
    return { blocked, errors, anchors };
  }

  function dependencyCycle(
    anchors: ReadonlyMap<string, IFound>,
    start: string,
    ride: ReadonlySet<string>,
    routes: ReadonlyMap<string, readonly IPlaygroundComposition.IInstant[]>,
  ): readonly string[] | undefined {
    const pending: IDependency[] = [{ anchor: start, path: [start] }];
    const visited: Set<string> = new Set([start]);
    function visit(anchor: string, path: string[]): void {
      if (visited.has(anchor)) return;
      visited.add(anchor);
      pending.push({ anchor, path });
    }
    for (const { anchor, path } of pending) {
      const found: IFound | undefined = anchors.get(anchor);
      if (found === undefined) continue;
      for (let before: IActionPrefix | undefined = found.prefix; before !== undefined; before = before.previous)
        for (const dependency of timedTo(before.action)) {
          if (ride.has(dependency)) return [...path, dependency];
          const route: readonly IPlaygroundComposition.IInstant[] | undefined = routes.get(dependency);
          if (route === undefined) visit(dependency, [...path, dependency]);
          else for (const instant of route) visit(instant.of, [...path, dependency, instant.of]);
        }
    }
    return undefined;
  }

  /** The cue tracks that cannot start until their trajectory or tow leader starts. */
  function waitingTracks(composition: IPlaygroundComposition): ReadonlySet<string> {
    return tracks(
      composition,
      (composition.objects ?? [])
        .filter((object) => references(object.trajectory?.at).length !== 0)
        .map((object) => object.subject),
    );
  }

  function tracks(composition: IPlaygroundComposition, leaders: readonly string[]): ReadonlySet<string> {
    const moving = new Set(leaders);
    for (let grown = true; grown;) {
      grown = false;
      for (const object of composition.objects ?? [])
        if (object.tow !== undefined && moving.has(object.tow.leader) && !moving.has(object.subject)) {
          moving.add(object.subject);
          grown = true;
        }
    }
    return new Set([...moving].flatMap((subject) => [`${subject}:trajectory`, `${subject}:gaits`]));
  }

  /** Keep the playable chain prefix before the first unavailable object cue. */
  export function prefix(
    composition: IPlaygroundComposition,
  ): IPlaygroundComposition {
    const waits: ReadonlySet<string> = waitingTracks(composition);
    if (waits.size === 0) return composition;
    return {
      ...composition,
      performers: composition.performers.map(
        (performer: IPlaygroundComposition.IPerformer): IPlaygroundComposition.IPerformer => ({
          ...performer,
          actions: available(performer.actions, waits),
        }),
      ),
    };
  }

  function available(
    actions: readonly IPlaygroundComposition.IAction[],
    waits: ReadonlySet<string>,
  ): IPlaygroundComposition.IAction[] {
    const prefix: IPlaygroundComposition.IAction[] = [];
    for (const action of actions) {
      if (timedTo(action).some((track: string): boolean => waits.has(track))) break;
      prefix.push(action.over === undefined ? action : { ...action, over: available(action.over, waits) });
    }
    return prefix;
  }

  /**
   * The composition the waited-on actions are placed in. A chain
   * that places a waited-on action ends with the last action anything placed
   * there needs: the actions the objects wait on and every action a kept action
   * syncs to or is cut on, each with the chain before it. An action is placed
   * from the actions before it in its chain and the instants it is timed to, so
   * the actions after are left unplanned; a chain that places none of them is
   * kept whole.
   *
   * @param composition The composition.
   * @param checked The unavailable references and indexed action anchors.
   * @returns The composition of the needed, playable prefixes, or null if no
   *   authored reference remains to be placed.
   */
  export function held(
    composition: IPlaygroundComposition,
    checked: IWaitingCheck,
  ): IPlaygroundComposition | null {
    // The last action each chain keeps, by performer: grown from the
    // waited-on actions over the anchors the kept actions are timed to,
    // until no kept action names an anchor past its chain's end.
    const last: Map<IPlaygroundComposition.IPerformer, number> = new Map();
    function need(anchor: string): boolean {
      const found: IFound | undefined = checked.anchors.get(anchor);
      if (
        found === undefined ||
        (last.get(found.performer) ?? -1) >= found.index
      )
        return false;
      last.set(found.performer, found.index);
      return true;
    }
    for (const instant of pending(composition, checked.blocked)) need(instant.of);
    if (last.size === 0) return null;
    for (let grown: boolean = true; grown; ) {
      grown = false;
      for (const performer of composition.performers)
        for (const action of kept(performer).flatMap(flatten))
          for (const anchor of timedTo(action)) grown = need(anchor) || grown;
    }
    function kept(
      performer: IPlaygroundComposition.IPerformer,
    ): IPlaygroundComposition.IAction[] {
      const index: number | undefined = last.get(performer);
      return index === undefined
        ? performer.actions
        : performer.actions.slice(0, index + 1);
    }
    return prefix({
      ...composition,
      performers: composition.performers.map(
        (
          performer: IPlaygroundComposition.IPerformer,
        ): IPlaygroundComposition.IPerformer => ({
          ...performer,
          actions: kept(performer),
        }),
      ),
    });
  }

  interface IPlacement {
    composition: IPlaygroundComposition;
    resolved: number;
  }

  /**
   * Place each waiting object's instants on the held performance clock.
   *
   * Each key waits for the latest of its authored instants. Unplaced keys
   * keep their references so that the waiting motion stays at its entry.
   */
  export function placed(
    composition: IPlaygroundComposition,
    performance: AutoMovieMotionHumanPerformance,
    blocked: Blocked,
  ): IAutoMovieResult<IPlacement, IAutoMovieMotionError> {
    const times = new Map<IPlaygroundComposition.IInstant, number>();
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const objects: IPlaygroundComposition.IObject[] = composition.objects ?? [];
    for (const instant of new Set(pending(composition, blocked))) {
      const found = performance.time(instant);
      if (found.success) times.set(instant, found.value);
      else errors.push(...found.errors);
      warnings.push(...(found.warnings ?? []));
    }
    const findings = warnings.length === 0 ? {} : { warnings };
    let resolved = 0;
    function second(subject: string, at: IPlaygroundComposition.Seconds): IPlaygroundComposition.Seconds {
      if (typeof at === "number") return at;
      if (at.length === 0) return at;
      const denied = blocked.get(subject);
      let latest: number = -Infinity;
      for (const instant of at) {
        if (denied?.has(instant) === true) return at;
        const time: number | undefined = times.get(instant);
        if (time === undefined) return at;
        latest = Math.max(latest, time);
      }
      ++resolved;
      return latest;
    }
    const placedComposition: IPlaygroundComposition = {
      ...composition,
      objects: objects.map(
        (
          object: IPlaygroundComposition.IObject,
        ): IPlaygroundComposition.IObject =>
          instants(object).length === 0
            ? object
            : {
                ...object,
                ...(object.trajectory === undefined
                  ? {}
                  : {
                      trajectory: {
                        ...object.trajectory,
                        ...(object.trajectory.at === undefined
                          ? {}
                          : { at: second(object.subject, object.trajectory.at) }),
                      },
                    }),
                ...(object.joints === undefined
                  ? {}
                  : {
                      joints: Object.fromEntries(
                        Object.entries(object.joints).map(
                          ([id, keys]) => [
                            id,
                            keys.map(
                              (
                                key: IPlaygroundComposition.IJointKey,
                              ): IPlaygroundComposition.IJointKey => ({
                                ...key,
                                seconds: second(object.subject, key.seconds),
                              }),
                            ),
                          ],
                        ),
                      ),
                    }),
              },
      ),
    };
    const value: IPlacement = { composition: placedComposition, resolved };
    return errors.length === 0
      ? { success: true, value, ...findings }
      : { success: false, value, errors, ...findings };
  }

  function* pending(
    composition: IPlaygroundComposition,
    blocked: Blocked,
  ): IterableIterator<IPlaygroundComposition.IInstant> {
    for (const object of composition.objects ?? [])
      for (const instant of instants(object))
        if (blocked.get(object.subject)?.has(instant) !== true)
          yield instant;
  }

  function references(at: IPlaygroundComposition.Seconds | undefined): readonly IPlaygroundComposition.IInstant[] {
    return at === undefined || typeof at === "number" ? [] : at;
  }

  /*
   * Every action instant an object's trajectory or joint keys wait on.
   */
  function instants(
    object: IPlaygroundComposition.IObject,
  ): IPlaygroundComposition.IInstant[] {
    return [
      ...references(object.trajectory?.at),
      ...Object.values(object.joints ?? {}).flatMap(
        (
          keys: readonly IPlaygroundComposition.IJointKey[],
        ): IPlaygroundComposition.IInstant[] =>
          keys.flatMap(
            (
              key: IPlaygroundComposition.IJointKey,
            ): readonly IPlaygroundComposition.IInstant[] =>
              references(key.seconds),
          ),
      ),
    ];
  }

  /*
   * The anchors and cue tracks an action syncs to or is cut on.
   */
  function timedTo(action: IPlaygroundComposition.IAction): string[] {
    const cut: IAutoMovieIntent.IUntil | undefined =
      action.until === undefined
        ? undefined
        : AutoMovieEngineScheduleCut.normalize(action.until);
    return [
      ...(typeof action.sync?.of === "string" ? [action.sync.of] : []),
      ...(cut?.type === "anchor-event" ? [cut.of] : []),
    ];
  }

  /*
   * An action and the actions performed over it, in order.
   */
  function flatten(
    action: IPlaygroundComposition.IAction,
  ): IPlaygroundComposition.IAction[] {
    return [action, ...(action.over ?? []).flatMap(flatten)];
  }

  /** Locate references before temporary probes trim any performer chains. */
  function indexAnchors(
    composition: IPlaygroundComposition,
  ): ReadonlyMap<string, IFound> {
    const anchors: Map<string, IFound> = new Map();
    function chain(
      performer: IPlaygroundComposition.IPerformer,
      actions: readonly IPlaygroundComposition.IAction[],
      base?: number,
      previous?: IActionPrefix,
    ): void {
      let prefix: IActionPrefix | undefined = previous;
      actions.forEach((action: IPlaygroundComposition.IAction, index: number): void => {
        prefix = { action, previous: prefix };
        const row: number = base ?? index;
        if (action.anchor !== undefined && !anchors.has(action.anchor))
          anchors.set(action.anchor, { performer, index: row, prefix });
        if (action.over !== undefined) chain(performer, action.over, row, prefix);
      });
    }
    for (const performer of composition.performers) chain(performer, performer.actions);
    return anchors;
  }

  interface IActionPrefix {
    action: IPlaygroundComposition.IAction;
    previous: IActionPrefix | undefined;
  }

  /*
   * Where an anchored action stands.
   */
  interface IFound {
    /*
     * Its performer.
     */
    performer: IPlaygroundComposition.IPerformer;
    prefix: IActionPrefix;

    /*
     * Its index in the performer's chain.
     */
    index: number;
  }
}
