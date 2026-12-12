import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { caseBodyHandheldDevice } from "./caseBodyHandheldDevice";
import { drawHandheldDevice } from "./drawHandheldDevice";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("drawHandheldDevice", (): void => {
  test("takes band midpoints without a seed: a phone 71.1 by 147.45 by 7.195 mm of 0.192 kg", (): void => {
    const { size } = requireArchetypeFixture(drawHandheldDevice<never>("phone", "phone", {}, undefined));
    assert.ok(Math.abs(size.width - (0.0642 + 0.078) / 2) <= 1e-12);
    assert.ok(Math.abs(size.height - (0.1315 + 0.1634) / 2) <= 1e-12);
    assert.ok(Math.abs(size.thickness - (0.00564 + 0.00875) / 2) <= 1e-12);
    assert.ok(Math.abs(size.mass - (0.135 + 0.249) / 2) <= 1e-12);
  });

  test("keeps an author's in-band value and refuses one outside the kind's band", (): void => {
    assert.equal(requireArchetypeFixture(drawHandheldDevice<never>("remote", "remote", { width: 0.04 }, 7)).size.width, 0.04);
    assertArchetypeRefused(drawHandheldDevice<never>("remote", "remote", { width: 0.05 }, 7), { axis: "width" });
  });

  test("takes a catalogue kind's whole size from the selected model, here Ricoh's GR III", (): void => {
    for (const seed of [undefined, 3]) {
      const { size } = requireArchetypeFixture(drawHandheldDevice<never>("camera", "camera", { model: "grIII" }, seed));
      assert.deepEqual(size, { width: 0.1094, height: 0.0619, thickness: 0.0332, mass: 0.257 });
    }
  });

  test("hands back a builder that builds the drawn size", (): void => {
    const { builder, size } = requireArchetypeFixture(drawHandheldDevice<never>("phone", "phone", {}, 11));
    caseBodyHandheldDevice(builder, size.width, size.height, size.thickness);
    const model = builder.build(size.mass);
    assert.ok(Math.abs(archetypeExtent(model, "y").size - size.height) <= 1e-12);
    assert.equal(model.name, "phone");
  });
});
