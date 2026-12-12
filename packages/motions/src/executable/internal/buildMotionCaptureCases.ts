import { FamilyCaseKit } from "../cases/FamilyCaseKit";
import { listMotionCaptureCases } from "../cases/listMotionCaptureCases";
import { prepareMotionCaptureCases } from "../cases/prepareMotionCaptureCases";
import type { IMotionCaptureCase } from "./IMotionCaptureCase";

/*
 * Build the motion cases a harness run names, one at a time: every one of each
 * name's captures (`prepareMotionCaptureCases`), in order, kept when its own name
 * matches `only`.
 *
 * Every name is checked when the function is called, so an unknown name throws,
 * naming it, before any browser or case is made. Cases are then built as the
 * caller iterates, so a run captures, writes or reports each case as it is
 * built and keeps none it has finished, and a factory that yields body by body
 * has each body's output written as it finishes. A factory that reads the
 * filter builds no case it rejects; the filter is applied again, so a factory
 * that ignores it is correct too. A failed or empty unfiltered factory yields
 * a refused case and the next named factory still runs. The iteration throws
 * after the last name when a filter matched nothing.
 * Parameter names: Factory names, such as `walk` or `handling-handover`.
 * Parameter only: Pattern a case's name must match, or null for every case.
 * Returns: The cases, built on demand; iterate once.
 */
export function buildMotionCaptureCases(
  names: readonly string[],
  only: RegExp | null,
): Iterable<IMotionCaptureCase> {
  const known: readonly string[] = listMotionCaptureCases();
  for (const name of names)
    if (!known.includes(name)) throw new Error(`Unknown case ${name}`);
  const filter: ((name: string) => boolean) | undefined =
    only === null
      ? undefined
      : (candidate: string): boolean => only.test(candidate);
  return (function* (): Generator<IMotionCaptureCase, void, undefined> {
    let built: number = 0;
    for (const name of names) {
      const before: number = built;
      try {
        for (const capture of prepareMotionCaptureCases(name, filter) ?? [])
          if (filter === undefined || filter(capture.name)) {
            ++built;
            yield capture;
          }
        if (filter === undefined && built === before) {
          ++built;
          yield FamilyCaseKit.refused(name, new Error(`The ${name} factory produced no capture cases`));
        }
      } catch (error: unknown) {
        ++built;
        yield FamilyCaseKit.refused(name, error);
      }
    }
    if (built === 0) throw new Error("No case matches --case and --only");
  })();
}
