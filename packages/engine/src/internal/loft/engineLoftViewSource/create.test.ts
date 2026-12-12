import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftViewSource, IAutoMovieViewOutline, IAutoMovieViewPart } from "@automovie/interface";

import { create } from "./create";

const outline = (values: number[], stations: number[] = [0, 1, 2]): IAutoMovieViewPart.IOutline => ({
  knots: stations.map((station: number, i: number): IAutoMovieViewPart.IKnot => ({ site: `k${i}`, station, value: values[i]! })),
});
const flat = (v: number): IAutoMovieViewPart.IOutline => outline([v, v, v]);
const part = (extra: Partial<IAutoMovieLoftViewSource.IInput> = {}): IAutoMovieLoftViewSource.IInput => ({
  stations: [0, 1, 2],
  front: { positive: outline([2, 2.5, 3]), negative: outline([-1, -1.5, -2]) },
  side: { positive: flat(3), negative: flat(-5) },
  fullness: { kind: "shoulder", shoulder: flat(0.4) },
  ...extra,
});
const ys = (outlines: readonly IAutoMovieViewOutline.IOutline[] | null | undefined): number[][] | undefined =>
  outlines?.map((o: IAutoMovieViewOutline.IOutline): number[] => [...o.spline.ys]);
const source = (input: IAutoMovieLoftViewSource.IInput): IAutoMovieLoftViewSource.ISource => {
  const out: IAutoMovieLoftViewSource.IResult | null = create(input);
  if (out === null || !out.success) throw new Error(JSON.stringify(out?.errors));
  assert.deepEqual(out.warnings ?? [], []);
  return out.value;
};
const split = (): IAutoMovieViewPart.ISplit => ({ u: flat(1), v: flat(1), angle: flat(0.5), shoulder: flat(0.4) });

