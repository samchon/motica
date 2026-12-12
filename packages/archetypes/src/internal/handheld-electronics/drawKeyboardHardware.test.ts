import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { drawKeyboardHardware } from "./drawKeyboardHardware";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** ISO and ANSI key pitch, 19.05 mm, and the 10 mm field margin. */
const PITCH: number = 0.01905;
const MARGIN: number = 0.01;

describe("drawKeyboardHardware", (): void => {
  test("builds Apple's Magic Keyboard with Touch ID whole: 418.7 by 10.9 by 114.9 mm of 0.369 kg", (): void => {
    const { builder, d } = requireArchetypeFixture(drawKeyboardHardware<never>("keyboard", { model: "touchId" }, 9));
    assert.deepEqual(d, { width: 0.4187, depth: 0.1149, height: 0.0109, mass: 0.369 });
    const keyboard = builder.build(d.mass);
    for (const [axis, size] of [
      ["x", 0.4187],
      ["y", 0.0109],
      ["z", 0.1149],
    ] satisfies ["x" | "y" | "z", number][])
      assert.ok(Math.abs(archetypeExtent(keyboard, axis).size - size) <= 1e-12, axis);
  });

  test("lays five key rows back from the front margin, the home row centred in the third", (): void => {
    for (const model of ["numericKeypad", "touchId"] satisfies ("numericKeypad" | "touchId")[]) {
      const { builder, d } = requireArchetypeFixture(drawKeyboardHardware<never>("keyboard", { model }, 2));
      const keyboard = builder.build(d.mass);
      const x = archetypeExtent(keyboard, "x");
      const y = archetypeExtent(keyboard, "y");
      const z = archetypeExtent(keyboard, "z");
      const keys = keyboard.affordance("keys");
      assert.ok(Math.abs(keys.frame.translation.y - y.high) <= 1e-12, "keys on the top face");
      assert.ok(Math.abs(keys.frame.translation.z + 2.5 * PITCH - (z.high - MARGIN)) <= 1e-12, "front row at the margin");
      assert.ok(Math.abs((keys.depth ?? 0) - 5 * PITCH) <= 1e-12);
      assert.ok(Math.abs((keys.width ?? 0) - (x.size - 2 * MARGIN)) <= 1e-12);

      const home = keyboard.affordance("homeRow");
      assert.ok(Math.abs(home.frame.translation.z - (z.high - MARGIN - 2.5 * PITCH)) <= 1e-12);
      assert.ok(Math.abs((home.width ?? 0) - 10 * PITCH) <= 1e-12);
      assert.ok(Math.abs((home.depth ?? 0) - PITCH) <= 1e-12);
    }
  });
});
