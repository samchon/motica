import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { chainPoint } from "./chainPoint";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { section } from "./section";
import { valued } from "./valued";

const E: number = Math.SQRT2 - 1;

describe("chainPoint", () => {
  test("reads the arc point of a zero-touch chain on the circle", () => {
    const read: ReturnType<typeof chainPoint> = chainPoint(
      requireGeometryValue(section(
        requireGeometryValue(
          valued({
            extents: [5, 5, 5, 5],
            shoulders: [E, E, E, E],
            touch: [0, 0, 0, 0],
          }),
        ),
      )),
    );
    for (const phi of [0, 1.2, 2.9, 4.7]) {
      const [x, z] = requireGeometryValue(read(phi));
      assert.ok(Math.abs(x - 5 * Math.cos(phi)) < 1e-9, `${phi}`);
      assert.ok(Math.abs(z - 5 * Math.sin(phi)) < 1e-9, `${phi}`);
    }
  });
});
