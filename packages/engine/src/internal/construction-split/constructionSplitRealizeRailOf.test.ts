import type {
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionSkinCut,
  IAutoMovieConstructionSplit,
  IAutoMovieLoftChain,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineConstruction } from "../../geometry/AutoMovieEngineConstruction";
import { AutoMovieEngineSolidChain } from "../../geometry/AutoMovieEngineSolidChain";
import { ConstructionNativeContinuation } from "../test/engine/construction/ConstructionNativeContinuation";
import { ConstructionSplitFan } from "../test/engine/construction/ConstructionSplitFan";
import { ConstructionSplitSeam } from "../test/engine/construction/ConstructionSplitSeam";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import { constructionSplitRealizeRailOf } from "./constructionSplitRealizeRailOf";

describe("constructionSplitRealizeRailOf", (): void => {
  const chain: IAutoMovieLoftChain = ConstructionNativeContinuation.chain(
    ConstructionNativeContinuation.source("arm", 64, 16, 0, 1, 100),
  );
  const face: IConstructionSplitRealizeFace = {
    index: 3,
    chain,
    surface: requireGeometryValue(AutoMovieEngineSolidChain.surface(chain)),
    into: 1,
    kind: "start",
    domain: [0, 100],
    read: null,
  };
  function child(
    rail: number,
    cut?: IAutoMovieConstructionSplit.ICut,
  ): IAutoMovieConstructionSplit.IChild {
    return {
      band: "arm-band",
      part: { type: "source", name: "arm", source: "arm" },
      partFace: "arm",
      partEnd: "bottom",
      rail,
      ...(cut === undefined ? {} : { cut }),
    };
  }
  function derived(minimum: number, maximum: number): IAutoMovieConstructionSkinCut.ICut {
    return {
      reach: { minimum, maximum },
      at(psi: number): ReturnType<IAutoMovieConstructionSkinCut.ICut["at"]> {
        return { success: true, value: { station: minimum + psi, first: 1, second: 0 } };
      },
    };
  }
  function refused(
    result: ReturnType<typeof constructionSplitRealizeRailOf>,
    path: string,
    value: unknown,
    reason: string,
  ): void {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]!.domain, "geometry");
    assert.equal(result.errors[0]!.kind, "construction");
    assert.equal(result.errors[0]!.severity, "error");
    assert.equal(result.errors[0]!.path, path);
    assert.deepEqual(result.errors[0]!.value, value);
    assert.equal(result.errors[0]!.reason, reason);
  }

  test("stands a rail without a cut at the end's station plus the rail, in mm", (): void => {
    const made: ReturnType<typeof constructionSplitRealizeRailOf> =
      constructionSplitRealizeRailOf(child(0.02), face, undefined, null, 8);
    assert.ok(made.success);
    assert.equal(made.value.station, 20);
    assert.deepEqual(made.value.at(1.5), { success: true, value: 20 });
    assert.equal(made.value.cut, undefined);
  });

  test("refuses a rail station outside the face's domain", (): void => {
    refused(
      constructionSplitRealizeRailOf(child(0), face, undefined, null, 8),
      "$input.child.rail", 0,
      "the child face arm's rail at station 0 mm lies outside its domain [0, 100] mm",
    );
  });

  test("reads the composed end's cut at its middle station", (): void => {
    const cut: IAutoMovieConstructionSkinCut.ICut = derived(10, 30);
    const made: ReturnType<typeof constructionSplitRealizeRailOf> =
      constructionSplitRealizeRailOf(child(0.02), face, cut, null, 8);
    assert.ok(made.success);
    assert.equal(made.value.station, 20);
    assert.deepEqual(made.value.at(2), { success: true, value: 12 });
    assert.equal(made.value.cut, cut);
  });

  test("refuses a cut that leaves the face's domain", (): void => {
    const cut: IAutoMovieConstructionSkinCut.ICut = derived(10, 100);
    refused(
      constructionSplitRealizeRailOf(child(0.02), face, cut, null, 8),
      "$input.cut.reach", cut.reach,
      "the child face arm's rail at stations 10 to 100 mm leaves its domain [0, 100] mm",
    );
  });

  test("refuses an own cut without a frame to stand in", (): void => {
    const cut: IAutoMovieConstructionSplit.ICut = {
      frame: "host",
      planes: [{ point: [0, 0, 0], normal: [0, 1, 0] }],
    };
    refused(
      constructionSplitRealizeRailOf(child(0.02, cut), face, undefined, null, 8),
      "$input.child.cut.frame", "host",
      "the child face arm's cut has no frame to stand in",
    );
  });

  for (const kind of ["pair", "fan"] as const)
    test(`a refused ${kind} rail keeps the source finding and rolls back every child`, (): void => {
      const root: IAutoMovieConstructionSplit = kind === "pair"
        ? ConstructionSplitSeam.split(ConstructionSplitSeam.profile())
        : ConstructionSplitFan.split({ outer: ConstructionSplitFan.OUTER });
      root.children[0] = { ...root.children[0], rail: 1 };
      const realized: IAutoMovieConstructionRealization.IWithoutSkin =
        AutoMovieEngineConstruction.realize({ name: "split", root }, { skin: false, chord: 0.01 });
      assert.equal(realized.body.faces.length, 1);
      assert.equal(realized.body.faces[0]!.chain, "trunk");
      assert.equal(realized.diagnostics.length, 1);
      const diagnostic: typeof realized.diagnostics[number] = realized.diagnostics[0]!;
      assert.equal(diagnostic.node, root.name);
      assert.equal(diagnostic.contract, "split");
      assert.match(diagnostic.detail, /rail at station .* outside its domain/);
      assert.equal(diagnostic.findings?.length, 1);
      assert.equal(diagnostic.findings?.[0]!.path, "$input.child.rail");
      assert.equal(diagnostic.findings?.[0]!.value, 1);
      assert.equal(diagnostic.findings?.[0]!.reason, diagnostic.detail);
    });
});
