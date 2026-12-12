import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeProps } from "../../core/IAutoMovieArchetypeProps";
import { ofConvexCellArchetype } from "../path-clearance/ofConvexCellArchetype";
import { reposeArchetype } from "./reposeArchetype";

type Props = IAutoMovieArchetypeProps<"pivot" | "tread", never, null>;

/** A carrier at (0, 0, 1) and an identical decoy, a tread site on the carrier. */
function rest(): Props {
  const at: IAutoMovieTransform = AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 1 });
  const part = (id: string): IAutoMovieModelPart => ({
    id,
    name: null,
    geometry: { type: "primitive", shape: { type: "box", width: 0.2, height: 0.01, depth: 0.05 } },
    material: "steel",
    attachedBone: null,
    transform: at,
  });
  const affordances: (IAutoMovieAffordance & { id: "pivot" | "tread" })[] = [
    { id: "pivot", kind: "hinge", frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }), extent: null, travel: 90 },
    {
      id: "tread",
      kind: "stirrup",
      materialPart: "carrier",
      frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 1.025 }),
      extent: null,
    },
  ];
  return { archetype: "fixture", parts: [part("carrier"), part("decoy")], affordances } as Props;
}

function near(actual: IAutoMovieTransform["translation"], expected: IAutoMovieTransform["translation"]): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

describe("reposeArchetype", (): void => {
  test("carries a material site by its own part's rigid motion, not a neighbour's", (): void => {
    const before: Props = rest();
    // The carrier turned a quarter turn about +Y and moved to (2, 1, -3); the decoy stays.
    const turn: IAutoMovieTransform["rotation"] = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    const parts: IAutoMovieModelPart[] = before.parts.map((part) =>
      part.id === "carrier"
        ? { ...part, transform: { translation: { x: 2, y: 1, z: -3 }, rotation: turn, scale: { x: 1, y: 1, z: 1 } } }
        : part,
    );
    const after: Props = reposeArchetype(before, parts);
    // The tread's offset (0, 0, 0.025) from the carrier, turned about +Y, is (0.025, 0, 0).
    const tread = after.affordances.find((contact) => contact.id === "tread")!;
    near(tread.frame.translation, { x: 2.025, y: 1, z: -3 });
    const { x, y, z, w } = tread.frame.rotation;
    assert.ok(Math.hypot(x - turn.x, y - turn.y, z - turn.z, w - turn.w) <= 1e-12);
    // A contact without a material part keeps its rest frame; the rest is unchanged.
    assert.equal(after.affordances[0], before.affordances[0]);
    near(before.affordances[1]!.frame.translation, { x: 0, y: 0, z: 1.025 });
  });

  test("returns the rest contacts themselves when none names a material part", (): void => {
    const before: Props = rest();
    before.affordances = [before.affordances[0]!];
    assert.equal(reposeArchetype(before, before.parts).affordances, before.affordances);
  });

  test("binds supplied frames by index and refuses a map of any other length", (): void => {
    const before: Props = rest();
    const frames: IAutoMovieTransform[] = [
      AutoMovieArchetypeFrame.upright({ x: 5, y: 0, z: 0 }),
      AutoMovieArchetypeFrame.upright({ x: 0, y: 5, z: 0 }),
    ];
    const after: Props = reposeArchetype(before, before.parts, frames);
    assert.deepEqual(
      after.affordances.map((contact) => [contact.id, contact.kind, contact.frame]),
      [
        ["pivot", "hinge", frames[0]],
        ["tread", "stirrup", frames[1]],
      ],
    );
    assert.throws(() => reposeArchetype(before, before.parts, frames.slice(1)), RangeError);
  });

  test("refuses a material site whose part is missing from the pose", (): void => {
    const before: Props = rest();
    assert.throws(
      () => reposeArchetype(before, before.parts.filter((part) => part.id !== "carrier")),
      RangeError,
    );
  });

  test("keeps the rest record and convex cells", (): void => {
    const before: Props = rest();
    const cell = (side: number): AutoMovieArchetypeConvexCell.ICell =>
      ofConvexCellArchetype([
        { x: 0, y: 0, z: 0 },
        { x: side, y: 0, z: 0 },
        { x: 0, y: side, z: 0 },
        { x: 0, y: 0, z: side },
      ]);
    before.cells = new Map([
      ["decoy", cell(0.1)],
      ["carrier", cell(0.2)],
    ]);
    before.record = { kind: "rest" } as unknown as NonNullable<Props["record"]>;
    const after: Props = reposeArchetype(before, before.parts);
    assert.equal(after.record, before.record);
    assert.equal(after.cells, before.cells);
  });
});
