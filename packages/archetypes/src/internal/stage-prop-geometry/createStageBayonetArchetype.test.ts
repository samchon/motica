import assert from "node:assert/strict";
import { test } from "vitest";
import { createLongGunArchetype } from "../stage-mechanisms/createLongGunArchetype";
import { createStageBayonetArchetype } from "./createStageBayonetArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const MUSKET = requireArchetypeFixture(createLongGunArchetype({ kind: "musket", id: "musket" }));

function barrel(): number {
  const part = MUSKET.parts.find((candidate): boolean => candidate.id === "barrel");
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type === "box" || part.geometry.shape.type === "plane" || part.geometry.shape.type === "sphere") assert.fail("barrel");
  return part.geometry.shape.radius;
}

test("bores the socket half a millimetre clear of the musket's barrel", (): void => {
  const bore: number | undefined = requireArchetypeFixture(createStageBayonetArchetype({ gun: MUSKET })).dimensions.bore;
  assert.ok(bore !== undefined);
  assert.ok(Math.abs(bore - 2 * (barrel() + 0.0005)) <= 1e-15);
});

test("stands the four socket slabs' inner faces on the bore round the socket's axis", (): void => {
  const bayonet = requireArchetypeFixture(createStageBayonetArchetype({ gun: MUSKET }));
  const bore: number = (bayonet.dimensions.bore ?? Number.NaN) / 2;
  const axis = bayonet.affordance("socket").frame.translation;
  for (const [side, along] of [["left", "x"], ["right", "x"], ["upper", "z"], ["lower", "z"]] satisfies [string, "x" | "z"][]) {
    const slab = bayonet.parts.find((part): boolean => part.id === `socket-${side}`);
    if (slab?.geometry.type !== "primitive" || slab.geometry.shape.type !== "box" || slab.transform === null) assert.fail(side);
    const thickness: number = along === "x" ? slab.geometry.shape.width : slab.geometry.shape.depth;
    assert.ok(Math.abs(Math.abs(slab.transform.translation[along] - axis[along]) - thickness / 2 - bore) <= 1e-15, side);
  }
});

test("refuses a gun other than a separate musket", (): void => {
  for (const params of [{ gun: requireArchetypeFixture(createLongGunArchetype({ kind: "rifle", id: "rifle" })) }, { gun: MUSKET, id: "musket" }])
    assertArchetypeRefused(createStageBayonetArchetype(params), { axis: "gun" });
});
