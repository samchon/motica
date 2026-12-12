import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { throwsError } from "@automovie/config";
import { AutoMovieEngineViewParameter } from "../index";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieGeometryError,
} from "@automovie/interface";


describe("view parameters", () => {
  test("converts root phases in both directions and owns derivatives at the pole", (): void => {
    type P = IAutoMovieConstructionOutlineParameter;

    const V = AutoMovieEngineViewParameter;
    const up: P = { type: "root", pole: 10, end: "bottom" };
    const down: P = { type: "root", pole: 10, end: "top" };

    function near(a: number, b: number, e: number = 1e-12): boolean {
      return Math.abs(a - b) <= e;
    }

    assert(
      near(V.at(up, 14), 2) &&
        near(V.at(down, 6), -2) &&
        near(V.station(up, 2), 14) &&
        near(V.station(down, -2), 6),
      "root",
    );
    assert(
      throwsError(() => V.at(up, 9), "past the bottom root pole 10") &&
        V.at(up, 10 - 1e-14) === 0,
      "root edges",
    );
    const rj = V.jet(up, 14)!;
    assert(near(rj[0], 0.25) && near(rj[1], -1 / 32), "root jet");
    assert.deepStrictEqual(V.inverseJet(up, 14), [4, 2], "root inverse");
    assert.deepStrictEqual(V.jet(up, 10), null, "root pole");
  });

  test("reads an angle map and its inverse derivatives and distinguishes its tolerant endpoints", (): void => {
    type P = IAutoMovieConstructionOutlineParameter;

    const V = AutoMovieEngineViewParameter;
    const up: P = { type: "root", pole: 10, end: "bottom" };

    const angle: P = { type: "angle", bottom: 0, top: 4 };

    function near(a: number, b: number, e: number = 1e-12): boolean {
      return Math.abs(a - b) <= e;
    }

    const readings: number[] = [
      0,
      Math.PI / 3,
      Math.PI / 2,
      (2 * Math.PI) / 3,
      Math.PI,
    ];
    assert(
      readings.every(
        (x: number, s: number): boolean =>
          near(V.at(angle, s), x) && near(V.station(angle, x), s, 1e-12),
      ),
      "angle",
    );
    assert(
      throwsError(() => V.at(angle, -1), "outside the angle parameter [0, 4]") &&
        throwsError(() => V.at(angle, 5), "outside the angle parameter [0, 4]"),
      "angle outside",
    );
    const aj = V.jet(angle, 1)!;
    assert(
      near(aj[0], 1 / Math.sqrt(3)) && near(aj[1], -1 / Math.sqrt(27)),
      "angle jet",
    );
    const ai = V.inverseJet(angle, 1)!;
    assert(near(ai[0], Math.sqrt(3)) && near(ai[1], 1), "angle inverse");

    assert.deepStrictEqual(
      [
        V.contains(angle, 0),
        V.contains(angle, 4),
        V.contains(angle, -0.01),
        V.contains(angle, -0.1),
        V.contains(up, 9.99),
        V.contains(up, 9.9),
        V.contains(undefined, -5),
      ],
      [true, true, true, false, true, false, true],
      "contains",
    );
    assert.deepStrictEqual(
      [V.at(angle, -0.01), V.at(up, 9.99)],
      [0, 0],
      "tolerated end",
    );
    const copied: IAutoMovieResult<P | undefined, IAutoMovieGeometryError, null> = V.prepare(angle);
    assert(
      copied.success &&
        copied.value !== angle &&
        JSON.stringify(copied.value) === JSON.stringify(angle),
      "prepare",
    );
    const invalid: P = { type: "angle", bottom: 4, top: 4 };
    const refused = V.prepare(invalid);
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.domain, "geometry");
    assert.equal(refused.errors[0]?.kind, "measurement");
    assert.equal(refused.errors[0]?.path, "$input.parameter");
    assert.deepStrictEqual(refused.errors[0]?.value, invalid);
    assert.equal(refused.errors[0]?.reason, "angle parameter needs increasing endpoints and a representable span");
  });

  test("transfers endpoint and interior jets across domains with an independent finite difference", (): void => {
    type P = IAutoMovieConstructionOutlineParameter;

    const V = AutoMovieEngineViewParameter;

    const angle: P = { type: "angle", bottom: 0, top: 4 };
    const shifted: P = { type: "angle", bottom: 1, top: 5 };
    function near(a: number, b: number, e: number = 1e-12): boolean {
      return Math.abs(a - b) <= e;
    }

    const special = V.transferJet(
      { type: "root", pole: 0, end: "bottom" },
      angle,
      1,
    )!;
    assert(
      near(special[0], Math.sqrt(3) / 2) && near(special[1], -0.25),
      "shared endpoint",
    );
    const transfer = V.transferJet(angle, shifted, 2.5)!;
    function x(y: number): number {
      return V.at(angle, V.station(shifted, y));
    }
    const y0: number = V.at(shifted, 2.5);
    const h: number = 1e-4;
    assert(
      near((x(y0 + h) - x(y0 - h)) / (2 * h), transfer[0], 1e-6) &&
        near((x(y0 + h) - 2 * x(y0) + x(y0 - h)) / (h * h), transfer[1], 1e-5),
      "chain rule",
    );
    assert.deepStrictEqual(V.transferJet(angle, { ...angle }, 2), [1, 0], "same");
    assert.deepStrictEqual(V.transferJet(angle, shifted, 0.5), null, "outside");
  });
});
