import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";

/**
 * Resolve flexible line parts in attachment order, including lines on lines.
 *
 * @param archetype Producer identity used in physical dependency refusals.
 * @param spans Complete declarations with unique cylinder ids.
 * @param parts Current model parts before flexible lines are rebuilt.
 * @param read Shared endpoint-state owner, reading the current dependency
 *   pose.
 * @returns Current line geometry and states in declaration order.
 * Returns findings for missing or non-cylinder line parts,
 *   duplicate declarations or cyclic line attachments.
 */
export function prepareResolveArchetypeSpanParts(
  archetype: string,
  spans: readonly AutoMovieArchetypeSpan.ISpan[],
  rest: readonly IAutoMovieModelPart[],
): AutoMovieArchetype.IAdmission<ResolveArchetypeSpanParts> {
  const indices: Map<string, number> = new Map();
  const partIndices: Map<string, number> = new Map();
  for (const [index, part] of rest.entries()) partIndices.set(part.id, index);
  const places: number[] = [];
  for (let index: number = 0; index < spans.length; index++) {
    const span: AutoMovieArchetypeSpan.ISpan = spans[index]!;
    if (indices.has(span.id))
      return refuse(span.id, "a span id must be declared only once");
    const partIndex: number | undefined = partIndices.get(span.id);
    const part: IAutoMovieModelPart | undefined =
      partIndex === undefined ? undefined : rest[partIndex];
    if (
      part?.geometry.type !== "primitive" ||
      part.geometry.shape.type !== "cylinder"
    )
      return refuse(span.id, "a declared span requires its actual cylinder part");
    indices.set(span.id, index);
    places.push(partIndex!);
  }
  const incoming: number[] = spans.map((): number => 0);
  const followers: number[][] = spans.map((): number[] => []);
  for (let index: number = 0; index < spans.length; index++) {
    const dependencies: Set<number> = new Set();
    for (const end of [spans[index]!.from, spans[index]!.to]) {
      const dependency: number | undefined =
        end.part === undefined ? undefined : indices.get(end.part);
      if (dependency !== undefined) dependencies.add(dependency);
    }
    incoming[index] = dependencies.size;
    for (const dependency of dependencies) followers[dependency]!.push(index);
  }
  const ready: number[] = [];
  for (let index: number = 0; index < spans.length; index++)
    if (incoming[index] === 0) ready.push(index);
  for (let cursor: number = 0; cursor < ready.length; cursor++)
    for (const follower of followers[ready[cursor]!]!) {
      incoming[follower] = incoming[follower]! - 1;
      if (incoming[follower] === 0) ready.push(follower);
    }
  const value: ResolveArchetypeSpanParts = (parts, read) => {
    const current: IAutoMovieModelPart[] = [...parts];
    const states: AutoMovieArchetypeSpan.IState[] = [];
    for (const index of ready) {
      const span: AutoMovieArchetypeSpan.ISpan = spans[index]!;
      const outcome = read(span, current);
      if (!outcome.success) return outcome;
      const state: AutoMovieArchetypeSpan.IState = outcome.value;
      const partIndex: number = places[index]!;
      const part: IAutoMovieModelPart = current[partIndex]!;
      if (
        part.geometry.type !== "primitive" ||
        part.geometry.shape.type !== "cylinder"
      )
        return refuse(
          span.id,
          "the line's admitted primitive was lost during dependency resolution",
        );
      const from: IAutoMovieVector3 = state.from;
      const to: IAutoMovieVector3 = state.to;
      current[partIndex] = {
        ...part,
        geometry: {
          ...part.geometry,
          shape: {
            ...part.geometry.shape,
            radius: span.radius,
            height: state.length,
          },
        },
        transform: {
          translation: {
            x: midpoint(from.x, to.x),
            y: midpoint(from.y, to.y),
            z: midpoint(from.z, to.z),
          },
          rotation: AutoMovieEngineMath.rotationBetween(
            { x: 0, y: 1, z: 0 },
            {
              x: (to.x - from.x) / state.length,
              y: (to.y - from.y) / state.length,
              z: (to.z - from.z) / state.length,
            },
          ),
          scale: { x: 1, y: 1, z: 1 },
        },
      };
      states[index] = state;
    }
    if (ready.length !== spans.length)
      return refuse(
        "span",
        "cyclic span attachments have no independent current-frame solution",
      );
    return { success: true, value: { parts: current, states } };
  };
  return { success: true, value };

  /**
   * Preserve ordinary arithmetic order while avoiding an overflowing same-sign
   * sum.
   */
  function midpoint(a: number, b: number): number {
    const sum: number = a + b;
    // An overflowing sum halves each term instead.
    return Math.abs(sum) === Infinity ? a / 2 + b / 2 : sum / 2;
  }

  /**
   * A malformed physical dependency is a producer/request error, never a
   * fallback pose.
   */
  function refuse(id: string, reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: id,
      value: id,
      feasible: null,
      reason,
      fix: "declare unique cylinder spans with existing carriers and an acyclic attachment graph",
    });
  }
}

type ResolveArchetypeSpanParts = (
  parts: IAutoMovieModelPart[],
  read: (
    span: AutoMovieArchetypeSpan.ISpan,
    current: readonly IAutoMovieModelPart[],
  ) => AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IState>,
) => AutoMovieArchetype.IAdmission<IResolveArchetypeSpanPartsResult>;

/** The model with its flexible lines rebuilt. */
interface IResolveArchetypeSpanPartsResult {
  /** The model's parts, each line's cylinder rebuilt between its ends. */
  parts: IAutoMovieModelPart[];

  /** Each span's resolved state, in declaration order. */
  states: AutoMovieArchetypeSpan.IState[];
}
