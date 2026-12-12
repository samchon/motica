import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoverySectionsInput,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { observeRecoverySections } from "./observeRecoverySections";

describe("observeRecoverySections", (): void => {
  test("retains fixed-plane components, frames and Hermite geometry", (): void => {
    const vertices: IAutoMovieRecoverySectionsInput["verticesMm"] = [
      [0, 0, 0],
      [3, 0, 0],
      [0, 0, 3],
      [0, 3, 0],
    ];
    const triangles: IAutoMovieRecoverySectionsInput["triangles"] = [
      [0, 3, 1],
      [0, 2, 3],
      [0, 1, 2],
      [1, 3, 2],
    ];
    const input: IAutoMovieRecoverySectionsInput = {
      name: "two-components",
      coordinatesMm: [2, 0.5, -1, 3],
      verticesMm: [
        ...vertices,
        ...vertices.map(
          (p: [number, number, number]): [number, number, number] => [
            p[0] + 10,
            p[1],
            p[2],
          ],
        ),
      ],
      triangles: [
        ...triangles,
        ...triangles.map(
          (t: [number, number, number]): [number, number, number] => [
            t[0] + 4,
            t[1] + 4,
            t[2] + 4,
          ],
        ),
      ],
      axis: [0, 2, 0],
      reference: [2, 0, 0],
      toleranceMm: 0.01,
      maxSpans: 32,
      exactCoordinateAliases: false,
      sourceOrientationSign: 1,
      cornerDegrees: 45,
    };
    const before: string = JSON.stringify(input);
    const lineage: IAutoMovieRecoverySourceLineage[] = [];
    const observed: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(input, {
      curveFormat: "hermite",
      onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
        lineage.push(record);
      },
    });
    if (
      !observed.success ||
      observed.value === null ||
      (observed.type !== "complete" && observed.type !== "partial")
    )
      throw new Error("Named tetrahedron cuts must retain observations");
    assert.equal(observed.type, "partial", "selected contact remains partial");
    assert.deepStrictEqual(
      observed.value.sections.map(
        (section: NonNullable<typeof observed.value>["sections"][number]): number =>
          section.coordinateMm,
      ),
      [...input.coordinatesMm],
      "only requested cuts in original order",
    );
    assert.deepStrictEqual(
      observed.value.sections.map(
        (section: NonNullable<typeof observed.value>["sections"][number]): number =>
          section.loops.length,
      ),
      [2, 2, 0, 0],
      "both components survive",
    );
    assert.deepStrictEqual(
      observed.value.axis,
      input.axis,
      "original nonunit axis retained",
    );
    const normal = observed.value.frame.n;
    const expectedNormal: readonly number[] = [0, 1, 0];
    assert.equal(
      normal.length === expectedNormal.length &&
        normal.every((value, at) =>
          nclose(value, expectedNormal[at], 0),
        ),
      true,
      "actual normal is normalized",
    );
    assert.deepStrictEqual(
      JSON.stringify(input),
      before,
      "source input unchanged",
    );
    assert.equal(
      observed.value.reports[3].isolatedContactsMm.length === 2,
      true,
      "two isolated apex contacts retained",
    );
    assert.equal(
      lineage
        .filter(
          (record: IAutoMovieRecoverySourceLineage): boolean =>
            record.coordinateMm === 3,
        )
        .every(
          (record: IAutoMovieRecoverySourceLineage): boolean =>
            !record.publication.success &&
            record.publication.type === "degenerate",
        ),
      true,
      "tangent lineage remains degenerate",
    );
    for (const section of observed.value.sections) {
      for (const loop of section.loops) {
        assert.equal(loop.curve.type, "cubicHermite", "Hermite basis is actual");
        assert.equal(
          loop.curve.name.startsWith("two-components."),
          true,
          "collection names every contour",
        );
        assert.equal(
          loop.curve.phaseIntervals.every((h: number): boolean => h > 0),
          true,
          "actual physical phase widths",
        );
        for (const span of loop.curve.spans)
          assert.equal(
            nclose(span.start[1], section.coordinateMm, 1e-12) &&
              nclose(span.end[1], section.coordinateMm, 1e-12),
            true,
            "section endpoints stay on requested physical plane",
          );
      }
    }
    const interiorLineage: IAutoMovieRecoverySourceLineage[] = lineage.filter(
      (record: IAutoMovieRecoverySourceLineage): boolean =>
        record.coordinateMm === 0.5,
    );
    assert.equal(interiorLineage.length, 2, "one lineage per component");
    assert.deepStrictEqual(
      [...interiorLineage[0].sourceTriangleIds].sort(
        (a: number, b: number): number => a - b,
      ),
      [0, 1, 3],
      "first component original side faces",
    );
    assert.deepStrictEqual(
      [...interiorLineage[1].sourceTriangleIds].sort(
        (a: number, b: number): number => a - b,
      ),
      [4, 5, 7],
      "second component original side faces",
    );
    const exactLineage: IAutoMovieRecoverySourceLineage[] = [];
    const singlePlane: IAutoMovieRecoverySectionsInput = {
      ...input,
      coordinatesMm: [0.5],
    };
    const curveOnly: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(singlePlane, {
      curveFormat: "hermite",
    });
    const exact: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      { ...singlePlane, includeExactSourceLineage: true },
      {
        curveFormat: "hermite",
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          exactLineage.push(record);
        },
      },
    );
    if (
      !curveOnly.success ||
      curveOnly.value === null ||
      (curveOnly.type !== "complete" && curveOnly.type !== "partial") ||
      !exact.success ||
      exact.value === null ||
      (exact.type !== "complete" && exact.type !== "partial")
    )
      throw new Error(
        "Single-plane exact lineage must retain its coefficient publication",
      );
    assert.deepStrictEqual(
      exact.value,
      curveOnly.value,
      "exact retention adds no curve or plane",
    );
    assert.deepStrictEqual(
      [...(exactLineage[0].exactSourceTriangleIds ?? [])].sort(
        (a: number, b: number): number => a - b,
      ),
      [0, 1, 3],
      "single-plane exact first component",
    );
    assert.deepStrictEqual(
      [...(exactLineage[1].exactSourceTriangleIds ?? [])].sort(
        (a: number, b: number): number => a - b,
      ),
      [4, 5, 7],
      "single-plane exact second component",
    );
    const reversed: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      { ...input, axis: [0, -2, 0], coordinatesMm: [-2, -0.5, 1, -3] },
      { curveFormat: "hermite" },
    );
    if (
      !reversed.success ||
      reversed.value === null ||
      (reversed.type !== "complete" && reversed.type !== "partial")
    )
      throw new Error("Reversed physical frame must remain supported");
    const reversedNormal = reversed.value.frame.n;
    const expectedReversedNormal: readonly number[] = [0, -1, 0];
    assert.equal(
      reversedNormal.length === expectedReversedNormal.length &&
        reversedNormal.every((value, at) =>
          nclose(value, expectedReversedNormal[at], 0),
        ),
      true,
      "reversed normal retained",
    );
    assert.deepStrictEqual(
      reversed.value.sections.map(
        (section: NonNullable<typeof reversed.value>["sections"][number]): number =>
          section.loops.length,
      ),
      [2, 2, 0, 0],
      "reversed physical planes preserve components",
    );
    const opened: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      {
        ...input,
        coordinatesMm: [0.5],
        verticesMm: [
          [0, 0, 0],
          [3, 0, 0],
          [0, 3, 0],
        ],
        triangles: [[0, 1, 2]],
      },
      {
        curveFormat: "hermite",
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          lineage.push(record);
        },
      },
    );
    if (
      !opened.success ||
      opened.value === null ||
      (opened.type !== "complete" && opened.type !== "partial")
    )
      throw new Error("Open plane observation must retain partial coefficients");
    assert.equal(
      opened.value.reports[0].open.length,
      1,
      "open source component retained",
    );
    assert.equal(
      opened.value.reports[0].open[0].curve.type,
      "cubicHermite",
      "open curve is Hermite",
    );
    assert.equal(
      lineage[lineage.length - 1].publication.type,
      "open",
      "open publication lineage",
    );
    observeRecoverySections(
      { ...input, maxSpans: 1, coordinatesMm: [0.5] },
      {
        curveFormat: "hermite",
        onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
          lineage.push(record);
        },
      },
    );
    assert.equal(
      lineage[lineage.length - 1].publication.type,
      "failed",
      "exhausted fit retains source lineage",
    );
    for (const coordinatesMm of [[], [0.5, 0.5]]) {
      const refused: ReturnType<
        typeof observeRecoverySections<"hermite">
      > = observeRecoverySections(
        { ...input, coordinatesMm },
        { curveFormat: "hermite" },
      );
      assert.equal(
        refused.type,
        "refused",
        "invalid coordinates refused",
      );
      assert.equal(refused.success, false);
      assert.equal(refused.value, null, "refusal publishes no coefficients");
    }
    const failed: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(input, {
      curveFormat: "hermite",
      onSourceLineage: (): void => {
        throw new Error("fixed lineage failed");
      },
    });
    assert.equal(
      failed.type,
      "failed",
      "lineage exception fails collection",
    );
    assert.deepStrictEqual(
      recoveryReasons(failed),
      [
        "fixed lineage failed",
      ],
      "lineage error retained",
    );
    assert.equal(failed.success, false);
    assert.equal(failed.value, null, "observer failure publishes no value");
    const controller: AbortController = new AbortController();
    let delivered: number = 0;
    const cancelled: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(input, {
      curveFormat: "hermite",
      cancelled: (): boolean => controller.signal.aborted,
      onSourceLineage: (): void => {
        delivered++;
        controller.abort();
      },
    });
    assert.equal(
      cancelled.type,
      "cancelled",
      "lineage abort cancels collection",
    );
    assert.equal(delivered, 1, "cancellation stops lineage");
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.value, null, "cancelled collection publishes no value");
    const terminal: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      {
        ...input,
        coordinatesMm: [0.5],
        terminalSeeds: [{ coordinateMm: 0.5, loopIndex: 0 }],
      },
      { curveFormat: "hermite" },
    );
    if (
      !terminal.success ||
      terminal.value === null ||
      (terminal.type !== "complete" && terminal.type !== "partial")
    )
      throw new Error("A closed source seed must publish distal observations");
    assert.equal(
      terminal.value.terminals?.[0]?.singleTipQualified === true,
      true,
      "source tetrahedron has one qualified tip",
    );
    assert.equal(
      nclose(
        terminal.value.terminals?.[0]?.maximum?.coordinateMm ?? Number.NaN,
        3,
        1e-12,
      ),
      true,
      "actual maximum is the source apex",
    );
    assert.deepStrictEqual(
      terminal.value.terminals?.[0]?.maximum?.pointsMm,
      [[0, 3, 0]],
      "actual measured tip point",
    );
    assert.equal(
      terminal.value.sections.length === 4 &&
        terminal.value.sections[0].coordinateMm === 0.5 &&
        terminal.value.sections.some(
          (section: NonNullable<typeof terminal.value>["sections"][number]): boolean =>
            section.coordinateMm === 3,
        ),
      true,
      "observed terminal and brackets append planes",
    );
    assert.equal(
      terminal.value.sections.some(
        (section: NonNullable<typeof terminal.value>["sections"][number]): boolean =>
          section.coordinateMm > 0.5 &&
          section.coordinateMm < 3 &&
          section.loops.length === 2,
      ),
      true,
      "additional pre-tip cut retains both source components",
    );
    const tube: IAutoMovieRecoverySectionsInput = {
      ...input,
      coordinatesMm: [0.5],
      terminalSeeds: [{ coordinateMm: 0.5, loopIndex: 0 }],
      verticesMm: [
        [0, 0, 0],
        [3, 0, 0],
        [3, 0, 3],
        [0, 0, 3],
        [0, 3, 0],
        [3, 3, 0],
        [3, 3, 3],
        [0, 3, 3],
      ],
      triangles: [
        [0, 4, 1],
        [1, 4, 5],
        [1, 5, 2],
        [2, 5, 6],
        [2, 6, 3],
        [3, 6, 7],
        [3, 7, 0],
        [0, 7, 4],
      ],
    };
    const unqualified: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(tube, {
      curveFormat: "hermite",
    });
    if (
      !unqualified.success ||
      unqualified.value === null ||
      (unqualified.type !== "complete" && unqualified.type !== "partial")
    )
      throw new Error(
        "Open distal source must retain explicit unsupported observations",
      );
    assert.equal(
      unqualified.value.terminals?.[0]?.singleTipQualified === false,
      true,
      "open source does not authorize point cap",
    );
    assert.equal(
      unqualified.value.terminals?.[0]?.maximum?.pointsMm.length === 4,
      true,
      "open source retains all tied extrema",
    );
    assert.equal(
      unqualified.value.terminals?.[0]?.diagnostics.some(
        (diagnostic: string): boolean =>
          diagnostic.includes("boundary or nonmanifold"),
      ) === true,
      true,
      "source boundary omission is explicit",
    );
  });
  test("binds branching slab provenance to exact cuts without changing curves", (): void => {
    const vertices: IAutoMovieRecoverySectionsInput["verticesMm"] = [];
    for (const z of [-1, 0, 1])
      for (const x of [-2, -1, 0, 1, 2])
        vertices.push([
          x,
          z === 0 ? (Math.abs(x) === 1 ? 3 : x === 0 ? 1 : 0) : 0,
          z,
        ]);
    for (let i: number = 0; i < 15; i++)
      vertices.push([vertices[i][0], -1, vertices[i][2]]);
    const triangles: IAutoMovieRecoverySectionsInput["triangles"] = [];
    for (let j: number = 0; j < 2; j++)
      for (let i: number = 0; i < 4; i++) {
        const a: number = 5 * j + i,
          b: number = a + 1,
          d: number = a + 5,
          c: number = d + 1;
        triangles.push(
          [a, d, b],
          [b, d, c],
          [a + 15, b + 15, d + 15],
          [b + 15, c + 15, d + 15],
        );
      }
    const boundary: number[] = [0, 1, 2, 3, 4, 9, 14, 13, 12, 11, 10, 5];
    for (let i: number = 0; i < boundary.length; i++) {
      const a: number = boundary[i],
        b: number = boundary[(i + 1) % boundary.length];
      triangles.push([a, b, b + 15], [a, b + 15, a + 15]);
    }
    const input: IAutoMovieRecoverySectionsInput = {
      name: "generic-branch",
      verticesMm: vertices,
      triangles,
      axis: [0, 1, 0],
      reference: [1, 0, 0],
      coordinatesMm: [0.5, 1.5],
      toleranceMm: 0.001,
      maxSpans: 128,
      exactCoordinateAliases: false,
      sourceOrientationSign: 1,
      cornerDegrees: 45,
    };
    const baseline: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(input, {
      curveFormat: "hermite",
    });
    const slabs: IAutoMovieRecoverySlabObservation[] = [];
    const observed: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      { ...input, slabPairs: [{ beforeMm: 0.5, afterMm: 1.5 }] },
      {
        curveFormat: "hermite",
        onSourceSlab: (record: IAutoMovieRecoverySlabObservation): void => {
          slabs.push(record);
        },
      },
    );
    if (
      !observed.success ||
      observed.value === null ||
      (observed.type !== "complete" && observed.type !== "partial") ||
      !baseline.success ||
      baseline.value === null ||
      (baseline.type !== "complete" && baseline.type !== "partial")
    )
      throw new Error("A closed generic branch must retain fitted curves");
    assert.deepStrictEqual(
      JSON.stringify(observed.value),
      JSON.stringify(baseline.value),
      "source-slab observation leaves coefficients unchanged",
    );
    assert.deepStrictEqual(
      observed.value.sections.map(
        (section: NonNullable<typeof observed.value>["sections"][number]): number =>
          section.loops.length,
      ),
      [1, 2],
      "one lower and two upper branches",
    );
    assert.equal(slabs.length, 1, "one requested slab delivered");
    const slab: IAutoMovieRecoverySlabObservation = slabs[0];
    assert.equal(slab.components.length, 1, "one connected branch surface");
    assert.deepStrictEqual(
      slab.components[0].topology.euler,
      -1,
      "pair-of-pants Euler characteristic",
    );
    assert.equal(
      slab.components[0].cycles.length,
      3,
      "three real boundary cycles",
    );
    assert.equal(
      slab.components[0].topology.manifold &&
        slab.components[0].topology.orientable === true,
      true,
      "source topology is manifold and orientable",
    );
    assert.equal(slab.ports.length, 3, "three actual source ports");
    assert.equal(
      slab.ports.filter(
        (port: (typeof slab.ports)[number]): boolean => port.side === "before",
      ).length,
      1,
      "one lower source port",
    );
    assert.equal(
      slab.ports.filter(
        (port: (typeof slab.ports)[number]): boolean => port.side === "after",
      ).length,
      2,
      "two upper source ports",
    );
    for (const port of slab.ports) {
      assert.equal(
        port.status,
        "unique-component",
        "exact port has unique source ownership",
      );
      assert.equal(
        port.publication.type,
        "closed",
        "actual port names a fitted closed curve",
      );
      assert.equal(
        port.exactSourceTriangleIds.length > 0 &&
          port.exactSourceTriangleIds.every((face: number): boolean => face >= 0),
        true,
        "the port's exact support names real source faces",
      );
    }
    assert.equal(slab.events.length, 1, "one actual source saddle");
    const saddle: (typeof slab.events)[number] = slab.events[0];
    assert.deepStrictEqual(
      [saddle.lowerComponents, saddle.upperComponents],
      [2, 2],
      "saddle link components",
    );
    assert.equal(
      nclose(saddle.pointMm[0], 0, 1e-12) &&
        nclose(saddle.pointMm[1], 1, 1e-12) &&
        nclose(saddle.pointMm[2], 0, 1e-12),
      true,
      "saddle point is the observed central vertex",
    );
    assert.equal(
      saddle.qualified &&
        saddle.beforeMm !== null &&
        saddle.afterMm !== null &&
        saddle.beforeMm < 1 &&
        saddle.afterMm > 1,
      true,
      "real saddle and physical bracket qualify",
    );
    const contacts: IAutoMovieRecoverySectionsInput = {
      ...input,
      name: "endpoint-contact",
      coordinatesMm: [0, 0.5],
      verticesMm: [
        [0, 0, 0],
        [-2, -1, 0],
        [1, 1, 0],
        [0, 1, 1],
        [1, 1, 1],
      ],
      triangles: [
        [0, 1, 2],
        [0, 3, 4],
      ],
      slabPairs: [{ beforeMm: 0, afterMm: 0.5 }],
    };
    const contactLineage: IAutoMovieRecoverySourceLineage[] = [];
    const contactSlabs: IAutoMovieRecoverySlabObservation[] = [];
    const contacted: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(contacts, {
      curveFormat: "hermite",
      onSourceLineage: (record: IAutoMovieRecoverySourceLineage): void => {
        contactLineage.push(record);
      },
      onSourceSlab: (record: IAutoMovieRecoverySlabObservation): void => {
        contactSlabs.push(record);
      },
    });
    if (
      !contacted.success ||
      contacted.value === null ||
      (contacted.type !== "complete" && contacted.type !== "partial")
    )
      throw new Error(
        "A point-contact source must retain its partial observations",
      );
    const chain: IAutoMovieRecoverySourceLineage | undefined =
      contactLineage.find(
        (record: IAutoMovieRecoverySourceLineage): boolean =>
          record.coordinateMm === 0 &&
          record.publication.success &&
          record.publication.type === "open",
      );
    if (!chain)
      throw new Error("The lower cut must publish the actual open chain");
    assert.deepStrictEqual(
      chain.sourceTriangleIds,
      [0, 1],
      "endpoint star retains both incident faces",
    );
    assert.deepStrictEqual(
      chain.exactSourceTriangleIds,
      [0],
      "exact cut provenance excludes merely touching face",
    );
    const port: IAutoMovieRecoverySlabObservation["ports"][number] | undefined =
      contactSlabs[0].ports.find(
        (
          candidate: IAutoMovieRecoverySlabObservation["ports"][number],
        ): boolean =>
          candidate.side === "before" &&
          candidate.publication.success &&
          candidate.publication.type === "open",
      );
    assert.equal(
      port?.status,
      "unique-component",
      "exact source port remains unique",
    );
    assert.deepStrictEqual(
      port?.exactSourceTriangleIds,
      [0],
      "slab uses emitted face rather than endpoint star",
    );
    const failed: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      { ...input, slabPairs: [{ beforeMm: 0.5, afterMm: 1.5 }] },
      {
        curveFormat: "hermite",
        onSourceSlab: (): void => {
          throw new Error("source slab callback failed");
        },
      },
    );
    assert.equal(
      failed.type,
      "failed",
      "slab observer exception fails operation",
    );
    assert.deepStrictEqual(
      recoveryReasons(failed),
      ["source slab callback failed"],
      "slab observer failure remains visible",
    );
    assert.equal(failed.success, false);
    assert.equal(failed.value, null, "observer failure publishes no value");
    const controller: AbortController = new AbortController();
    let delivered: number = 0;
    const cancelled: ReturnType<
      typeof observeRecoverySections<"hermite">
    > = observeRecoverySections(
      {
        ...input,
        coordinatesMm: [0.5, 1.5, 2],
        slabPairs: [
          { beforeMm: 0.5, afterMm: 1.5 },
          { beforeMm: 1.5, afterMm: 2 },
        ],
      },
      {
        curveFormat: "hermite",
        cancelled: (): boolean => controller.signal.aborted,
        onSourceSlab: (): void => {
          delivered++;
          controller.abort();
        },
      },
    );
    assert.equal(
      cancelled.type,
      "cancelled",
      "slab callback cancellation accepted",
    );
    assert.equal(delivered, 1, "cancellation stops slab delivery");
    assert.equal(cancelled.success, false);
    assert.equal(cancelled.errors[0]?.path, "source-slabs");
    assert.equal(cancelled.value?.summary.sections, 3);
    assert.equal(cancelled.warnings?.[0]?.kind, "coverage");
    assert.match(cancelled.warnings?.[0]?.reason ?? "", /Selected plane observations only/u);
    for (const slabPairs of [
      [{ beforeMm: 1.5, afterMm: 0.5 }],
      [{ beforeMm: 0.5, afterMm: 1 }],
    ]) {
      const refused: ReturnType<
        typeof observeRecoverySections<"hermite">
      > = observeRecoverySections(
        { ...input, slabPairs },
        { curveFormat: "hermite" },
      );
      assert.equal(
        refused.type,
        "refused",
        "invalid slab selection refused",
      );
    }
  });
});
