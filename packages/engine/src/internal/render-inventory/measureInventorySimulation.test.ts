import assert from "node:assert/strict";
import type {
  AutoMovieRenderMetric,
  IAutoMovieFluidDomain,
  IAutoMovieMeasureRenderSimulation,
  IAutoMovieRenderAnalysisGap,
} from "@automovie/interface";
import { test } from "vitest";

import { AutoMovieEngineRenderMeasure } from "../../render/AutoMovieEngineRenderMeasure";
import { fluidDomain } from "../test/motions/fluidDomain";

/**
 * @evidence contracts/development/common.md#meaningful-documentation Exercises water inventory for a wet strip, a strip with a wall and a fully solid strip.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public simulation inventory with an in-memory domain and checks cost attribution as well as totals.
 * @evidence contracts/development/testing.md#independent-expectations A two-cell strip has six corner vertices, two triangles per available cell, forty attribute bytes per vertex and twelve budgeted index bytes per triangle.
 */
test("accounts for the full corner lattice and drawable cells of thin water domains", (): void => {
  for (const [solid, triangles, draws] of [
    [[false, false], 4, 1],
    [[false, true], 2, 1],
    [[true, true], 0, 0],
  ] as const) {
    const domain: IAutoMovieFluidDomain = fluidDomain({
      solid: [...solid],
      depth: solid.map((cell: boolean): number => cell ? 0 : 0.5),
    });
    const costs: Map<AutoMovieRenderMetric, number> = new Map();
    const gaps: IAutoMovieRenderAnalysisGap[] = [];
    const materials: string[] = [];
    const measured: IAutoMovieMeasureRenderSimulation.IResult =
      AutoMovieEngineRenderMeasure.measureRenderSimulation({
        subject: {
          scene: { id: "empty", name: null, nodes: [], cameras: [], lights: [] },
          models: [],
          waterBodies: [{
            id: "pond",
            owner: null,
            nodes: [],
            domain,
            material: null,
            cells: null,
            particles: null,
          }],
        },
        triangles: 0,
        vertices: 0,
        drawCalls: 0,
        instanceSlots: 0,
        simulatedNodes: 0,
        gaps,
        add: (owner: string, source: string, metric: AutoMovieRenderMetric, cost: number): void => {
          assert.equal(owner, "water-body:pond");
          assert.equal(source, 'waterBodies["pond"]');
          costs.set(metric, cost);
        },
        cite: (_material: string | null, owner: string): void => {
          materials.push(owner);
        },
      });
    const bytes: number = 240 + 12 * triangles;
    assert.deepEqual(
      [measured.vertices, measured.triangles, measured.drawCalls, measured.fluidCells, measured.simulatedBytes],
      [6, triangles, draws, 2, bytes],
    );
    assert.deepEqual(
      [costs.get("vertices"), costs.get("triangles"), costs.get("drawCalls"), costs.get("geometryBytes")],
      [6, triangles, draws, bytes],
    );
    assert.deepEqual(materials, draws === 0 ? [] : ["water-body:pond"]);
    assert.deepEqual(gaps, []);
  }
});
