import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { laySpanArchetype } from "./laySpanArchetype";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// Line `second` hangs 0.25 m along line `first`'s local +Y; `b` and `c` then move.
const SOURCE: AutoMovieArchetype<never, never> = new AutoMovieArchetypeBuilder<never, never>({
  name: "line graph",
  material: "steel",
  draw: new AutoMovieArchetypeDrawSession<never>("line-graph", {}, undefined),
})
  .box("a", { x: 0.1, y: 0.1, z: 0.1 }, { x: 0, y: 0, z: 0 })
  .box("b", { x: 0.1, y: 0.1, z: 0.1 }, { x: 2, y: 0, z: 0 })
  .box("c", { x: 0.1, y: 0.1, z: 0.1 }, { x: 1, y: 1, z: 0 })
  .span("first", { type: "part", part: "a", at: { x: 0, y: 0, z: 0 } }, { type: "part", part: "b", at: { x: 0, y: 0, z: 0 } }, 0.01)
  .span("second", { type: "part", part: "first", at: { x: 0, y: 0.25, z: 0 } }, { type: "part", part: "c", at: { x: 0, y: 0, z: 0 } }, 0.005)
  .build(2);
const MOVED: IAutoMovieModelPart[] = SOURCE.parts.map((part: IAutoMovieModelPart): IAutoMovieModelPart =>
  part.id === "b" || part.id === "c"
    ? {
        ...part,
        transform: {
          translation: part.id === "b" ? { x: 0, y: 4, z: 0 } : { x: 3, y: 2, z: 1 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
      }
    : part,
);

test("lays a dependent line from its carrier line's current frame in any declaration order", (): void => {
  // `first` now runs from the origin to (0, 4, 0), so `second` starts at (0, 2.25, 0).
  for (const spans of [SOURCE.spans, [...SOURCE.spans].reverse()]) {
    const laid: IAutoMovieModelPart[] = requireArchetypeFixture(laySpanArchetype("line-graph", spans, MOVED, []));
    const [firstFrom, firstTo] = ends(laid, "first");
    const [secondFrom, secondTo] = ends(laid, "second");
    near(firstFrom, { x: 0, y: 0, z: 0 });
    near(firstTo, { x: 0, y: 4, z: 0 });
    near(secondFrom, { x: 0, y: 2.25, z: 0 });
    near(secondTo, { x: 3, y: 2, z: 1 });
  }
});

test("refuses cyclic, repeated, missing, non-cylinder and radiusless lines without editing its inputs", (): void => {
  const parts: string = JSON.stringify(MOVED);
  const spans: string = JSON.stringify(SOURCE.spans);
  const from = (part: string): AutoMovieArchetypeSpan.ISpan[] =>
    SOURCE.spans.map((span) =>
      span.id === "first" ? { ...span, from: { type: "part", part, at: { x: 0, y: 0, z: 0 } } } : span,
    );
  const sphere: IAutoMovieModelPart[] = MOVED.map((part) =>
    part.id === "first" ? { ...part, geometry: { type: "primitive", shape: { type: "sphere", radius: 0.01 } } } : part,
  );
  for (const [name, lines, current] of [
    ["cyclic", from("second"), MOVED],
    ["self-carried", from("first"), MOVED],
    ["repeated", [SOURCE.spans[0]!, SOURCE.spans[0]!], MOVED],
    ["missing", SOURCE.spans, MOVED.filter((part) => part.id !== "first")],
    ["sphere", SOURCE.spans, sphere],
    ["radiusless", SOURCE.spans.map((span) => ({ ...span, radius: 0 })), MOVED],
  ] satisfies [string, readonly AutoMovieArchetypeSpan.ISpan[], IAutoMovieModelPart[]][])
    assertArchetypeRefused(laySpanArchetype("line-graph", lines, [...current], []), { domain: "archetype" }, name);
  assert.equal(JSON.stringify(MOVED), parts);
  assert.equal(JSON.stringify(SOURCE.spans), spans);
});

/**
 * The two axis endpoints of a laid cylinder, from its own geometry and TRS.
 */
function ends(parts: readonly IAutoMovieModelPart[], id: string): readonly [IAutoMovieVector3, IAutoMovieVector3] {
  const part: IAutoMovieModelPart = parts.find((candidate) => candidate.id === id)!;
  assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" && part.transform);
  const half: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, {
    x: 0,
    y: part.geometry.shape.height / 2,
    z: 0,
  });
  return [
    AutoMovieEngineVector3.subtract(part.transform.translation, half),
    AutoMovieEngineVector3.add(part.transform.translation, half),
  ];
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