describe("create", () => {
  test("prepares no source for a girth part", () => {
    assert.equal(create(part({ fullness: { kind: "girth", girth: flat(10) } })), null);
  });

  test("refuses a part without an increasing station interval", () => {
    for (const stations of [[], [1], [1, 1]]) {
      const out = create(part({ stations }));
      assert.ok(out !== null && !out.success);
      assert.equal(out.value, null);
      assert.equal(out.errors[0]?.contract, "outline");
      assert.equal(out.errors[0]?.path, "$input.stations");
      assert.deepEqual(out.errors[0]?.value, stations);
      assert.equal(out.errors[0]?.reason, "The view source has no increasing declared station interval.");
    }
  });

  test("orders the extents lateral, ahead, medial, behind over the declared domain", () => {
    const made: IAutoMovieLoftViewSource.ISource = source(part());
    assert.equal(made.kind, "view");
    assert.deepEqual(ys(made.extents), [
      [2, 2.5, 3],
      [3, 3, 3],
      [-1, -1.5, -2],
      [-5, -5, -5],
    ]);
    assert.deepEqual(made.domain, [0, 2]);
    assert.deepEqual(made.caps, []);
    assert.equal(made.fullness.kind, "shoulder");
    if (made.fullness.kind !== "shoulder") return;
    assert.deepEqual([...made.fullness.owner.spline.ys], [0.4, 0.4, 0.4]);
    assert.equal(made.fullness.departures, null);
  });

  test("keeps a shoulder's quarter departures in order", () => {
    const made = source(part({ fullness: { kind: "shoulder", shoulder: flat(0.4), departures: [flat(0), flat(0.1), flat(-0.1), flat(0.05)] } }));
    assert.equal(made.fullness.kind, "shoulder");
    if (made.fullness.kind === "shoulder") assert.deepEqual(ys(made.fullness.departures), [[0, 0, 0], [0.1, 0.1, 0.1], [-0.1, -0.1, -0.1], [0.05, 0.05, 0.05]]);
  });

  test("collects every refused outline under its name and prepares no source", () => {
    const single: IAutoMovieViewPart.IOutline = outline([1], [0]);
    const out = create(part({ front: { positive: outline([2, 2.5, 3]), negative: single }, fullness: { kind: "shoulder", shoulder: single } }));
    assert.ok(out !== null && !out.success);
    assert.deepEqual(
      out.errors.map((d) => d.reason.split(":")[0]),
      ["front negative", "shoulder"],
    );
    assert.deepEqual(out.errors.map(({ path }) => path), ["$input.front.negative.knots", "$input.fullness.shoulder.knots"]);
  });

  test("caps a pole at the nearest interior knot", () => {
    const made = source(
      part({
        pole: "bottom",
        front: { positive: outline([0, 2.5, 3]), negative: outline([0, -1.5, -2]) },
        side: { positive: outline([0, 3, 3]), negative: outline([0, -5, -5]) },
      }),
    );
    assert.deepEqual(made.caps, [{ pole: 0, near: 1, span: 1 }]);
    const top = source(
      part({
        pole: "top",
        front: { positive: outline([2, 2.5, 0]), negative: outline([-1, -1.5, 0]) },
        side: { positive: outline([3, 3, 0]), negative: outline([-5, -5, 0]) },
      }),
    );
    assert.deepEqual(top.caps, [{ pole: 2, near: 1, span: 1 }]);
  });

  test("caps nothing when every declared station is a pole", () => {
    const made = source(
      part({
        stations: [0, 2],
        pole: "both",
        front: { positive: outline([0, 2.5, 0]), negative: outline([0, -1.5, 0]) },
        side: { positive: outline([0, 3, 0]), negative: outline([0, -5, 0]) },
      }),
    );
    assert.deepEqual(made.caps, []);
  });

  test("prepares a top fullness's shoulders, touch and splits", () => {
    const made = source(
      part({
        fullness: {
          kind: "top",
          shoulders: [flat(0.3), flat(0.4), flat(0.5), flat(0.6)],
          touch: [flat(0), flat(0.1), flat(0), flat(-0.1)],
          splits: [split(), split(), split(), split()],
        },
      }),
    );
    assert.equal(made.fullness.kind, "top");
    if (made.fullness.kind !== "top") return;
    assert.deepEqual(ys(made.fullness.shoulders), [[0.3, 0.3, 0.3], [0.4, 0.4, 0.4], [0.5, 0.5, 0.5], [0.6, 0.6, 0.6]]);
    assert.deepEqual(ys(made.fullness.touch), [[0, 0, 0], [0.1, 0.1, 0.1], [0, 0, 0], [-0.1, -0.1, -0.1]]);
    assert.deepEqual(
      made.fullness.splits?.map((s) => ys(s)),
      Array(4).fill([[1, 1, 1], [1, 1, 1], [0.5, 0.5, 0.5], [0.4, 0.4, 0.4]]),
    );
    assert.equal(made.fullness.pieces, null);
  });

  test("prepares a top fullness's split lists", () => {
    const made = source(part({ fullness: { kind: "top", shoulders: [flat(0.3), flat(0.4), flat(0.5), flat(0.6)], pieces: [[split()], [], [split(), split()], []] } }));
    assert.equal(made.fullness.kind, "top");
    if (made.fullness.kind !== "top") return;
    assert.deepEqual(made.fullness.pieces?.map((list) => list.length), [1, 0, 2, 0]);
    assert.equal(made.fullness.splits, null);
    assert.equal(made.fullness.touch, null);
  });

  test("refuses a top fullness declaring both splits and split lists", () => {
    const out = create(
      part({ fullness: { kind: "top", shoulders: [flat(0.3), flat(0.4), flat(0.5), flat(0.6)], splits: [split(), split(), split(), split()], pieces: [[], [], [], []] } }),
    );
    assert.ok(out !== null && !out.success);
    assert.deepEqual(out.errors.map(({ contract, reason }) => ({ contract, reason })), [
      {
        contract: "outline",
        reason: "A top fullness declares both one split per quarter and a split list per quarter; it declares one of them.",
      },
    ]);
  });

  test("refuses a top fullness whose split refuses, naming its quarter and point", () => {
    const bad: IAutoMovieViewPart.ISplit = { ...split(), angle: outline([1], [0]) };
    const out = create(part({ fullness: { kind: "top", shoulders: [flat(0.3), flat(0.4), flat(0.5), flat(0.6)], pieces: [[], [split(), bad], [], []] } }));
    assert.ok(out !== null && !out.success);
    assert.deepEqual(out.errors.map((d) => d.reason.split(":")[0]), ["quarter 1 point 1 angle"]);
  });
});
