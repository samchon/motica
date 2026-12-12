import { IAutoMovieCompiledInstanceSet } from "@automovie/interface";

import { AutoMovieEnginePopulationRuntime } from "../../populationRuntime/AutoMovieEnginePopulationRuntime";
import type { ISelectedPrototypeResult } from "./ISelectedPrototypeResult";

/*
 * The prototype one compiled slot draws, keyed with the runtime model it draws.
 *
 * The draw is the instance member's own weighted selection, so a diff counts a
 * prototype change exactly where a regenerated member changes prototype. A diff
 * compares revisions nobody validated for it, so an explicit member naming a
 * prototype its table lacks is read as that missing prototype, which equals
 * only the same missing name in another revision, and draws no model.
 */
export function prepareSelectedPrototype(
  set: IAutoMovieCompiledInstanceSet,
): (slot: number) => ISelectedPrototypeResult {
  const select = AutoMovieEnginePopulationRuntime.prepareSelectInstancePrototype(
    set,
  );
  const transforms = set.layout.kind === "explicit"
    ? set.layout.transforms
    : undefined;
  const ids = transforms === undefined
    ? undefined
    : new Set(set.prototypes.map((choice) => choice.id));
  const selectedRows = new Map<ReturnType<typeof select>, ISelectedPrototypeResult>();
  return (slot) => {
    const explicit = transforms?.[slot]?.prototype;
    if (explicit !== undefined && !ids!.has(explicit))
      return { key: JSON.stringify(["missing", explicit]), model: null };
    const selected = select(slot, explicit);
    let result = selectedRows.get(selected);
    if (result === undefined) {
      const model = ("lod" in selected ? selected.lod : set.lod)[0]?.runtimeModel ?? null;
      result = { key: JSON.stringify(["selected", selected.id, model]), model };
      selectedRows.set(selected, result);
    }
    return result;
  };
}
