import type { IAutoMovieLoftViewRead } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { point } from "./point";

const ELLIPSE: number = Math.SQRT2 - 1;
const input: IAutoMovieLoftViewRead.IValues = {
  extents: [2, 2, 2, 2],
  shoulders: [ELLIPSE, ELLIPSE, ELLIPSE, ELLIPSE],
};

describe("native section point", (): void => {
  for (const { name, touch } of [
    { name: "four-quarter section", touch: undefined },
    { name: "chain with zero touch offsets", touch: [0, 0, 0, 0] },
  ])
    test(`reads the circle of equal extents from a ${name}`, (): void => {
      const read: ReturnType<typeof point> = point({
        extents: [3, 3, 3, 3],
        shoulders: input.shoulders,
        ...(touch === undefined ? {} : { touch }),
      });
      for (const phi of [0.1, 1.7, 3.3, 4.9]) {
        const [x, z] = requireLoftSample(read, phi);
        assert.ok(Math.abs(x - 3 * Math.cos(phi)) < 1e-9, `${phi}`);
        assert.ok(Math.abs(z - 3 * Math.sin(phi)) < 1e-9, `${phi}`);
      }
    });

  test("keeps a numeric refusal distinct from a source exception", (): void => {
    const refused: ReturnType<typeof point> = point({ ...input, extents: [0, 0, 0, 0] });
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.kind, "surface");

    const cause: Error = new Error("source failed");
    const unreadable: IAutoMovieLoftViewRead.IValues = {
      get extents(): number[] { throw cause; },
      shoulders: input.shoulders,
    };
    assert.throws(() => point(unreadable), (error: unknown): boolean => error === cause);
  });
});
