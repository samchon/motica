import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import type {
  AutoMovieCubicBezierControls3,
  IAutoMovieContourLoft64,
  IAutoMovieCubicBezierCurve64,
} from "@automovie/interface";

import { AutoMovieEngineCurve } from "../../../index";
import { contourLoftBoundaryOracle as B } from "../contourLoftBoundaryOracle";
import { contourStripOracle as O } from "./contourStripOracle";


const { intervalTriangles, aligned }: typeof B = B;

/**
 * Preserve empty-coefficient, short-endpoint and phase-metadata admission
 * scenarios.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Executes the original portable loft calls and their actual mesh, construction, phase and omission assertions in the same order.
 * @evidence contracts/development/testing.md#independent-expectations Original polynomial formulas, oriented identity-edge counts and dimensioned expectations remain unchanged; no implementation snapshot supplies an oracle.
 * @evidence contracts/development/testing.md#distinguishing-cases Preserves this extracted scenario group's original positive, malformed and boundary cases without dropping assertions.
 * @evidence contracts/development/testing.md#execution-ownership Called by the existing discoverable named test; direct portable imports start no process, browser, GPU or native build and register no dynamic tests.
 */
export function assertContourLoftMalformedCurves(
  admissionSections: IAutoMovieContourLoft64.ISection[],
  complete: IAutoMovieContourLoft64.IInterval[],
): void {
  const originalCurve: IAutoMovieCubicBezierCurve64 =
    admissionSections[0].loops[1].curve;

  /**
   * Replace only caller-owned first-point data; untouched spans remain the same
   * mathematical fixture.
   */
  function firstPointCurve(point: O.V): IAutoMovieCubicBezierCurve64 {
    return {
      ...originalCurve,
      spans: originalCurve.spans.map(
        (
          span: AutoMovieCubicBezierControls3,
          i: number,
        ): AutoMovieCubicBezierControls3 =>
          i === 0 ? [point, span[1], span[2], span[3]] : span,
      ),
    };
  }

  // A widened mutable view intentionally creates malformed caller-owned data.
  // No global, foreign method or production object is replaced by these fixtures.
  const shortPoint: O.V = [...originalCurve.spans[0][0]],
    shortStorage: number[] = shortPoint;

  shortStorage.length = 2;

  const missingPhases: IAutoMovieCubicBezierCurve64 = { ...originalCurve };

  const missingMetadata: { phaseIntervals?: readonly number[] } = missingPhases;

  delete missingMetadata.phaseIntervals;

  const invalidPhases: IAutoMovieCubicBezierCurve64 = { ...originalCurve };

  const invalidMetadata: { phaseIntervals: unknown } = invalidPhases;

  invalidMetadata.phaseIntervals = {};

  const invalidCurves: {
    name: string;
    curve: IAutoMovieCubicBezierCurve64;
    diagnosticPoints: number;
  }[] = [
    {
      name: "empty coefficients",
      curve: { ...originalCurve, spans: [], phaseIntervals: [] },
      diagnosticPoints: 0,
    },

    {
      name: "short endpoint",
      curve: firstPointCurve(shortPoint),
      diagnosticPoints: 0,
    },
    {
      name: "missing phase metadata",
      curve: missingPhases,
      diagnosticPoints: 1,
    },
    {
      name: "non-array phase metadata",
      curve: invalidPhases,
      diagnosticPoints: 1,
    },
  ];

  const invalidCurveId: string = `${originalCurve.name}.section.0.loop.1`;

  for (const scenario of invalidCurves) {
    const changed: IAutoMovieContourLoft64.ISection[] = [
      {
        ...admissionSections[0],
        loops: [
          admissionSections[0].loops[0],
          { curve: scenario.curve, winding: 1 },
        ],
      },
      ...admissionSections.slice(1),
    ];
    const realized = AutoMovieEngineCurve.realizeContourLoft64({
        sections: changed,
        intervals: complete,
        events: [],
        chordToleranceMm: 0.25,
      });
    assert.ok(!realized.success && realized.value !== null);
    assert.ok(realized.errors.some(({ reason }) => reason.toLowerCase().includes("curve")));
    const retained: IAutoMovieContourLoft64.IResult = realized.value;
    assert.deepEqual(intervalTriangles(retained), [8, 16], `${scenario.name} keeps independent strip geometry`);
    assert.ok(retained.unresolved.some(
        (
          record: IAutoMovieContourLoft64.IResult["unresolved"][number],
        ): boolean =>
          nclose(record.beforeMm, 0, 0) &&
          nclose(record.afterMm, 2, 0) &&
          record.reason?.toLowerCase().includes("curve") === true,
      ), `${scenario.name} has an explicit local source diagnostic`);
    const diagnostic:
      | IAutoMovieContourLoft64.IResult["construction"][number]
      | undefined = retained.construction.find(
      (
        record: IAutoMovieContourLoft64.IResult["construction"][number],
      ): boolean => record.id === invalidCurveId,
    );
    assert.ok(diagnostic !== undefined &&
        diagnostic.points.length === scenario.diagnosticPoints &&
        (scenario.diagnosticPoints === 0 ||
          diagnostic.points[0].every((value: number, k: number): boolean =>
            nclose(value, originalCurve.spans[0][0][k] * 0.001, 0),
          )), `${scenario.name} retains only an actual interpretable diagnostic endpoint`);
    assert.ok(retained.construction.every(
        (
          record: IAutoMovieContourLoft64.IResult["construction"][number],
        ): boolean =>
          record.points.every((point: O.V): boolean => point.length === 3),
      ), `${scenario.name} never publishes nonfinite mesh or construction data`);
    assert.ok(aligned(
        {
          ...retained,
          construction: retained.construction.filter(
            (
              record: IAutoMovieContourLoft64.IResult["construction"][number],
            ): boolean => record.id !== invalidCurveId,
          ),
        },
        admissionSections,
      ), `${scenario.name} leaves valid neighbors on their original source curves`);
  }
}
