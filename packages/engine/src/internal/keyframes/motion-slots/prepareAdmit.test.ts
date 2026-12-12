import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionSlot } from "@automovie/interface";

import { prepareAdmit } from "./prepareAdmit";

function claim(
  entity: string,
  site: string,
  role: IAutoMovieMotionSlot.Role,
  start: number,
  end: number,
): IAutoMovieMotionSlot.IClaim {
  return { entity, site, role, holder: { entity: "ann" }, start, end };
}

describe("prepareAdmit", () => {
  const admit = prepareAdmit([
    { entity: "bench", slot: { site: "seat", roles: ["seat"], capacity: 1, load: 1 } },
    { entity: "bench", slot: { site: "back", roles: ["back", "lean"], capacity: 2, load: 1 } },
  ]);

  test("admits claims within every slot's capacity", () => {
    assert.deepEqual(
      admit([
        claim("bench", "seat", "seat", 0, 1),
        claim("bench", "back", "lean", 0, 2),
        claim("bench", "seat", "seat", 1, 2),
        claim("bench", "back", "back", 1, 3),
      ]),
      { success: true, value: null },
    );
  });

  test("refuses an undeclared slot and a role the slot does not take", () => {
    for (const refused of [
      claim("chair", "seat", "seat", 0, 1),
      claim("bench", "arm", "grip", 0, 1),
      claim("bench", "seat", "lean", 0, 1),
    ]) {
      const result = admit([claim("bench", "seat", "seat", 0, 1), refused]);
      assert.ok(!result.success && result.errors[0]?.cause === "role");
      assert.equal(result.errors[0]?.claim, refused);
    }
  });

  test("returns all refusals in slot declaration order", () => {
    const backs = [0, 1, 2].map((index) => claim("bench", "back", "back", index / 4, 1));
    const seats = [0, 1].map((index) => claim("bench", "seat", "seat", index / 4, 1));
    const result = admit([...backs, ...seats]);
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ cause, conflicts }) => ({ cause, conflicts })), [
      { cause: "capacity", conflicts: seats },
      { cause: "capacity", conflicts: backs },
    ]);
    const backOnly = admit(backs);
    assert.ok(!backOnly.success && backOnly.errors[0]?.cause === "capacity");
    assert.deepEqual(backOnly.errors[0]?.conflicts, backs);
  });
});
