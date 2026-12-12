/**
 * Each command a scene needs that `@automovie/motions` does not ship yet, by
 * its gallery name, with the open issue that files it.
 *
 * A scene that names one is set aside with `refusedUntil` set to its issue:
 * `SceneStatus.flaws` admits the name in that scene alone, and the bake and
 * the scene checks hold the scene out. An entry goes once its template lands
 * and `MotionInventory` binds the name, which the gallery's unit suite
 * requires. Campaign #4948 bundles the issues.
 */
export const MISSING_COMMANDS = {} as const satisfies Readonly<Record<string, number>>;
