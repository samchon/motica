import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieRenderMetric,
  IAutoMovieRenderFinding,
  IAutoMovieRenderObservation,
  IAutoMovieRenderObservationAudit,
  IAutoMovieRenderReport,
} from "@automovie/interface";

import { auditRenderObservation } from "./auditRenderObservation";

const OBSERVABLE: readonly AutoMovieRenderMetric[] = [
  "triangles",
  "drawCalls",
  "materials",
  "textures",
  "lights",
  "shadowMaps",
  "instanceSlots",
];

function finding(metric: AutoMovieRenderMetric, measured: number | null): IAutoMovieRenderFinding {
  return {
    metric,
    status: measured === null ? "not-run" : "unbudgeted",
    measured,
    limit: null,
    excess: 0,
    contributors: [],
    omittedContributors: 0,
    omittedCost: 0,
    recovery: measured === null ? `measure ${metric}` : null,
  };
}

function report(findings: IAutoMovieRenderFinding[]): IAutoMovieRenderReport {
  return {
    version: 1,
    protocol: "automovie.render-report.v1",
    tier: "evidence",
    status: "within",
    findings,
    mask: "sha256:mask",
    target: {
      protocol: "automovie.render-target.v2",
      textureDigest: "sha256:textures",
      renderer: { api: "webgl2", vendor: "fixture", device: "fixture" },
      settings: {
        width: 640,
        height: 360,
        pixelRatio: 1,
        shadows: true,
        shadowType: "pcf",
        toneMapping: "none",
        exposure: 1,
      },
      assets: [],
      digest: "sha256:target",
    },
    digest: "sha256:report",
  };
}

function bounds(value: number): IAutoMovieRenderFinding[] {
  return OBSERVABLE.map((metric: AutoMovieRenderMetric): IAutoMovieRenderFinding => finding(metric, value));
}

function observed(value: number | null, override: Partial<IAutoMovieRenderObservation> = {}): IAutoMovieRenderObservation {
  return {
    meshes: value,
    drawCalls: value,
    triangles: value,
    materials: value,
    textures: value,
    lights: value,
    shadowMaps: value,
    instanceSlots: value,
    ...override,
  };
}

describe("auditRenderObservation", (): void => {
  test("agrees when every observable count is at or under its bound", (): void => {
    for (const drawn of [0, 9, 10])
      assert.deepEqual(
        auditRenderObservation({ report: report(bounds(10)), observed: observed(drawn) }),
        { agrees: true, breaches: [], unchecked: [] },
        String(drawn),
      );
  });

  test("names each count drawn over its bound, in metric order", (): void => {
    const audit: IAutoMovieRenderObservationAudit = auditRenderObservation({
      report: report(bounds(10)),
      observed: observed(10, { lights: 11, triangles: 12 }),
    });
    assert.deepEqual(audit, {
      agrees: false,
      breaches: [
        { metric: "triangles", bound: 10, observed: 12 },
        { metric: "lights", bound: 10, observed: 11 },
      ],
      unchecked: [],
    });
  });

  test("leaves a metric unchecked when the report has no number, no finding or two findings for it", (): void => {
    const findings: IAutoMovieRenderFinding[] = [
      finding("triangles", null),
      finding("materials", 10),
      finding("materials", 20),
      ...bounds(10).filter(
        (row: IAutoMovieRenderFinding): boolean =>
          row.metric !== "triangles" && row.metric !== "materials" && row.metric !== "lights",
      ),
    ];
    const audit: IAutoMovieRenderObservationAudit = auditRenderObservation({
      report: report(findings),
      observed: observed(5),
    });
    assert.deepEqual(audit, {
      agrees: false,
      breaches: [],
      unchecked: ["triangles", "materials", "lights"],
    });
  });

  test("leaves a metric unchecked when its bound or count is negative, neither passing nor breaching", (): void => {
    const negativeBound: IAutoMovieRenderFinding[] = bounds(10).map(
      (row: IAutoMovieRenderFinding): IAutoMovieRenderFinding =>
        row.metric === "triangles" ? finding("triangles", -1) : row,
    );
    assert.deepEqual(
      auditRenderObservation({ report: report(negativeBound), observed: observed(50) }).unchecked.includes("triangles"),
      true,
    );
    assert.deepEqual(
      auditRenderObservation({ report: report(bounds(10)), observed: observed(5, { triangles: -1 }) }),
      { agrees: false, breaches: [], unchecked: ["triangles"] },
    );
  });

  test("leaves a metric unchecked when the capture did not count it, never agreeing by absence", (): void => {
    const audit: IAutoMovieRenderObservationAudit = auditRenderObservation({
      report: report(bounds(10)),
      observed: observed(5, { shadowMaps: null, drawCalls: 50 }),
    });
    assert.deepEqual(audit, {
      agrees: false,
      breaches: [{ metric: "drawCalls", bound: 10, observed: 50 }],
      unchecked: ["shadowMaps"],
    });
  });

  test("ignores meshes and report metrics the capture cannot count", (): void => {
    const audit: IAutoMovieRenderObservationAudit = auditRenderObservation({
      report: report([...bounds(10), finding("vertices", 0), finding("nodes", 0)]),
      observed: observed(10, { meshes: 1_000 }),
    });
    assert.deepEqual(audit, { agrees: true, breaches: [], unchecked: [] });
  });
});
