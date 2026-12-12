import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { EQUINE_HOBBLE_CUFF } from "./EQUINE_HOBBLE_CUFF";
import { createHobble } from "./createHobble";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createHobble", (): void => {
  const cannon: number = 0.03;

  test("closes a cuff round each cannon at either end of the strap", (): void => {
    const hobble = requireArchetypeFixture(createHobble(cannon, { strap: 0.4 }));
    const cuff = (id: string): IAutoMovieModelPart | undefined => hobble.parts.find((part: IAutoMovieModelPart): boolean => part.id === id);
    const left = cuff("leftCuff");
    const right = cuff("rightCuff");
    assert.ok(left !== undefined && left.transform !== null);
    assert.ok(right !== undefined && right.transform !== null);
    assert.ok(Math.abs(left.transform.translation.x - 0.2) <= 1e-12);
    assert.ok(Math.abs(right.transform.translation.x + 0.2) <= 1e-12);
    assert.ok(hobble.parts.some((part: IAutoMovieModelPart): boolean => part.id === "strap"));
  });

  test("builds the same hobble from the same parameters", (): void => {
    const first = requireArchetypeFixture(createHobble(cannon, { strap: 0.4 }));
    const second = requireArchetypeFixture(createHobble(cannon, { strap: 0.4 }));
    assert.equal(JSON.stringify(first), JSON.stringify(second));
  });

  test("refuses a cannon or strap that is not positive, and a strap no longer than its two cuffs", (): void => {
    const invalid = createHobble(0, { strap: 0 });
    assert.equal(invalid.success, false);
    assert.equal(invalid.value, null);
    assert.deepEqual(invalid.errors.map(({ path }) => path), ["$input.cannon", "$input.strap"]);
    const minimum = 2 * (cannon + EQUINE_HOBBLE_CUFF.thickness);
    assertArchetypeRefused(createHobble(cannon, { strap: minimum }), {
      axis: "strap",
      feasible: { kind: "range", minimum, maximum: null, open: "minimum", unit: "m" },
    });
    assert.equal(createHobble(cannon, { strap: minimum + 0.01 }).success, true);
  });
});
