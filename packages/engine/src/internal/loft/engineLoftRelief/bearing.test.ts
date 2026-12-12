import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftRelief } from "@automovie/interface";

import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue as admitted } from "../../test/engine/geometry/requireGeometryValue";
import { bearing } from "./bearing";

const relief: IAutoMovieLoftRelief = {
  name: "ridge",
  stations: { start: 10, end: 30 },
  phases: { start: 0, end: 1 },
  axis: [1, 0, 0],
  turn: [0, 0, 1],
  rows: 4,
  columns: 4,
  heights: new Array<number>(16).fill(0),
};

function close(actual: readonly number[], expected: readonly number[]): void {
  actual.forEach((value: number, index: number): void =>
    assert.ok(Math.abs(value - expected[index]!) <= 1e-12, `${index}: ${value}`),
  );
}

describe("bearing", () => {
  test("turns the axis by a constant field angle with vanishing partials", () => {
    // A constant net reproduces its value; cubic B-splines partition unity.
    const angle: number = 0.3;
    const { direction: e, ...partials } = admitted(bearing(
      { ...relief, bearing: { turn: new Array<number>(16).fill(angle) } },
      20,
      0.5,
    ));
    close(e!, [Math.cos(angle), 0, Math.sin(angle)]);
    for (const partial of Object.values(partials)) close(partial, [0, 0, 0]);
  });

  test("tilts a constant field toward the axis-by-turn binormal", () => {
    // c = a × b = [1, 0, 0] × [0, 0, 1] = [0, -1, 0].
    const tilt: number = 0.4;
    const { direction: e } = admitted(bearing(
      {
        ...relief,
        bearing: { turn: new Array<number>(16).fill(0), tilt: new Array<number>(16).fill(tilt) },
      },
      20,
      0.5,
    ));
    close(e!, [Math.cos(tilt), -Math.sin(tilt), 0]);
  });

  test("refuses a field without its turn direction or with misfit nets", () => {
    const declared: IAutoMovieLoftRelief.IBearing = { turn: new Array<number>(16).fill(0) };
    const unturned: IAutoMovieLoftRelief = {
      name: relief.name,
      stations: relief.stations,
      phases: relief.phases,
      axis: relief.axis,
      rows: relief.rows,
      columns: relief.columns,
      heights: relief.heights,
      bearing: declared,
    };
    assert.match(readGeometryRefusal(bearing(unturned, 20, 0.5)), /needs its turn direction/);
    assert.match(
      readGeometryRefusal(bearing({ ...relief, bearing: { turn: [0] } }, 20, 0.5)),
      /nets hold 16 values each/,
    );
    assert.match(
      readGeometryRefusal(bearing({ ...relief, bearing: { ...declared, tilt: [0, 0] } }, 20, 0.5)),
      /nets hold 16 values each/,
    );
  });
});
