import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGeometry } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeNecklace } from "../../props/AutoMovieArchetypeNecklace";
import { createNecklaceArchetype } from "./createNecklaceArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

/** The loop's half-axes, read back from the opening and the thread its holds pinch. */
function loop(necklace: AutoMovieArchetype<string, string>): { a: number; b: number; thread: number } {
  const thread: number = (necklace.affordance("holdLeft").aperture ?? 0) / 2;
  const opening = necklace.affordance("opening");
  return { a: (opening.height ?? 0) / 2 + thread, b: (opening.width ?? 0) / 2 + thread, thread };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(vclose(actual, expected, 1e-9), `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`);
}

describe("createNecklaceArchetype", (): void => {
  test("lays an ellipse whose breadth is the drawn breadth and whose Ramanujan perimeter is the drawn length", (): void => {
    for (const length of [26 * INCH, 28 * INCH, 30 * INCH]) {
      const necklace = requireArchetypeFixture(createNecklaceArchetype({ kind: "chain", length }, 1));
      const { a, b } = loop(necklace);
      assert.equal(a > b, length > 2 * Math.PI * b, "deeper than wide exactly when longer than the breadth's circle");
      assert.ok(Math.abs(AutoMovieEngineGeometry.ellipsePerimeterRamanujan1(a, b) - length) <= 1e-9);
    }
    for (const seed of [0, 1, 2]) {
      const { a, b } = loop(requireArchetypeFixture(createNecklaceArchetype({ kind: "ribbon" }, seed)));
      assert.ok(a > 0 && b > 0);
    }
  });

  test("wears the back at the origin and holds the chain at its clasp, 35 degrees round from the back", (): void => {
    const necklace = requireArchetypeFixture(createNecklaceArchetype({ kind: "chain" }, 2));
    const { a, b } = loop(necklace);
    near(necklace.affordance("wear").frame.translation, { x: 0, y: 0, z: 0 });
    const angle: number = (35 * Math.PI) / 180;
    near(necklace.affordance("holdLeft").frame.translation, { x: b * Math.sin(angle), y: 0, z: a * (1 - Math.cos(angle)) });
    near(necklace.affordance("holdRight").frame.translation, { x: -b * Math.sin(angle), y: 0, z: a * (1 - Math.cos(angle)) });
    assert.ok(necklace.affordance("front").frame.translation.z > 2 * a, "the pendant hangs past the loop's front");
  });

  test("restores an archived chain shorter than its breadth's circle as a shallow, wide loop", (): void => {
    const saved: AutoMovieArchetypeNecklace.IParams = JSON.parse('{"kind":"chain","id":"archive-chain","length":0.6604,"breadth":0.22}');
    const chain = requireArchetypeFixture(createNecklaceArchetype(saved));
    assert.equal(chain.id, "archive-chain");
    assert.equal(chain.dimensions.breadth, 0.22);
    assert.equal(chain.dimensions.length, 0.6604);
    const opening = chain.affordance("opening");
    assert.ok(opening.width! > opening.height!);
  });

  test("facets the loop into 24 straight segments that shorten its perimeter by under 0.4 percent", (): void => {
    const necklaces = [
      requireArchetypeFixture(createNecklaceArchetype({})),
      requireArchetypeFixture(createNecklaceArchetype({}, 31)),
      requireArchetypeFixture(createNecklaceArchetype({ kind: "ribbon" })),
      requireArchetypeFixture(createNecklaceArchetype({ kind: "chain", length: 0.6604, breadth: 0.22 })),
    ];
    for (const length of [0.6604, 0.762]) for (const breadth of [0.2, 0.22]) necklaces.push(requireArchetypeFixture(createNecklaceArchetype({ length, breadth })));
    for (const necklace of necklaces) {
      const segments = necklace.parts.filter(({ id }) => id.startsWith("loop"));
      assert.equal(segments.length, 24);
      const chords: number = segments.reduce((sum, { geometry }): number => {
        assert.ok(geometry.type === "primitive" && geometry.shape.type === "cylinder");
        return sum + geometry.shape.height;
      }, 0);
      const reduction: number = (necklace.dimensions.length! - chords) / necklace.dimensions.length!;
      assert.ok(reduction > 0 && reduction < 0.004, `${reduction}`);
    }
  });
});
