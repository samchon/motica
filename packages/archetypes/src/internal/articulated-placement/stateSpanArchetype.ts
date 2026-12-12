import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { locateSpanArchetype } from "./locateSpanArchetype";

/** A span's ends and slack in a pose. */
export function stateSpanArchetype(
  archetype: string,
  span: AutoMovieArchetypeSpan.ISpan,
  parts: readonly IAutoMovieModelPart[],
  affordances: readonly IAutoMovieAffordance[],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IState> {
  const anchoredStart = locateSpanArchetype(
    archetype,
    span.from,
    parts,
    affordances,
  );
  const anchoredEnd = locateSpanArchetype(
    archetype,
    span.to,
    parts,
    affordances,
  );
  const fromExtension = overhang(archetype, span.id, span.from);
  const toExtension = overhang(archetype, span.id, span.to);
  if (!anchoredStart.success || !anchoredEnd.success || !fromExtension.success || !toExtension.success)
    return {
      success: false,
      value: null,
      errors: [anchoredStart, anchoredEnd, fromExtension, toExtension]
        .flatMap((result) => result.success ? [] : result.errors),
    };
  const start: IAutoMovieVector3 = anchoredStart.value;
  const end: IAutoMovieVector3 = anchoredEnd.value;
  const fromOverhang: number = fromExtension.value;
  const toOverhang: number = toExtension.value;
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(end, start);
  const distance: number = Math.hypot(offset.x, offset.y, offset.z);
  if (
    span.radius <= 0 ||
    (span.length !== null && span.length < 0) ||
    distance === 0 ||
    Math.abs(distance) === Infinity
  )
    return refuse(
      archetype,
      span.id,
      distance,
      "span geometry and held overhang need distinct anchors for an extension",
    );
  let from: IAutoMovieVector3 = start;
  let to: IAutoMovieVector3 = end;
  let length: number = distance;
  if (fromOverhang > 0 || toOverhang > 0) {
    const direction: IAutoMovieVector3 = {
      x: offset.x / distance,
      y: offset.y / distance,
      z: offset.z / distance,
    };
    if (fromOverhang > 0)
      from = AutoMovieEngineVector3.subtract(
        start,
        AutoMovieEngineVector3.scale(direction, fromOverhang),
      );
    if (toOverhang > 0)
      to = AutoMovieEngineVector3.add(
        end,
        AutoMovieEngineVector3.scale(direction, toOverhang),
      );
    length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (length === 0 || Math.abs(length) === Infinity)
      return refuse(
        archetype,
        span.id,
        length,
        "the extended span cannot be represented as geometry",
      );
  }
  return { success: true, value: { from, to, length, slack: span.length !== null && length < span.length } };
}

/**
   * A held extension is a physical length, never a missing or negative anchor.
   */
function overhang(archetype: string, id: string, end: AutoMovieArchetypeSpan.IEnd): AutoMovieArchetype.IAdmission<number> {
  const value: number = end.overhang === undefined ? 0 : end.overhang;
  if (
    value < 0 ||
    (end.affordance === undefined && end.overhang !== undefined)
  )
    return refuse(
      archetype,
      id,
      value,
      "held overhang must be a nonnegative affordance-end length",
    );
  return { success: true, value };
}

/**
   * One existing refusal type carries the original physical request.
   */
function refuse(
  archetype: string,
  id: string,
  value: unknown,
  reason: string,
): ReturnType<typeof refuseArchetypeOperation> {
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype,
    axis: id,
    value,
    feasible: null,
    reason,
    fix: "supply distinct anchors and compatible explicitly held line directions",
  });
}
