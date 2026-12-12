import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryError,
  IAutoMovieGeometrySelector,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieWorldDesign,
} from "@automovie/interface";

import type { IObjectRows } from "./IObjectRows";
import type { IShotObjects } from "./IShotObjects";
import { bindSelectorPlan } from "./bindSelectorPlan";
import { findCompiledActor } from "./findCompiledActor";
import { memoizeObjectRow } from "./memoizeObjectRow";
import { planSelector } from "./planSelector";
import { prepareActorSelector } from "./prepareActorSelector";
import { prepareActorSpatialReader } from "./prepareActorSpatialReader";
import { prepareObjectRows } from "./prepareObjectRows";
import { prepareShotObjects } from "./prepareShotObjects";

/**
 * Bind two selectors so one actor's spatial sample, or one shot's object row,
 * serves both ends at each time. Either end that cannot bind refuses only
 * when read.
 */
export function prepareSelectorPair(
  from: IAutoMovieGeometrySelector,
  to: IAutoMovieGeometrySelector,
  world: Pick<IAutoMovieWorldDesign, "landmarks"> | null,
  shots: ReadonlyMap<string, IAutoMovieCompiledShotSource>,
  shot?: string,
): (t: number) => IAutoMovieResult<[IAutoMovieVector3, IAutoMovieVector3], IAutoMovieGeometryError, null> {
  if (from.kind === "actor" && to.kind === "actor" && from.actor === to.actor) {
    const found = findCompiledActor(shots, from.actor, shot);
    if (!found.success) return () => found;
    const actor = found.value;
    const sample = prepareActorSpatialReader(actor).sample;
    const readFrom = prepareActorSelector(from, actor);
    const readTo = from.bone === to.bone ? readFrom : prepareActorSelector(to, actor);
    return (t) => {
      const spatial = sample(t);
      if (!spatial.success) return spatial;
      const left = readFrom(spatial.value);
      if (!left.success) return left;
      const right = readFrom === readTo ? left : readTo(spatial.value);
      if (!right.success) return right;
      return { success: true, value: [left.value, right.value] };
    };
  }
  const objects: Map<IAutoMovieCompiledShotSource, IShotObjects> = new Map();
  function objectsOf(compiled: IAutoMovieCompiledShotSource): IShotObjects {
    let prepared: IShotObjects | undefined = objects.get(compiled);
    if (prepared === undefined) {
      prepared = prepareShotObjects(compiled);
      objects.set(compiled, prepared);
    }
    return prepared;
  }
  const plannedFrom = planSelector(from, world, shots, shot, objectsOf);
  if (!plannedFrom.success) return () => plannedFrom;
  const plannedTo = planSelector(to, world, shots, shot, objectsOf);
  const left = plannedFrom.value;
  if (!plannedTo.success) {
    const readFrom = bindSelectorPlan(left);
    return (t) => {
      const first = readFrom(t);
      return first.success ? plannedTo : first;
    };
  }
  const right = plannedTo.value;
  if (left.objects === undefined || left.objects !== right.objects) {
    const readFrom = bindSelectorPlan(left);
    const readTo = bindSelectorPlan(right);
    return (t) => {
      const first = readFrom(t);
      if (!first.success) return first;
      const second = readTo(t);
      if (!second.success) return second;
      return { success: true, value: [first.value, second.value] };
    };
  }
  const rows: IObjectRows = prepareObjectRows(left.objects, [
    left.keys,
    right.keys,
  ]);
  const readFrom = left.bind(rows.slots[0]!);
  const readTo = right.bind(rows.slots[1]!);
  return (t) => {
    const row = memoizeObjectRow(rows.read, t);
    const first = readFrom(t, row);
    if (!first.success) return first;
    const second = readTo(t, row);
    if (!second.success) return second;
    return { success: true, value: [first.value, second.value] };
  };
}
