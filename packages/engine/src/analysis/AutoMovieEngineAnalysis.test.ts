import assert from "node:assert/strict";
import { nclose, throwsError } from "@automovie/config";
import { AutoMovieAnalysisDomain, type IAutoMovieAcousticRequest, type IAutoMovieAnalysisDomainRollup, type IAutoMovieAnalysisGap, type IAutoMovieAnalysisMetric, type IAutoMovieAnalysisReport, type IAutoMovieAnalysisRun, type IAutoMovieAnalysisSample, type IAutoMovieAnalysisWarning, type IAutoMovieAnalysisWorkplane, type IAutoMovieDaylightRequest, type IAutoMovieEnvelopeAssembly, type IAutoMovieEnvelopeLayer, type IAutoMovieEnvelopeRequest, type IAutoMovieEnvironmentContext, type IAutoMovieHalfSpacePlane, type IAutoMovieSpaceAirRequest, type IAutoMovieConstraintValidation, type IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { analysisContext } from "../internal/test/engine/analysisContext";
import { boxSolid } from "../internal/test/engine/boxSolid";
import { sameProductData } from "../internal/test/engine/sameProductData";
import { sealedAnalysisRun } from "../internal/test/engine/sealedAnalysisRun";
import { AutoMovieEngineAnalysis } from "./AutoMovieEngineAnalysis";
import { AutoMovieEngineAnalysisMaxSamples } from "./AutoMovieEngineAnalysisMaxSamples";
import { AutoMovieEngineEnvironment } from "./AutoMovieEngineEnvironment";
import { AutoMovieEngineSabineConstant } from "./AutoMovieEngineSabineConstant";

describe("AutoMovieEngineAnalysis.daylight workplanes", (): void => {
  /**
   * Measure beam, isotropic sky and point-luminaire light on declared workplanes,
   * preserving unsupported reflection and missing-emitter gaps.
   *
   * Scenarios:
   *
   * 1. Noon on an unobstructed horizontal plane matches beam plus sky within the
   *    existing numeric tolerance, with a daylight factor of 100% and unit
   *    uniformity and contrast.
   * 2. A different sun changes the beam by its cosine within 1e-9, and a dark
   *    instant leaves the plane at zero with the uniformity, contrast and
   *    daylight-factor gaps that a zero plane implies.
   * 3. A canopy over the plane removes the beam and the whole sky vault; a
   *    downward-facing plane loses the vault to the ground instead.
   * 4. A vertical plane sees the analytic half of the isotropic vault.
   * 5. An artificial-only study matches the inverse square law within the existing
   *    tolerance, names its domain `artificial-light`, and gaps every daylight
   *    metric as `not-run`.
   * 6. A fitting behind the plane, a fitting on the plane, and a fitting a shade
   *    stands in front of each contribute nothing, the second with a warning.
   * 7. One shaded cell of two makes uniformity zero and contrast a gap, and the
   *    field records one sample per cell.
   * 8. An unimplemented sky model is `unsupported`; a study with no sun and no
   *    fitting is `not-run`.
   * 9. Declared targets judge in the unit they are declared in; a target in another
   *    unit is dropped with a warning rather than compared across units, and a
   *    target naming a metric the study never reports is warned about too.
   * 10. Repeated requests keep their digest and the examined shade, instant and
   *     sample-count changes alter it.
   * 11. Every malformed request in the existing table is refused at its own message
   *     fragment.
   * 12. Full, half and closed sky apertures preserve the expected lux at the binary64
   *     limits, and a two-fifths aperture keeps the ordinary rounding.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the daylight solver and checks measured light, samples, report gaps, targets and refusals. Nonfinite workplane or luminaire fields must fail their own checks. Calls the sky evaluator directly so intermediate overflow or a changed ordinary arithmetic order changes its asserted lux.
   * @evidence contracts/development/testing.md#independent-expectations Geometry gives noon 1000+200 lx, oblique beam 800/sqrt(2) at 1e-9, vertical sky 100 lx within 10 lx, and a 900 cd fitting at 3 m gives 100 lx. Two literal cells 100/0 give mean 50 and zero uniformity. A tangent horizon splits the eight azimuths into four opposed pairs, giving half of MAX_VALUE. The five-ray horizon admits two rays, fixing the ordinary product-then-division result at 4e99. Full and closed apertures preserve the declared lux and zero.
   * @evidence contracts/development/common.md#meaningful-documentation Compares daylight across workplane orientation, shade, darkness and point-luminaire placement. Exercises per-cell measurements, target units, missing models, malformed inputs and extreme finite sky illuminance.
   */
  test("measure beam, isotropic sky and point-luminaire light on declared workplanes, preserving unsupported reflection and missing-emitter gaps", (): void => {
    const context: IAutoMovieEnvironmentContext = analysisContext();
    const upward: IAutoMovieAnalysisWorkplane = {
      origin: { x: -1, y: 0, z: 1 },
      axisU: { x: 1, y: 0, z: 0 },
      axisV: { x: 0, y: 0, z: -1 },
      sizeU: 2,
      sizeV: 2,
      countU: 1,
      countV: 1,
    };
    function request(
      overrides: Partial<IAutoMovieDaylightRequest> = {},
    ): IAutoMovieDaylightRequest {
      return {
        id: "hall-daylight",
        subject: "space:hall",
        inputRevision: "r7",
        context,
        instant: "noon",
        workplane: upward,
        shades: [],
        luminaires: [],
        sky: "isotropic",
        diffuseSamples: 64,
        targets: [],
        ...overrides,
      };
    }
    function study(
      overrides: Partial<IAutoMovieDaylightRequest> = {},
    ): IAutoMovieAnalysisRun {
      return AutoMovieEngineAnalysis.daylight({ request: request(overrides) });
    }
    function metrics(run: IAutoMovieAnalysisRun): IAutoMovieAnalysisMetric[] {
      return run.outcome.success ? run.outcome.metrics : [];
    }
    function of(run: IAutoMovieAnalysisRun, key: string): number | null {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.value ?? null
      );
    }
    function statusOf(run: IAutoMovieAnalysisRun, key: string): string {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.status ?? "absent"
      );
    }
    const noon: IAutoMovieAnalysisRun = study();
    assert.ok(((): boolean => {
        const observed: {
          domain: AutoMovieAnalysisDomain;
          status: "solved" | "unsupported" | "not-run";
          direct: number | null;
          sky: number | null;
          daylight: number | null;
          artificial: number | null;
          total: number | null;
          min: number | null;
          max: number | null;
          uniformity: number | null;
          contrast: number | null;
          daylightFactor: number | null;
          groundReflected: number | null;
          groundStatus: string;
          samples: (string | number | IAutoMovieVector3)[][];
        } = {
          domain: noon.domain,
          status: noon.outcome.success ? "solved" : noon.outcome.type,
          direct: of(noon, "workplane.direct.illuminance"),
          sky: of(noon, "workplane.skyDiffuse.illuminance"),
          daylight: of(noon, "workplane.daylight.illuminance"),
          artificial: of(noon, "workplane.artificial.illuminance"),
          total: of(noon, "workplane.total.illuminance"),
          min: of(noon, "workplane.total.illuminance.min"),
          max: of(noon, "workplane.total.illuminance.max"),
          uniformity: of(noon, "workplane.total.uniformity"),
          contrast: of(noon, "workplane.total.contrast"),
          daylightFactor: of(noon, "workplane.daylightFactor"),
          groundReflected: of(noon, "workplane.groundReflected.illuminance"),
          groundStatus: statusOf(noon, "workplane.groundReflected.illuminance"),
          samples: noon.outcome.success
            ? noon.outcome.samples.map(
                (
                  sample: IAutoMovieAnalysisSample,
                ): (string | number | IAutoMovieVector3)[] => [
                  sample.id,
                  sample.key,
                  sample.position,
                  sample.value,
                ],
              )
            : [],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 15 &&
          Object.hasOwn(observed, "domain") &&
          observed["domain"] === "daylight" &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "solved" &&
          Object.hasOwn(observed, "direct") &&
          typeof observed["direct"] === "number" &&
          nclose(observed["direct"], 1000) &&
          Object.hasOwn(observed, "sky") &&
          typeof observed["sky"] === "number" &&
          nclose(observed["sky"], 200) &&
          Object.hasOwn(observed, "daylight") &&
          typeof observed["daylight"] === "number" &&
          nclose(observed["daylight"], 1200) &&
          Object.hasOwn(observed, "artificial") &&
          typeof observed["artificial"] === "number" &&
          nclose(observed["artificial"], 0) &&
          Object.hasOwn(observed, "total") &&
          typeof observed["total"] === "number" &&
          nclose(observed["total"], 1200) &&
          Object.hasOwn(observed, "min") &&
          typeof observed["min"] === "number" &&
          nclose(observed["min"], 1200) &&
          Object.hasOwn(observed, "max") &&
          typeof observed["max"] === "number" &&
          nclose(observed["max"], 1200) &&
          Object.hasOwn(observed, "uniformity") &&
          typeof observed["uniformity"] === "number" &&
          nclose(observed["uniformity"], 1) &&
          Object.hasOwn(observed, "contrast") &&
          typeof observed["contrast"] === "number" &&
          nclose(observed["contrast"], 1) &&
          Object.hasOwn(observed, "daylightFactor") &&
          typeof observed["daylightFactor"] === "number" &&
          nclose(observed["daylightFactor"], 100) &&
          Object.hasOwn(observed, "groundReflected") &&
          observed["groundReflected"] === null &&
          Object.hasOwn(observed, "groundStatus") &&
          observed["groundStatus"] === "unsupported" &&
          Object.hasOwn(observed, "samples") &&
          Array.isArray(observed["samples"]) &&
          observed["samples"].length === 1 &&
          Array.isArray(observed["samples"][0]!) &&
          observed["samples"][0]!.length === 4 &&
          observed["samples"][0]![0] === "0-0" &&
          observed["samples"][0]![1] === "workplane.total.illuminance" &&
          typeof observed["samples"][0]![2]! === "object" &&
          observed["samples"][0]![2] !== null &&
          observed["samples"][0]![2] !== undefined &&
          Object.keys(observed["samples"][0]![2]!).length === 3 &&
          Object.hasOwn(observed["samples"][0]![2]!, "x") &&
          typeof observed["samples"][0]![2]!["x"] === "number" &&
          nclose(observed["samples"][0]![2]!["x"], 0) &&
          Object.hasOwn(observed["samples"][0]![2]!, "y") &&
          typeof observed["samples"][0]![2]!["y"] === "number" &&
          nclose(observed["samples"][0]![2]!["y"], 0) &&
          Object.hasOwn(observed["samples"][0]![2]!, "z") &&
          typeof observed["samples"][0]![2]!["z"] === "number" &&
          nclose(observed["samples"][0]![2]!["z"], 0) &&
          typeof observed["samples"][0]![3]! === "number" &&
          nclose(observed["samples"][0]![3]!, 1200)
        );
      })(), "noon on an unobstructed horizontal plane is the whole beam plus the whole vault");
    const afternoon: IAutoMovieAnalysisRun = study({ instant: "afternoon" });
    const night: IAutoMovieAnalysisRun = study({ instant: "night" });
    assert.ok(nclose(
        of(afternoon, "workplane.direct.illuminance") ?? Number.NaN,
        800 * (1 / Math.sqrt(2)),
        1e-9,
      ), "a sun at 45 degrees delivers exactly its own cosine of the declared beam");
    assert.ok(((): boolean => {
        const observed: {
          direct: number | null;
          sky: number | null;
          total: number | null;
          uniformity: string;
          contrast: string;
          daylightFactor: string;
          reasons: string[];
        } = {
          direct: of(night, "workplane.direct.illuminance"),
          sky: of(night, "workplane.skyDiffuse.illuminance"),
          total: of(night, "workplane.total.illuminance"),
          uniformity: statusOf(night, "workplane.total.uniformity"),
          contrast: statusOf(night, "workplane.total.contrast"),
          daylightFactor: statusOf(night, "workplane.daylightFactor"),
          reasons: metrics(night)
            .filter(
              (metric: IAutoMovieAnalysisMetric): boolean =>
                metric.gap !== null && metric.status === "not-run",
            )
            .map((metric: IAutoMovieAnalysisMetric): string => metric.key),
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 7 &&
          Object.hasOwn(observed, "direct") &&
          typeof observed["direct"] === "number" &&
          nclose(observed["direct"], 0) &&
          Object.hasOwn(observed, "sky") &&
          typeof observed["sky"] === "number" &&
          nclose(observed["sky"], 0) &&
          Object.hasOwn(observed, "total") &&
          typeof observed["total"] === "number" &&
          nclose(observed["total"], 0) &&
          Object.hasOwn(observed, "uniformity") &&
          observed["uniformity"] === "not-run" &&
          Object.hasOwn(observed, "contrast") &&
          observed["contrast"] === "not-run" &&
          Object.hasOwn(observed, "daylightFactor") &&
          observed["daylightFactor"] === "not-run" &&
          Object.hasOwn(observed, "reasons") &&
          Array.isArray(observed["reasons"]) &&
          observed["reasons"].length === 3 &&
          observed["reasons"][0] === "workplane.total.uniformity" &&
          observed["reasons"][1] === "workplane.total.contrast" &&
          observed["reasons"][2] === "workplane.daylightFactor"
        );
      })(), "a dark instant leaves the plane at zero, with every ratio it makes undefined");
    const canopy: { id: string; planes: IAutoMovieHalfSpacePlane[] } = boxSolid(
      "canopy",
      { x: -1000, y: 2, z: -1000 },
      { x: 1000, y: 4, z: 1000 },
    );
    const shaded: IAutoMovieAnalysisRun = study({ shades: [canopy] });
    const downward: IAutoMovieAnalysisRun = study({
      workplane: { ...upward, axisV: { x: 0, y: 0, z: 1 } },
    });
    assert.ok(((): boolean => {
        const observed: {
          shadedDirect: number | null;
          shadedSky: number | null;
          shadedTotal: number | null;
          downwardDirect: number | null;
          downwardSky: number | null;
        } = {
          shadedDirect: of(shaded, "workplane.direct.illuminance"),
          shadedSky: of(shaded, "workplane.skyDiffuse.illuminance"),
          shadedTotal: of(shaded, "workplane.total.illuminance"),
          downwardDirect: of(downward, "workplane.direct.illuminance"),
          downwardSky: of(downward, "workplane.skyDiffuse.illuminance"),
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "shadedDirect") &&
          typeof observed["shadedDirect"] === "number" &&
          nclose(observed["shadedDirect"], 0) &&
          Object.hasOwn(observed, "shadedSky") &&
          typeof observed["shadedSky"] === "number" &&
          nclose(observed["shadedSky"], 0) &&
          Object.hasOwn(observed, "shadedTotal") &&
          typeof observed["shadedTotal"] === "number" &&
          nclose(observed["shadedTotal"], 0) &&
          Object.hasOwn(observed, "downwardDirect") &&
          typeof observed["downwardDirect"] === "number" &&
          nclose(observed["downwardDirect"], 0) &&
          Object.hasOwn(observed, "downwardSky") &&
          typeof observed["downwardSky"] === "number" &&
          nclose(observed["downwardSky"], 0)
        );
      })(), "a canopy removes the vault, and a downward plane never had one");
    const neighbourly: IAutoMovieAnalysisRun = study({
      context: analysisContext({
        occluders: [
          {
            ...boxSolid(
              "neighbour",
              { x: -1000, y: 2, z: -1000 },
              { x: 1000, y: 4, z: 1000 },
            ),
            kind: "neighbour-tower",
          },
        ],
      }),
    });
    assert.ok(((): boolean => {
        const observed: {
          direct: number | null;
          sky: number | null;
          distinct: boolean;
        } = {
          direct: of(neighbourly, "workplane.direct.illuminance"),
          sky: of(neighbourly, "workplane.skyDiffuse.illuminance"),
          distinct: neighbourly.digest !== shaded.digest,
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "direct") &&
          typeof observed["direct"] === "number" &&
          nclose(observed["direct"], 0) &&
          Object.hasOwn(observed, "sky") &&
          typeof observed["sky"] === "number" &&
          nclose(observed["sky"], 0) &&
          Object.hasOwn(observed, "distinct") &&
          observed["distinct"] === true
        );
      })(), "a read-only neighbouring mass shades the plane exactly as a building shade does");
    // A vertical plane sees the sky above the horizon and the ground below it, so
    // the isotropic vault contributes DHI * (1 + cos 90) / 2 = DHI / 2. The
    // estimator samples that half rather than integrating it, so the assertion is
    // the analytic value with a stated sampling bound rather than an equality.
    const vertical: IAutoMovieAnalysisRun = study({
      workplane: {
        origin: { x: -1, y: -1, z: 0 },
        axisU: { x: 0, y: 1, z: 0 },
        axisV: { x: 1, y: 0, z: 0 },
        sizeU: 2,
        sizeV: 2,
        countU: 1,
        countV: 1,
      },
      diffuseSamples: 256,
    });
    assert.ok(nclose(
        of(vertical, "workplane.skyDiffuse.illuminance") ?? Number.NaN,
        100,
        10,
      ), "a vertical plane sees the analytic half of the isotropic vault");
    assert.ok(((): boolean => {
        const observed: number | null = of(
          vertical,
          "workplane.direct.illuminance",
        );
        return typeof observed === "number" && nclose(observed, 0);
      })(), "a vertical plane receives no beam from a sun directly overhead");
    {
        const lamp: IAutoMovieAnalysisRun = study({
          instant: null,
          luminaires: [
            { id: "downlight", position: { x: 0, y: 3, z: 0 }, intensity: 900 },
          ],
        });
        assert.ok(((): boolean => {
            const observed: {
              domain: AutoMovieAnalysisDomain;
              artificial: number | null;
              total: number | null;
              uniformity: number | null;
              contrast: number | null;
              daylight: string[][];
            } = {
              domain: lamp.domain,
              artificial: of(lamp, "workplane.artificial.illuminance"),
              total: of(lamp, "workplane.total.illuminance"),
              uniformity: of(lamp, "workplane.total.uniformity"),
              contrast: of(lamp, "workplane.total.contrast"),
              daylight: metrics(lamp)
                .filter(
                  (metric: IAutoMovieAnalysisMetric): boolean =>
                    metric.key.startsWith("workplane.direct") ||
                    metric.key.startsWith("workplane.skyDiffuse") ||
                    metric.key.startsWith("workplane.daylight"),
                )
                .map((metric: IAutoMovieAnalysisMetric): string[] => [
                  metric.key,
                  metric.status,
                ]),
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 6 &&
              Object.hasOwn(observed, "domain") &&
              observed["domain"] === "artificial-light" &&
              Object.hasOwn(observed, "artificial") &&
              typeof observed["artificial"] === "number" &&
              nclose(observed["artificial"], 100) &&
              Object.hasOwn(observed, "total") &&
              typeof observed["total"] === "number" &&
              nclose(observed["total"], 100) &&
              Object.hasOwn(observed, "uniformity") &&
              typeof observed["uniformity"] === "number" &&
              nclose(observed["uniformity"], 1) &&
              Object.hasOwn(observed, "contrast") &&
              typeof observed["contrast"] === "number" &&
              nclose(observed["contrast"], 1) &&
              Object.hasOwn(observed, "daylight") &&
              Array.isArray(observed["daylight"]) &&
              observed["daylight"].length === 4 &&
              Array.isArray(observed["daylight"][0]!) &&
              observed["daylight"][0]!.length === 2 &&
              observed["daylight"][0]![0] === "workplane.direct.illuminance" &&
              observed["daylight"][0]![1] === "not-run" &&
              Array.isArray(observed["daylight"][1]!) &&
              observed["daylight"][1]!.length === 2 &&
              observed["daylight"][1]![0] === "workplane.skyDiffuse.illuminance" &&
              observed["daylight"][1]![1] === "not-run" &&
              Array.isArray(observed["daylight"][2]!) &&
              observed["daylight"][2]!.length === 2 &&
              observed["daylight"][2]![0] === "workplane.daylight.illuminance" &&
              observed["daylight"][2]![1] === "not-run" &&
              Array.isArray(observed["daylight"][3]!) &&
              observed["daylight"][3]!.length === 2 &&
              observed["daylight"][3]![0] === "workplane.daylightFactor" &&
              observed["daylight"][3]![1] === "not-run"
            );
          })(), "an artificial-only study is the inverse square law and nothing else");
        const behind: IAutoMovieAnalysisRun = study({
          instant: null,
          luminaires: [
            { id: "uplight", position: { x: 0, y: -3, z: 0 }, intensity: 900 },
          ],
        });
        const onPlane: IAutoMovieAnalysisRun = study({
          instant: null,
          luminaires: [
            { id: "flush", position: { x: 0, y: 0, z: 0 }, intensity: 900 },
          ],
        });
        assert.ok(((): boolean => {
            const observed: {
              behind: number | null;
              behindWarnings: IAutoMovieAnalysisWarning[];
              flush: number | null;
              flushWarnings: (string | null)[][];
            } = {
              behind: of(behind, "workplane.artificial.illuminance"),
              behindWarnings: behind.outcome.success ? behind.outcome.warnings : [],
              flush: of(onPlane, "workplane.artificial.illuminance"),
              flushWarnings: onPlane.outcome.success
                ? onPlane.outcome.warnings.map(
                    (warning: IAutoMovieAnalysisWarning): (string | null)[] => [
                      warning.code,
                      warning.subject,
                    ],
                  )
                : [],
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 4 &&
              Object.hasOwn(observed, "behind") &&
              typeof observed["behind"] === "number" &&
              nclose(observed["behind"], 0) &&
              Object.hasOwn(observed, "behindWarnings") &&
              Array.isArray(observed["behindWarnings"]) &&
              observed["behindWarnings"].length === 0 &&
              Object.hasOwn(observed, "flush") &&
              typeof observed["flush"] === "number" &&
              nclose(observed["flush"], 0) &&
              Object.hasOwn(observed, "flushWarnings") &&
              Array.isArray(observed["flushWarnings"]) &&
              observed["flushWarnings"].length === 1 &&
              Array.isArray(observed["flushWarnings"][0]!) &&
              observed["flushWarnings"][0]!.length === 2 &&
              observed["flushWarnings"][0]![0] === "luminaire-on-workplane" &&
              observed["flushWarnings"][0]![1] === "flush"
            );
          })(), "a fitting behind the plane or lying on it contributes nothing");
        // Two cells at (-0.5, 0, 0) and (0.5, 0, 0). The fitting stands over the
        // first; a block from x = 0 to x = 2 between y = 1 and y = 2 stands across the
        // sight line to the second and clears the first entirely.
        const split: IAutoMovieAnalysisRun = study({
          instant: null,
          workplane: { ...upward, countU: 2 },
          luminaires: [
            { id: "downlight", position: { x: -0.5, y: 3, z: 0 }, intensity: 900 },
          ],
          shades: [boxSolid("beam", { x: 0, y: 1, z: -1 }, { x: 2, y: 2, z: 1 })],
        });
        assert.ok(((): boolean => {
            const observed: {
              samples: (string | number)[][];
              mean: number | null;
              min: number | null;
              max: number | null;
              uniformity: number | null;
              contrast: string;
            } = {
              samples: split.outcome.success
                ? split.outcome.samples.map(
                    (sample: IAutoMovieAnalysisSample): (string | number)[] => [
                      sample.id,
                      sample.position.x,
                      sample.value,
                    ],
                  )
                : [],
              mean: of(split, "workplane.total.illuminance"),
              min: of(split, "workplane.total.illuminance.min"),
              max: of(split, "workplane.total.illuminance.max"),
              uniformity: of(split, "workplane.total.uniformity"),
              contrast: statusOf(split, "workplane.total.contrast"),
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 6 &&
              Object.hasOwn(observed, "samples") &&
              Array.isArray(observed["samples"]) &&
              observed["samples"].length === 2 &&
              Array.isArray(observed["samples"][0]!) &&
              observed["samples"][0]!.length === 3 &&
              observed["samples"][0]![0] === "0-0" &&
              typeof observed["samples"][0]![1]! === "number" &&
              nclose(observed["samples"][0]![1]!, -0.5) &&
              typeof observed["samples"][0]![2]! === "number" &&
              nclose(observed["samples"][0]![2]!, 100) &&
              Array.isArray(observed["samples"][1]!) &&
              observed["samples"][1]!.length === 3 &&
              observed["samples"][1]![0] === "1-0" &&
              typeof observed["samples"][1]![1]! === "number" &&
              nclose(observed["samples"][1]![1]!, 0.5) &&
              typeof observed["samples"][1]![2]! === "number" &&
              nclose(observed["samples"][1]![2]!, 0) &&
              Object.hasOwn(observed, "mean") &&
              typeof observed["mean"] === "number" &&
              nclose(observed["mean"], 50) &&
              Object.hasOwn(observed, "min") &&
              typeof observed["min"] === "number" &&
              nclose(observed["min"], 0) &&
              Object.hasOwn(observed, "max") &&
              typeof observed["max"] === "number" &&
              nclose(observed["max"], 100) &&
              Object.hasOwn(observed, "uniformity") &&
              typeof observed["uniformity"] === "number" &&
              nclose(observed["uniformity"], 0) &&
              Object.hasOwn(observed, "contrast") &&
              observed["contrast"] === "not-run"
            );
          })(), "one shaded cell of two makes uniformity zero and contrast undefined");
        const perez: IAutoMovieAnalysisRun = study({ sky: "perez-all-weather" });
        const dark: IAutoMovieAnalysisRun = study({ instant: null });
        assert.deepEqual({
            perez:
              !perez.outcome.success && perez.outcome.type === "unsupported"
                ? [
                    perez.outcome.type,
                    perez.outcome.reason.includes("perez-all-weather"),
                    perez.outcome.remedy.includes("isotropic"),
                  ]
                : [perez.outcome.success ? "solved" : perez.outcome.type],
            dark:
              !dark.outcome.success && dark.outcome.type === "not-run"
                ? [
                    dark.outcome.type,
                    dark.outcome.reason.includes("nothing emits light"),
                    dark.outcome.remedy.includes("declare at least one luminaire"),
                  ]
                : [dark.outcome.success ? "solved" : dark.outcome.type],
          }, {
            perez: ["unsupported", true, true],
            dark: ["not-run", true, true],
          }, "an unimplemented sky is unsupported and an unlit study is not-run");
        const judged: IAutoMovieAnalysisRun = study({
          targets: [
            {
              key: "workplane.total.illuminance",
              unit: "lx",
              value: 300,
              comparison: "at-least",
            },
            {
              key: "workplane.total.uniformity",
              unit: "ratio",
              value: 0.6,
              comparison: "at-least",
            },
          ],
        });
        const missed: IAutoMovieAnalysisRun = study({
          targets: [
            {
              key: "workplane.total.illuminance",
              unit: "lx",
              value: 5000,
              comparison: "at-least",
            },
          ],
        });
        const mismatched: IAutoMovieAnalysisRun = study({
          targets: [
            {
              key: "workplane.total.illuminance",
              unit: "cd",
              value: 300,
              comparison: "at-least",
            },
          ],
        });
        const hopeful: IAutoMovieAnalysisRun = study({
          targets: [
            {
              key: "workplane.glareIndex",
              unit: "ratio",
              value: 19,
              comparison: "at-most",
            },
          ],
        });
        assert.deepEqual({
            met: statusOf(judged, "workplane.total.illuminance"),
            uniformity: statusOf(judged, "workplane.total.uniformity"),
            missed: statusOf(missed, "workplane.total.illuminance"),
            mismatched: statusOf(mismatched, "workplane.total.illuminance"),
            warning: mismatched.outcome.success
              ? mismatched.outcome.warnings.map(
                  (warning: IAutoMovieAnalysisWarning): string => warning.code,
                )
              : [],
            // A study that judges nothing at all still says so: the whole point is
            // that a report cannot read `meets` over a rule nobody could apply.
            unknownKey: hopeful.outcome.success
              ? hopeful.outcome.warnings.map(
                  (warning: IAutoMovieAnalysisWarning): (string | null)[] => [
                    warning.code,
                    warning.subject,
                  ],
                )
              : [],
            // The negative twin: every target of the judged study names a metric it
            // reports, so nothing is warned about there.
            judgedWarnings: judged.outcome.success ? judged.outcome.warnings : [],
          }, {
            met: "meets",
            uniformity: "meets",
            missed: "misses",
            mismatched: "untargeted",
            warning: ["target-unit-mismatch"],
            unknownKey: [["target-key-unknown", "workplane.glareIndex"]],
            judgedWarnings: [],
          }, "targets judge in their own unit, and an inapplicable one is stated rather than dropped");
    }
    {
        const above: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
        const below: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };
        // This tangent horizon avoids grazing any of the eight sampled azimuths.
        const tangent: IAutoMovieVector3 = { x: 1, y: 0, z: 2 };
        function sky(
          normal: IAutoMovieVector3,
          up: IAutoMovieVector3,
          illuminance: number,
          count: number,
        ): number {
          return AutoMovieEngineAnalysis.skyIlluminance({
            normal,
            ground: { up, elevation: 0 },
            count,
            illuminance,
            solids: [],
          })({ x: 0, y: 0, z: 0 });
        }
        assert.deepEqual({
            full: sky(above, above, Number.MAX_VALUE, 8),
            half: sky(above, tangent, Number.MAX_VALUE, 8),
            closed: sky(below, above, Number.MAX_VALUE, 8),
            subnormal: sky(above, above, Number.MIN_VALUE, 8),
            // The first five rays have two positive horizon projections.
            ordinary: Object.is(sky(above, tangent, 1e100, 5), 4e99),
          }, {
            full: Number.MAX_VALUE,
            half: Number.MAX_VALUE / 2,
            closed: 0,
            subnormal: Number.MIN_VALUE,
            ordinary: true,
          }, "full, half and closed sky apertures keep representable lux at the limits");
        for (const field of ["sizeU", "sizeV"] as const)
          assert.ok(throwsError(
              (): IAutoMovieAnalysisRun =>
                study({ workplane: { ...upward, [field]: -1 } }),
              `workplane ${field} must be above zero`,
            ), `negative workplane ${field} is refused`);
        assert.ok(throwsError(
            (): IAutoMovieAnalysisRun =>
              study({
                luminaires: [
                  { id: "a", position: { x: 0, y: 1, z: 0 }, intensity: -1 },
                ],
              }),
            "intensity must be at or above zero",
          ), "negative luminaire intensity is refused");
        assert.deepEqual({
            stable: study().digest === noon.digest,
            shaded: shaded.digest !== noon.digest,
            instant: afternoon.digest !== noon.digest,
            samples: study({ diffuseSamples: 128 }).digest !== noon.digest,
            settingsStable: study().settings === noon.settings,
          }, {
            stable: true,
            shaded: true,
            instant: true,
            samples: true,
            settingsStable: true,
          }, "identical studies digest identically and any change digests differently");
        assert.deepEqual(namedFacts([
            [
              "blank sky model",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => study({ sky: "" }),
                  "non-blank sky model",
                ),
            ],
            [
              "unknown instant",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => study({ instant: "dawn" }),
                  "which the environment context does not declare",
                ),
            ],
            [
              "non-positive extent",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({ workplane: { ...upward, sizeU: 0 } }),
                  "workplane sizeU must be above zero",
                ),
            ],
            [
              "fractional cell count",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({ workplane: { ...upward, countV: 1.5 } }),
                  "workplane countV must be a whole number",
                ),
            ],
            [
              "a grid past the sample bound",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({ workplane: { ...upward, countU: 65, countV: 64 } }),
                  "exceeds the 4096-sample bound",
                ),
            ],
            [
              "zero axis",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      workplane: { ...upward, axisU: { x: 0, y: 0, z: 0 } },
                    }),
                  "workplane axisU must be a non-zero in-plane direction",
                ),
            ],
            [
              "parallel axes",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      workplane: { ...upward, axisV: { x: 2, y: 0, z: 0 } },
                    }),
                  "two non-parallel in-plane axes",
                ),
            ],
            [
              "zero sky samples",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => study({ diffuseSamples: 0 }),
                  "positive whole sky sample count",
                ),
            ],
            [
              "duplicated luminaire",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      luminaires: [
                        { id: "a", position: { x: 0, y: 1, z: 0 }, intensity: 1 },
                        { id: "a", position: { x: 0, y: 2, z: 0 }, intensity: 1 },
                      ],
                    }),
                  'luminaire id "a" is declared twice',
                ),
            ],
            [
              "negative intensity",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      luminaires: [
                        { id: "a", position: { x: 0, y: 1, z: 0 }, intensity: -1 },
                      ],
                    }),
                  "intensity must be at or above zero",
                ),
            ],
            [
              "malformed shade",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      shades: [
                        {
                          id: "flat",
                          planes: [{ normal: { x: 0, y: 1, z: 0 }, offset: 1 }],
                        },
                      ],
                    }),
                  "at least 4 half-spaces",
                ),
            ],
            [
              "duplicated target",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    study({
                      targets: [
                        {
                          key: "workplane.total.illuminance",
                          unit: "lx",
                          value: 1,
                          comparison: "at-least",
                        },
                        {
                          key: "workplane.total.illuminance",
                          unit: "lx",
                          value: 2,
                          comparison: "at-least",
                        },
                      ],
                    }),
                  "declared more than once",
                ),
            ],
          ]), {
            "blank sky model": true,
            "unknown instant": true,
            "non-positive extent": true,
            "fractional cell count": true,
            "a grid past the sample bound": true,
            "zero axis": true,
            "parallel axes": true,
            "zero sky samples": true,
            "duplicated luminaire": true,
            "negative intensity": true,
            "malformed shade": true,
            "duplicated target": true,
          }, "every malformed study is refused at its own message");
    }
  });
});

describe("AutoMovieEngineAnalysis envelope and ventilation", (): void => {
  /**
   * Solve declared series thermal resistances and well-mixed ventilation, keeping
   * condensation, absent boundaries and unsupported fields distinct.
   *
   * Scenarios:
   *
   * 1. The declared envelope produces the hand-computed transmittance, heat loss,
   *    bridge share, temperature factor and surface temperatures, one field
   *    sample per assembly.
   * 2. Solar gain is `unsupported` inside a solved thermal run, and interstitial
   *    condensation is `unsupported` inside a solved moisture run.
   * 3. The dew point is the Magnus value, the condensation margins follow it, and
   *    raising the indoor humidity puts exactly the coldest surface at risk.
   * 4. Indoor air at the outdoor temperature has zero heat loss, a gapped bridge
   *    share, surface temperature 5 and the reverse-heat-flow warning code.
   * 5. Air at zero relative humidity has no dew point, so every moisture metric gaps
   *    and the field is empty.
   * 6. A study with no instant, and a study whose instant declares no outdoor
   *    temperature, are both `not-run` naming the missing boundary condition.
   * 7. Ventilation matches the stated air changes, outdoor air per person and
   *    steady-state contaminant balance within the existing numeric tolerances,
   *    and reports air speed and stagnation as `unsupported`.
   * 8. A space with no supply flow, no occupants, or a supply flow of zero gaps the
   *    metric that needs it instead of dividing by it, and a zero flow's reason
   *    says the concentration accumulates when occupants generate carbon dioxide
   *    and is undetermined when nothing does.
   * 9. A target no run of the study reports is stated on every run of it, while a
   *    moisture-keyed target is matched by the moisture run rather than counted
   *    unmatched by the thermal one.
   * 10. Every malformed envelope and ventilation request in the existing table is
   *     refused at its own message fragment.
   * 11. The exported dew point refuses air that has no dew point.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Executes analyzeEnvelope, analyzeSpaceAir and direct calculateDewPoint calls through the ordered parts. Returned thermal/moisture metrics, assembly sample values, risk ids, warning codes, target verdicts and gaps distinguish solved arithmetic from missing boundaries; all existing malformed-input callbacks must throw their stated fragments.
   * @evidence contracts/development/testing.md#independent-expectations Authored wall/glazing resistances 1/0.8 give fabric 12.5 W/K, bridge 2 W/K and heat loss 290 W at 20 K; local surface values 18/17.5 and area weighting determine means and margins. The stated Magnus coefficients supply rounded 9.2552/17.9501 dew-point references and an algebraic inverse margin reference with original 1e-3/1e-4/1e-9 limits. Zone equations give 1.8 changes/hour, 12.5 L/s/person and 800 ppm independently of returned metrics. Shared metric/seal admission is not physical validation, and transient heat, vapour diffusion and a spatial flow field are not observed.
   * @evidence contracts/development/common.md#meaningful-documentation Checks fabric heat loss, surface condensation and mixed-air ventilation under ordinary humidity, saturation, missing design weather and zero flow. Tracks which targets each run owns and which fields require an explicit gap.
   */
  test("solve declared series thermal resistances and well-mixed ventilation, keeping condensation, absent boundaries and unsupported fields distinct", (): void => {
    const context: IAutoMovieEnvironmentContext = analysisContext();
    const wall: IAutoMovieEnvelopeAssembly = {
      id: "wall",
      boundary: "boundary:north",
      layers: [{ id: "core", thickness: 0.2, conductivity: 0.25 }],
      interiorFilm: 0.1,
      exteriorFilm: 0.1,
      area: 10,
      position: { x: 0, y: 1.5, z: 0 },
    };
    const glazing: IAutoMovieEnvelopeAssembly = {
      id: "glazing",
      boundary: "boundary:north",
      layers: [{ id: "pane", thickness: 0.006, conductivity: 0.01 }],
      interiorFilm: 0.1,
      exteriorFilm: 0.1,
      area: 2,
      position: { x: 2, y: 1.5, z: 0 },
    };
    function request(
      overrides: Partial<IAutoMovieEnvelopeRequest> = {},
    ): IAutoMovieEnvelopeRequest {
      return {
        id: "hall-envelope",
        subject: "space:hall",
        inputRevision: "r7",
        context,
        instant: "noon",
        indoor: { airTemperature: 20, relativeHumidity: 0.5 },
        assemblies: [wall, glazing],
        bridges: [
          {
            id: "lintel",
            assembly: "glazing",
            linearTransmittance: 0.5,
            length: 4,
          },
        ],
        targets: [],
        ...overrides,
      };
    }
    function study(overrides: Partial<IAutoMovieEnvelopeRequest> = {}): {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } {
      return AutoMovieEngineAnalysis.envelope({ request: request(overrides) });
    }
    function metrics(run: IAutoMovieAnalysisRun): IAutoMovieAnalysisMetric[] {
      return run.outcome.success ? run.outcome.metrics : [];
    }
    function of(run: IAutoMovieAnalysisRun, key: string): number | null {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.value ?? null
      );
    }
    function statusOf(run: IAutoMovieAnalysisRun, key: string): string {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.status ?? "absent"
      );
    }
    const base: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study();
    assert.ok(((): boolean => {
        const observed: {
          ids: string[];
          domains: AutoMovieAnalysisDomain[];
          settings: boolean;
          areaWeighted: number | null;
          worst: number | null;
          heatLoss: number | null;
          bridgeShare: number | null;
          temperatureFactor: number | null;
          surfaceMean: number | null;
          surfaceMin: number | null;
          solarGain: string;
          interstitial: string;
          warnings: IAutoMovieAnalysisWarning[];
          field: (string | number)[][];
        } = {
          ids: [base.thermal.id, base.moisture.id],
          domains: [base.thermal.domain, base.moisture.domain],
          settings: base.thermal.settings === base.moisture.settings,
          areaWeighted: of(
            base.thermal,
            "envelope.thermalTransmittance.areaWeighted",
          ),
          worst: of(base.thermal, "envelope.thermalTransmittance.max"),
          heatLoss: of(base.thermal, "envelope.heatLoss"),
          bridgeShare: of(base.thermal, "envelope.thermalBridgeShare"),
          temperatureFactor: of(base.thermal, "envelope.temperatureFactor.min"),
          surfaceMean: of(base.thermal, "envelope.surfaceTemperature"),
          surfaceMin: of(base.thermal, "envelope.surfaceTemperature.min"),
          solarGain: statusOf(base.thermal, "envelope.solarHeatGain"),
          interstitial: statusOf(
            base.moisture,
            "envelope.interstitialCondensation",
          ),
          warnings: base.thermal.outcome.success
            ? base.thermal.outcome.warnings
            : [],
          field: base.thermal.outcome.success
            ? base.thermal.outcome.samples.map(
                (sample: IAutoMovieAnalysisSample): (string | number)[] => [
                  sample.id,
                  sample.key,
                  sample.value,
                ],
              )
            : [],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 14 &&
          Object.hasOwn(observed, "ids") &&
          Array.isArray(observed["ids"]) &&
          observed["ids"].length === 2 &&
          observed["ids"][0] === "hall-envelope.thermal" &&
          observed["ids"][1] === "hall-envelope.moisture" &&
          Object.hasOwn(observed, "domains") &&
          Array.isArray(observed["domains"]) &&
          observed["domains"].length === 2 &&
          observed["domains"][0] === "thermal" &&
          observed["domains"][1] === "moisture" &&
          Object.hasOwn(observed, "settings") &&
          observed["settings"] === true &&
          Object.hasOwn(observed, "areaWeighted") &&
          typeof observed["areaWeighted"] === "number" &&
          nclose(observed["areaWeighted"], 12.5 / 12) &&
          Object.hasOwn(observed, "worst") &&
          typeof observed["worst"] === "number" &&
          nclose(observed["worst"], 1.25) &&
          Object.hasOwn(observed, "heatLoss") &&
          typeof observed["heatLoss"] === "number" &&
          nclose(observed["heatLoss"], 290) &&
          Object.hasOwn(observed, "bridgeShare") &&
          typeof observed["bridgeShare"] === "number" &&
          nclose(observed["bridgeShare"], 40 / 290) &&
          Object.hasOwn(observed, "temperatureFactor") &&
          typeof observed["temperatureFactor"] === "number" &&
          nclose(observed["temperatureFactor"], 0.875) &&
          Object.hasOwn(observed, "surfaceMean") &&
          typeof observed["surfaceMean"] === "number" &&
          nclose(observed["surfaceMean"], 215 / 12) &&
          Object.hasOwn(observed, "surfaceMin") &&
          typeof observed["surfaceMin"] === "number" &&
          nclose(observed["surfaceMin"], 17.5) &&
          Object.hasOwn(observed, "solarGain") &&
          observed["solarGain"] === "unsupported" &&
          Object.hasOwn(observed, "interstitial") &&
          observed["interstitial"] === "unsupported" &&
          Object.hasOwn(observed, "warnings") &&
          Array.isArray(observed["warnings"]) &&
          observed["warnings"].length === 0 &&
          Object.hasOwn(observed, "field") &&
          Array.isArray(observed["field"]) &&
          observed["field"].length === 2 &&
          Array.isArray(observed["field"][0]!) &&
          observed["field"][0]!.length === 3 &&
          observed["field"][0]![0] === "wall" &&
          observed["field"][0]![1] === "envelope.surfaceTemperature" &&
          typeof observed["field"][0]![2]! === "number" &&
          nclose(observed["field"][0]![2]!, 18) &&
          Array.isArray(observed["field"][1]!) &&
          observed["field"][1]!.length === 3 &&
          observed["field"][1]![0] === "glazing" &&
          observed["field"][1]![1] === "envelope.surfaceTemperature" &&
          typeof observed["field"][1]![2]! === "number" &&
          nclose(observed["field"][1]![2]!, 17.5)
        );
      })(), "the envelope reports the steady-state network exactly");
    const dry: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({ indoor: { airTemperature: 20, relativeHumidity: 0.88 } });
    assert.deepEqual(namedFacts([
        [
          "base",
          (): boolean =>
            nclose(
              of(base.moisture, "space.dewPoint") ?? Number.NaN,
              9.2552,
              1e-3,
            ),
        ],
        [
          "humid",
          (): boolean =>
            nclose(
              of(dry.moisture, "space.dewPoint") ?? Number.NaN,
              17.9501,
              1e-3,
            ),
        ],
      ]), { base: true, humid: true }, "the dew point is the Magnus value for the declared indoor air");
    assert.deepEqual(namedFacts([
        [
          "mean",
          (): boolean =>
            nclose(
              of(base.moisture, "envelope.condensationMargin") ?? Number.NaN,
              8.66149,
              1e-4,
            ),
        ],
        [
          "min",
          (): boolean =>
            nclose(
              of(base.moisture, "envelope.condensationMargin.min") ?? Number.NaN,
              // Invert NPL's Equation 2 with e(Td)=0.5*e(20); the 611.2 Pa factor cancels.
              // https://www.npl.co.uk/resources/q-a/dew-point-and-relative-humidity
              17.5 -
                (243.12 * (Math.log(0.5) + (17.62 * 20) / (243.12 + 20))) /
                  (17.62 - (Math.log(0.5) + (17.62 * 20) / (243.12 + 20))),
              1e-9,
            ),
        ],
      ]), { mean: true, min: true }, "condensation margins follow the dew point on every assembly");
    assert.ok(((): boolean => {
        const observed: {
          safe: number | null;
          atRisk: number | null;
          wetSurface: string[];
        } = {
          safe: of(base.moisture, "envelope.condensationRisk"),
          atRisk: of(dry.moisture, "envelope.condensationRisk"),
          wetSurface: dry.moisture.outcome.success
            ? dry.moisture.outcome.samples
                .filter(
                  (sample: IAutoMovieAnalysisSample): boolean =>
                    sample.value <= 0,
                )
                .map((sample: IAutoMovieAnalysisSample): string => sample.id)
            : [],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "safe") &&
          typeof observed["safe"] === "number" &&
          nclose(observed["safe"], 0) &&
          Object.hasOwn(observed, "atRisk") &&
          typeof observed["atRisk"] === "number" &&
          nclose(observed["atRisk"], 1) &&
          Object.hasOwn(observed, "wetSurface") &&
          Array.isArray(observed["wetSurface"]) &&
          observed["wetSurface"].length === 1 &&
          observed["wetSurface"][0] === "glazing"
        );
      })(), "raising the indoor humidity puts exactly the coldest surface at risk");
    const isothermal: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({
      instant: "afternoon",
      indoor: { airTemperature: 5, relativeHumidity: 0.5 },
    });
    assert.ok(((): boolean => {
        const observed: {
          heatLoss: number | null;
          share: string;
          warnings: string[];
          surface: number | null;
        } = {
          heatLoss: of(isothermal.thermal, "envelope.heatLoss"),
          share: statusOf(isothermal.thermal, "envelope.thermalBridgeShare"),
          warnings: isothermal.thermal.outcome.success
            ? isothermal.thermal.outcome.warnings.map(
                (warning: IAutoMovieAnalysisWarning): string => warning.code,
              )
            : [],
          surface: of(isothermal.thermal, "envelope.surfaceTemperature"),
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 4 &&
          Object.hasOwn(observed, "heatLoss") &&
          typeof observed["heatLoss"] === "number" &&
          nclose(observed["heatLoss"], 0) &&
          Object.hasOwn(observed, "share") &&
          observed["share"] === "not-run" &&
          Object.hasOwn(observed, "warnings") &&
          Array.isArray(observed["warnings"]) &&
          observed["warnings"].length === 1 &&
          observed["warnings"][0] === "reverse-heat-flow" &&
          Object.hasOwn(observed, "surface") &&
          typeof observed["surface"] === "number" &&
          nclose(observed["surface"], 5)
        );
      })(), "indoor air at the outdoor temperature has no heat flow to apportion");
    const bone: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({ indoor: { airTemperature: 20, relativeHumidity: 0 } });
    assert.deepEqual({
        statuses: metrics(bone.moisture).map(
          (metric: IAutoMovieAnalysisMetric): string[] => [
            metric.key,
            metric.status,
          ],
        ),
        samples: bone.moisture.outcome.success
          ? bone.moisture.outcome.samples
          : null,
        thermalStillSolved: bone.thermal.outcome.success
          ? "solved"
          : bone.thermal.outcome.type,
      }, {
        statuses: [
          ["space.dewPoint", "not-run"],
          ["envelope.condensationMargin", "not-run"],
          ["envelope.condensationMargin.min", "not-run"],
          ["envelope.condensationRisk", "not-run"],
          ["envelope.interstitialCondensation", "unsupported"],
        ],
        samples: [],
        thermalStillSolved: "solved",
      }, "air with no humidity has no dew point, so every moisture metric gaps");
    const unbounded: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({ instant: null });
    const dark: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({ instant: "night" });
    assert.deepEqual({
        noInstant: [
          unbounded.thermal.outcome.success
            ? "solved"
            : unbounded.thermal.outcome.type,
          unbounded.moisture.outcome.success
            ? "solved"
            : unbounded.moisture.outcome.type,
          !unbounded.thermal.outcome.success &&
          unbounded.thermal.outcome.type === "not-run"
            ? unbounded.thermal.outcome.reason.includes(
                "no environmental instant",
              )
            : false,
        ],
        noTemperature: [
          dark.thermal.outcome.success ? "solved" : dark.thermal.outcome.type,
          dark.moisture.outcome.success ? "solved" : dark.moisture.outcome.type,
          !dark.thermal.outcome.success && dark.thermal.outcome.type === "not-run"
            ? dark.thermal.outcome.reason.includes(
                'instant "night" declares no outdoor air temperature',
              )
            : false,
        ],
      }, {
        noInstant: ["not-run", "not-run", true],
        noTemperature: ["not-run", "not-run", true],
      }, "a missing exterior boundary condition is not-run, never assumed");
    function airRequest(
      overrides: Partial<IAutoMovieSpaceAirRequest> = {},
    ): IAutoMovieSpaceAirRequest {
      return {
        id: "hall-air",
        subject: "space:hall",
        inputRevision: "r7",
        volume: 100,
        supplyFlow: 0.05,
        occupants: 4,
        occupantCarbonDioxide: 5e-6,
        outdoorCarbonDioxide: 400,
        targets: [],
        ...overrides,
      };
    }
    function air(
      overrides: Partial<IAutoMovieSpaceAirRequest> = {},
    ): IAutoMovieAnalysisRun {
      return AutoMovieEngineAnalysis.spaceAir({ request: airRequest(overrides) });
    }
    const ventilated: IAutoMovieAnalysisRun = air();
    assert.ok(((): boolean => {
        const observed: {
          domain: AutoMovieAnalysisDomain;
          changes: number | null;
          perPerson: number | null;
          steadyState: number | null;
          velocity: string;
          stagnation: string;
          samples: IAutoMovieAnalysisSample[] | null;
          stagnationReason: boolean;
        } = {
          domain: ventilated.domain,
          changes: of(ventilated, "space.airChangeRate"),
          perPerson: of(ventilated, "space.freshAirPerOccupant"),
          steadyState: of(ventilated, "space.carbonDioxide.steadyState"),
          velocity: statusOf(ventilated, "space.airVelocity.mean"),
          stagnation: statusOf(ventilated, "space.stagnationVolumeFraction"),
          samples: ventilated.outcome.success ? ventilated.outcome.samples : null,
          stagnationReason: ventilated.outcome.success
            ? (
                ventilated.outcome.metrics.find(
                  (metric: IAutoMovieAnalysisMetric): boolean =>
                    metric.key === "space.stagnationVolumeFraction",
                )?.gap?.reason ?? ""
              ).includes("computes none")
            : false,
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 8 &&
          Object.hasOwn(observed, "domain") &&
          observed["domain"] === "air" &&
          Object.hasOwn(observed, "changes") &&
          typeof observed["changes"] === "number" &&
          nclose(observed["changes"], 1.8) &&
          Object.hasOwn(observed, "perPerson") &&
          typeof observed["perPerson"] === "number" &&
          nclose(observed["perPerson"], 12.5) &&
          Object.hasOwn(observed, "steadyState") &&
          typeof observed["steadyState"] === "number" &&
          nclose(observed["steadyState"], 800) &&
          Object.hasOwn(observed, "velocity") &&
          observed["velocity"] === "unsupported" &&
          Object.hasOwn(observed, "stagnation") &&
          observed["stagnation"] === "unsupported" &&
          Object.hasOwn(observed, "samples") &&
          Array.isArray(observed["samples"]) &&
          observed["samples"].length === 0 &&
          Object.hasOwn(observed, "stagnationReason") &&
          observed["stagnationReason"] === true
        );
      })(), "ventilation answers the zone balance and refuses to answer the flow field");
    assert.ok(((): boolean => {
        const observed: {
          noFlow: string[];
          noOccupants: (string | number | null)[];
          sealed: (string | number | null)[];
          sealedReasons: string[];
        } = {
          noFlow: [
            statusOf(air({ supplyFlow: null }), "space.airChangeRate"),
            statusOf(air({ supplyFlow: null }), "space.freshAirPerOccupant"),
            statusOf(
              air({ supplyFlow: null }),
              "space.carbonDioxide.steadyState",
            ),
          ],
          noOccupants: [
            of(air({ occupants: 0 }), "space.airChangeRate"),
            statusOf(air({ occupants: 0 }), "space.freshAirPerOccupant"),
            of(air({ occupants: 0 }), "space.carbonDioxide.steadyState"),
          ],
          sealed: [
            of(air({ supplyFlow: 0 }), "space.airChangeRate"),
            statusOf(air({ supplyFlow: 0 }), "space.carbonDioxide.steadyState"),
          ],
          sealedReasons: [
            air({ supplyFlow: 0 }),
            air({ supplyFlow: 0, occupants: 0 }),
            air({ supplyFlow: 0, occupantCarbonDioxide: 0 }),
          ]
            .map((run: IAutoMovieAnalysisRun): string =>
              run.outcome.success
                ? (run.outcome.metrics.find(
                    (metric: IAutoMovieAnalysisMetric): boolean =>
                      metric.key === "space.carbonDioxide.steadyState",
                  )?.gap?.reason ?? "")
                : "",
            )
            .map((reason: string): string =>
              reason.includes("rises without bound")
                ? "accumulates"
                : reason.includes("stays wherever it starts")
                  ? "undetermined"
                  : reason,
            ),
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 4 &&
          Object.hasOwn(observed, "noFlow") &&
          Array.isArray(observed["noFlow"]) &&
          observed["noFlow"].length === 3 &&
          observed["noFlow"][0] === "not-run" &&
          observed["noFlow"][1] === "not-run" &&
          observed["noFlow"][2] === "not-run" &&
          Object.hasOwn(observed, "noOccupants") &&
          Array.isArray(observed["noOccupants"]) &&
          observed["noOccupants"].length === 3 &&
          typeof observed["noOccupants"][0]! === "number" &&
          nclose(observed["noOccupants"][0]!, 1.8) &&
          observed["noOccupants"][1] === "not-run" &&
          typeof observed["noOccupants"][2]! === "number" &&
          nclose(observed["noOccupants"][2]!, 400) &&
          Object.hasOwn(observed, "sealed") &&
          Array.isArray(observed["sealed"]) &&
          observed["sealed"].length === 2 &&
          typeof observed["sealed"][0]! === "number" &&
          nclose(observed["sealed"][0]!, 0) &&
          observed["sealed"][1] === "not-run" &&
          Object.hasOwn(observed, "sealedReasons") &&
          Array.isArray(observed["sealedReasons"]) &&
          observed["sealedReasons"].length === 3 &&
          observed["sealedReasons"][0] === "accumulates" &&
          observed["sealedReasons"][1] === "undetermined" &&
          observed["sealedReasons"][2] === "undetermined"
        );
      })(), "a space that declares no flow or nobody in it gaps rather than divides");
    assert.deepEqual({
        envelope: statusOf(
          study({
            targets: [
              {
                key: "envelope.heatLoss",
                unit: "W",
                value: 500,
                comparison: "at-most",
              },
            ],
          }).thermal,
          "envelope.heatLoss",
        ),
        ventilation: statusOf(
          air({
            targets: [
              {
                key: "space.airChangeRate",
                unit: "1/h",
                value: 2,
                comparison: "at-least",
              },
            ],
          }),
          "space.airChangeRate",
        ),
      }, { envelope: "meets", ventilation: "misses" }, "declared targets judge the envelope and the ventilation in their own units");
    function warningsOf(run: IAutoMovieAnalysisRun): [string, string | null][] {
      return run.outcome.success
        ? run.outcome.warnings.map(
            (warning: IAutoMovieAnalysisWarning): [string, string | null] => [
              warning.code,
              warning.subject,
            ],
          )
        : [];
    }
    // Heat and moisture are two runs of one study, so a dew-point target must not
    // read as unmatched merely because the thermal run has no such metric. A key
    // neither run reports is unmatched on both.
    const crossDomain: {
      thermal: IAutoMovieAnalysisRun;
      moisture: IAutoMovieAnalysisRun;
    } = study({
      targets: [
        {
          key: "space.dewPoint",
          unit: "degC",
          value: 12,
          comparison: "at-most",
        },
        {
          key: "envelope.airtightness",
          unit: "1/h",
          value: 3,
          comparison: "at-most",
        },
      ],
    });
    const ventilationKey: IAutoMovieAnalysisRun = air({
      targets: [
        {
          key: "space.draughtRating",
          unit: "ratio",
          value: 0.15,
          comparison: "at-most",
        },
      ],
    });
    assert.deepEqual({
        thermal: warningsOf(crossDomain.thermal),
        moisture: warningsOf(crossDomain.moisture),
        dewPointJudged: statusOf(crossDomain.moisture, "space.dewPoint"),
        ventilation: warningsOf(ventilationKey),
      }, {
        thermal: [["target-key-unknown", "envelope.airtightness"]],
        moisture: [["target-key-unknown", "envelope.airtightness"]],
        dewPointJudged: "meets",
        ventilation: [["target-key-unknown", "space.draughtRating"]],
      }, "a target no run of the study reports is stated on every run of it");
    {
        assert.deepEqual(namedFacts([
            [
              "unknown instant",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } => study({ instant: "dawn" }),
                  "which the environment context does not declare",
                ),
            ],
            [
              "out of range indoor humidity",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      indoor: { airTemperature: 20, relativeHumidity: 1.2 },
                    }),
                  "indoor relative humidity must be a fraction",
                ),
            ],
            [
              "no assembly",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } => study({ assemblies: [], bridges: [] }),
                  "at least one assembly",
                ),
            ],
            [
              "too many assemblies",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      assemblies: Array.from(
                        { length: AutoMovieEngineAnalysisMaxSamples + 1 },
                        (
                          _: unknown,
                          index: number,
                        ): {
                          id: string;
                          boundary: string;
                          layers: readonly IAutoMovieEnvelopeLayer[];
                          interiorFilm: number;
                          exteriorFilm: number;
                          area: number;
                          position: IAutoMovieVector3;
                        } => ({ ...wall, id: `wall-${index}` }),
                      ),
                      bridges: [],
                    }),
                  "may not exceed 4096",
                ),
            ],
            [
              "duplicated assembly",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } => study({ assemblies: [wall, wall], bridges: [] }),
                  'envelope assembly "wall" is declared twice',
                ),
            ],
            [
              "non-positive film resistance",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      assemblies: [{ ...wall, interiorFilm: 0 }],
                      bridges: [],
                    }),
                  "interiorFilm must be above zero",
                ),
            ],
            [
              "non-positive area",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } => study({ assemblies: [{ ...wall, area: -1 }], bridges: [] }),
                  "area must be above zero",
                ),
            ],
            [
              "no layer",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } => study({ assemblies: [{ ...wall, layers: [] }], bridges: [] }),
                  "must declare at least one layer",
                ),
            ],
            [
              "duplicated layer",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      assemblies: [
                        {
                          ...wall,
                          layers: [
                            { id: "core", thickness: 0.1, conductivity: 1 },
                            { id: "core", thickness: 0.1, conductivity: 1 },
                          ],
                        },
                      ],
                      bridges: [],
                    }),
                  "is declared twice",
                ),
            ],
            [
              "non-positive conductivity",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      assemblies: [
                        {
                          ...wall,
                          layers: [{ id: "core", thickness: 0.1, conductivity: 0 }],
                        },
                      ],
                      bridges: [],
                    }),
                  "conductivity must be above zero",
                ),
            ],
            [
              "duplicated bridge",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      bridges: [
                        {
                          id: "b",
                          assembly: "wall",
                          linearTransmittance: 0.1,
                          length: 1,
                        },
                        {
                          id: "b",
                          assembly: "wall",
                          linearTransmittance: 0.1,
                          length: 1,
                        },
                      ],
                    }),
                  'thermal bridge "b" is declared twice',
                ),
            ],
            [
              "bridge on nothing",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      bridges: [
                        {
                          id: "b",
                          assembly: "roof",
                          linearTransmittance: 0.1,
                          length: 1,
                        },
                      ],
                    }),
                  "which the study does not declare",
                ),
            ],
            [
              "negative bridge transmittance",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      bridges: [
                        {
                          id: "b",
                          assembly: "wall",
                          linearTransmittance: -1,
                          length: 1,
                        },
                      ],
                    }),
                  "linear transmittance must be at or above zero",
                ),
            ],
            [
              "non-positive bridge length",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      bridges: [
                        {
                          id: "b",
                          assembly: "wall",
                          linearTransmittance: 0.1,
                          length: 0,
                        },
                      ],
                    }),
                  "length must be above zero",
                ),
            ],
            [
              "duplicated envelope target",
              (): boolean =>
                throwsError(
                  (): {
                    thermal: IAutoMovieAnalysisRun;
                    moisture: IAutoMovieAnalysisRun;
                  } =>
                    study({
                      targets: [
                        {
                          key: "envelope.heatLoss",
                          unit: "W",
                          value: 1,
                          comparison: "at-most",
                        },
                        {
                          key: "envelope.heatLoss",
                          unit: "W",
                          value: 2,
                          comparison: "at-most",
                        },
                      ],
                    }),
                  "declared more than once",
                ),
            ],
            [
              "blank ventilation id",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => air({ subject: " " }),
                  "non-blank subject",
                ),
            ],
            [
              "non-positive volume",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => air({ volume: 0 }),
                  "space volume must be above zero",
                ),
            ],
            [
              "negative supply flow",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => air({ supplyFlow: -1 }),
                  "supply flow must be null or at or above zero",
                ),
            ],
            [
              "fractional occupancy",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => air({ occupants: 1.5 }),
                  "occupancy must be a whole number",
                ),
            ],
            [
              "negative generation",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun => air({ occupantCarbonDioxide: -1 }),
                  "occupantCarbonDioxide must be at or above zero",
                ),
            ],
            [
              "duplicated ventilation target",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisRun =>
                    air({
                      targets: [
                        {
                          key: "space.airChangeRate",
                          unit: "1/h",
                          value: 1,
                          comparison: "at-least",
                        },
                        {
                          key: "space.airChangeRate",
                          unit: "1/h",
                          value: 2,
                          comparison: "at-least",
                        },
                      ],
                    }),
                  "declared more than once",
                ),
            ],
            [
              "a dew point of air with none",
              (): boolean =>
                throwsError(
                  (): number => AutoMovieEngineEnvironment.dewPoint(20, 0),
                  "relative humidity within (0, 1]",
                ),
            ],
            [
              "a dew point of saturated air",
              (): boolean =>
                nclose(AutoMovieEngineEnvironment.dewPoint(20, 1), 20, 1e-9),
            ],
          ]), {
            "unknown instant": true,
            "out of range indoor humidity": true,
            "no assembly": true,
            "too many assemblies": true,
            "duplicated assembly": true,
            "non-positive film resistance": true,
            "non-positive area": true,
            "no layer": true,
            "duplicated layer": true,
            "non-positive conductivity": true,
            "duplicated bridge": true,
            "bridge on nothing": true,
            "negative bridge transmittance": true,
            "non-positive bridge length": true,
            "duplicated envelope target": true,
            "blank ventilation id": true,
            "non-positive volume": true,
            "negative supply flow": true,
            "fractional occupancy": true,
            "negative generation": true,
            "duplicated ventilation target": true,
            "a dew point of air with none": true,
            "a dew point of saturated air": true,
          }, "every malformed study is refused at its own message");
    }
  });
});

describe("AutoMovieEngineAnalysis room acoustics", (): void => {
  /**
   * Compute broadband room absorption, reverberation, receiver level and composite partition loss while retaining diffuse-field and numerical-range gaps.
   *
   * Scenarios:
   * 1. The declared room reports the Sabine absorption, reverberation time, room constant, receiver level and composite transmission loss by hand arithmetic, with one field sample per receiver.
   * 2. Speech intelligibility is `unsupported` inside an otherwise solved run.
   * 3. A room with no source, and a room with sources but no receiver, gap the level metrics with their own distinct reasons.
   * 4. Perfectly absorbent and reflective rooms gap reverberation time, room constant and level while retaining absorption area; absorption 0.99 still reports the tested reverberation time and room constant.
   * 5. A study with no partition, and one whose partitions transmit nothing at all, gap the composite loss instead of reporting infinity.
   * 6. Declared targets judge the reverberation time in its own unit.
   * 7. A target naming a metric the study never reports is warned about, while a target on a reported-but-unsupported metric is left to that metric's gap.
   * 8. Every malformed room in the existing table is refused at its own message fragment, including a receiver on a source and negative partition transmission loss.
   * 9. A source whose power overflows double precision gaps the level with a reason naming the overflow rather than calling the room silent.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls analyzeAcoustics through the ordered parts and checks returned absorption/reverberation/room-constant/transmission values, receiver mean/max/sample levels, categorical gaps/reasons, target verdicts and invalid-input throws. Wrong energy weighting, lost receivers, fabricated infinite levels or silent target omission contradict these observations.
   * @evidence contracts/development/testing.md#independent-expectations Authored 100 m2 at absorption 0.5 gives 50 sabins; literal coefficient 0.161 and volume 100 give 0.322 s and room constant 100. The local source geometry gives 80+10log10(0.06+0.04)=70 dB at original 1e-9 tolerance, while area-weighted 30/10 dB transmissions give 20 dB. Near-full absorption retains 1e-12/1e-9 limits. These stated broadband model equations, categorical literals and malformed-field fragments are independent expectations; shared production sealing is not an impulse response or a measured room oracle.
   * @evidence contracts/development/common.md#meaningful-documentation Checks absorption, reverberation, receiver levels and partition loss for an authored room, then exercises missing emitters or receivers, absorption limits, power overflow and target handling.
   */
  test("compute broadband room absorption, reverberation, receiver level and composite partition loss while retaining diffuse-field and numerical-range gaps", (): void => {
    function request(
      overrides: Partial<IAutoMovieAcousticRequest> = {},
    ): IAutoMovieAcousticRequest {
      return {
        id: "hall-acoustics",
        subject: "space:hall",
        inputRevision: "r7",
        volume: 100,
        surfaces: [{ id: "boundaries", area: 100, absorption: 0.5 }],
        partitions: [
          { id: "wall", area: 10, transmissionLoss: 30 },
          { id: "door", area: 1, transmissionLoss: 10 },
        ],
        sources: [
          {
            id: "fan",
            position: { x: 0, y: 0, z: 0 },
            soundPower: 80,
            directivity: 0.24 * Math.PI,
          },
        ],
        receivers: [{ id: "desk", position: { x: 1, y: 0, z: 0 } }],
        targets: [],
        ...overrides,
      };
    }
    function study(
      overrides: Partial<IAutoMovieAcousticRequest> = {},
    ): IAutoMovieAnalysisRun {
      const result: ReturnType<typeof readStudy> = readStudy(overrides);
      assert.ok(result.success);
      return result.value;
    }
    function readStudy(
      overrides: Partial<IAutoMovieAcousticRequest> = {},
    ): ReturnType<typeof AutoMovieEngineAnalysis.acoustics> {
      return AutoMovieEngineAnalysis.acoustics({ request: request(overrides) });
    }
    function refuses(read: () => ReturnType<typeof readStudy>, reason: string): boolean {
      const result: ReturnType<typeof readStudy> = read();
      return !result.success && result.errors.some((error): boolean => error.reason.includes(reason));
    }
    function metrics(run: IAutoMovieAnalysisRun): IAutoMovieAnalysisMetric[] {
      return run.outcome.success ? run.outcome.metrics : [];
    }
    function of(run: IAutoMovieAnalysisRun, key: string): number | null {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.value ?? null
      );
    }
    function statusOf(run: IAutoMovieAnalysisRun, key: string): string {
      return (
        metrics(run).find(
          (metric: IAutoMovieAnalysisMetric): boolean => metric.key === key,
        )?.status ?? "absent"
      );
    }
    const hall: IAutoMovieAnalysisRun = study();
    const malformed: ReturnType<typeof readStudy> = readStudy({
      volume: 0,
      surfaces: [{ id: "wall", area: -1, absorption: 2 }],
    });
    assert.equal(malformed.success, false);
    assert.equal(malformed.value, null);
    assert.deepEqual(malformed.errors.map(({ path }) => path), [
      "$input.request.volume",
      "$input.request.surfaces[0].area",
      "$input.request.surfaces[0].absorption",
    ]);
    const singular: ReturnType<typeof readStudy> = readStudy({
      receivers: [{ id: "coincident", position: { x: 0, y: 0, z: 0 } }],
    });
    assert.equal(singular.success, false);
    assert.equal(singular.errors[0]?.path, "$input.request.receivers[0].position");
    assert.deepEqual(singular.errors[0]?.location?.point, { x: 0, y: 0, z: 0 });
    assert.ok(singular.value !== null);
    assert.equal(of(singular.value, "room.soundPressureLevel"), null);
    assert.ok(nclose(of(singular.value, "room.reverberationTime")!, 0.322));
    assert.ok(((): boolean => {
        const observed: {
          domain: AutoMovieAnalysisDomain;
          sabine: number;
          absorption: number | null;
          reverberation: number | null;
          constant: number | null;
          transmission: number | null;
          speech: string;
          fields: string[][];
        } = {
          domain: hall.domain,
          sabine: AutoMovieEngineSabineConstant,
          absorption: of(hall, "room.absorptionArea"),
          reverberation: of(hall, "room.reverberationTime"),
          constant: of(hall, "room.constant"),
          transmission: of(hall, "partition.compositeTransmissionLoss"),
          speech: statusOf(hall, "room.speechTransmissionIndex"),
          fields: hall.outcome.success
            ? hall.outcome.samples.map(
                (sample: IAutoMovieAnalysisSample): string[] => [
                  sample.id,
                  sample.key,
                ],
              )
            : [],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 8 &&
          Object.hasOwn(observed, "domain") &&
          observed["domain"] === "acoustic" &&
          Object.hasOwn(observed, "sabine") &&
          typeof observed["sabine"] === "number" &&
          nclose(observed["sabine"], 0.161) &&
          Object.hasOwn(observed, "absorption") &&
          typeof observed["absorption"] === "number" &&
          nclose(observed["absorption"], 50) &&
          Object.hasOwn(observed, "reverberation") &&
          typeof observed["reverberation"] === "number" &&
          nclose(observed["reverberation"], 0.322) &&
          Object.hasOwn(observed, "constant") &&
          typeof observed["constant"] === "number" &&
          nclose(observed["constant"], 100) &&
          Object.hasOwn(observed, "transmission") &&
          typeof observed["transmission"] === "number" &&
          nclose(observed["transmission"], 20) &&
          Object.hasOwn(observed, "speech") &&
          observed["speech"] === "unsupported" &&
          Object.hasOwn(observed, "fields") &&
          Array.isArray(observed["fields"]) &&
          observed["fields"].length === 1 &&
          Array.isArray(observed["fields"][0]!) &&
          observed["fields"][0]!.length === 2 &&
          observed["fields"][0]![0] === "desk" &&
          observed["fields"][0]![1] === "room.soundPressureLevel"
        );
      })(), "the declared room reports Sabine, the room constant and the composite loss");
    assert.deepEqual(namedFacts([
        [
          "level",
          (): boolean =>
            nclose(of(hall, "room.soundPressureLevel") ?? Number.NaN, 70, 1e-9),
        ],
        [
          "max",
          (): boolean =>
            nclose(
              of(hall, "room.soundPressureLevel.max") ?? Number.NaN,
              70,
              1e-9,
            ),
        ],
        [
          "sample",
          (): boolean =>
            nclose(
              hall.outcome.success
                ? (hall.outcome.samples[0]?.value ?? Number.NaN)
                : Number.NaN,
              70,
              1e-9,
            ),
        ],
      ]), { level: true, max: true, sample: true }, "the receiver reads the direct field plus the diffuse field exactly");
    const silent: IAutoMovieAnalysisRun = study({ sources: [] });
    const unheard: IAutoMovieAnalysisRun = study({ receivers: [] });
    assert.ok(((): boolean => {
        const observed: {
          silent: (string | number | boolean | undefined)[];
          unheard: (string | number | boolean | undefined)[];
        } = {
          silent: [
            statusOf(silent, "room.soundPressureLevel"),
            metrics(silent)
              .find(
                (metric: IAutoMovieAnalysisMetric): boolean =>
                  metric.key === "room.soundPressureLevel",
              )
              ?.gap?.reason.includes("no noise source"),
            silent.outcome.success ? silent.outcome.samples.length : -1,
          ],
          unheard: [
            statusOf(unheard, "room.soundPressureLevel.max"),
            metrics(unheard)
              .find(
                (metric: IAutoMovieAnalysisMetric): boolean =>
                  metric.key === "room.soundPressureLevel.max",
              )
              ?.gap?.reason.includes("no receiver"),
            unheard.outcome.success ? unheard.outcome.samples.length : -1,
          ],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 2 &&
          Object.hasOwn(observed, "silent") &&
          Array.isArray(observed["silent"]) &&
          observed["silent"].length === 3 &&
          observed["silent"][0] === "not-run" &&
          observed["silent"][1] === true &&
          typeof observed["silent"][2]! === "number" &&
          nclose(observed["silent"][2]!, 0) &&
          Object.hasOwn(observed, "unheard") &&
          Array.isArray(observed["unheard"]) &&
          observed["unheard"].length === 3 &&
          observed["unheard"][0] === "not-run" &&
          observed["unheard"][1] === true &&
          typeof observed["unheard"][2]! === "number" &&
          nclose(observed["unheard"][2]!, 0)
        );
      })(), "no source and no receiver gap the level metrics for their own reasons");
    const anechoic: IAutoMovieAnalysisRun = study({
      surfaces: [{ id: "boundaries", area: 100, absorption: 1 }],
    });
    const reflective: IAutoMovieAnalysisRun = study({
      surfaces: [{ id: "boundaries", area: 100, absorption: 0 }],
    });
    function reasonOf(
      run: IAutoMovieAnalysisRun,
      key: string,
      phrase: string,
    ): boolean {
      return (
        metrics(run)
          .find((metric: IAutoMovieAnalysisMetric): boolean => metric.key === key)
          ?.gap?.reason.includes(phrase) ?? false
      );
    }
    assert.ok(((): boolean => {
        const observed: {
          anechoic: (string | number | boolean | null)[];
          reflective: (string | number | boolean | null)[];
        } = {
          anechoic: [
            of(anechoic, "room.absorptionArea"),
            statusOf(anechoic, "room.reverberationTime"),
            reasonOf(anechoic, "room.reverberationTime", "absorbs completely"),
            statusOf(anechoic, "room.constant"),
            reasonOf(anechoic, "room.constant", "absorbs completely"),
            statusOf(anechoic, "room.soundPressureLevel"),
          ],
          reflective: [
            of(reflective, "room.absorptionArea"),
            statusOf(reflective, "room.reverberationTime"),
            reasonOf(reflective, "room.reverberationTime", "absorbs anything"),
            statusOf(reflective, "room.constant"),
            reasonOf(reflective, "room.constant", "absorbs anything"),
            statusOf(reflective, "room.soundPressureLevel"),
          ],
        };
        return (
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 2 &&
          Object.hasOwn(observed, "anechoic") &&
          Array.isArray(observed["anechoic"]) &&
          observed["anechoic"].length === 6 &&
          typeof observed["anechoic"][0]! === "number" &&
          nclose(observed["anechoic"][0]!, 100) &&
          observed["anechoic"][1] === "not-run" &&
          observed["anechoic"][2] === true &&
          observed["anechoic"][3] === "not-run" &&
          observed["anechoic"][4] === true &&
          observed["anechoic"][5] === "not-run" &&
          Object.hasOwn(observed, "reflective") &&
          Array.isArray(observed["reflective"]) &&
          observed["reflective"].length === 6 &&
          typeof observed["reflective"][0]! === "number" &&
          nclose(observed["reflective"][0]!, 0) &&
          observed["reflective"][1] === "not-run" &&
          observed["reflective"][2] === true &&
          observed["reflective"][3] === "not-run" &&
          observed["reflective"][4] === true &&
          observed["reflective"][5] === "not-run"
        );
      })(), "a perfectly absorbent and a perfectly reflective room each gap every diffuse-field result");
    // The twin one property away from the anechoic room: absorbing almost
    // everything still leaves a diffuse field, so the decay time is reported. The
    // gap above is keyed on a room that has no diffuse field at all, never on
    // absorption merely being high.
    const nearlyDead: IAutoMovieAnalysisRun = study({
      surfaces: [{ id: "boundaries", area: 100, absorption: 0.99 }],
    });
    assert.deepEqual(namedFacts([
        [
          "reported",
          (): boolean =>
            statusOf(nearlyDead, "room.reverberationTime") === "untargeted",
        ],
        [
          "decay",
          (): boolean =>
            nclose(
              of(nearlyDead, "room.reverberationTime") ?? Number.NaN,
              (0.161 * 100) / 99,
              1e-12,
            ),
        ],
        [
          "constant",
          (): boolean =>
            nclose(of(nearlyDead, "room.constant") ?? Number.NaN, 9900, 1e-9),
        ],
      ]), { reported: true, decay: true, constant: true }, "a room that absorbs almost everything still has a reverberation time");
    const mute: IAutoMovieAnalysisRun = study({
      sources: [
        {
          id: "fan",
          position: { x: 0, y: 0, z: 0 },
          soundPower: -4000,
          directivity: 1,
        },
      ],
    });
    assert.deepEqual({
        level: statusOf(mute, "room.soundPressureLevel"),
        max: statusOf(mute, "room.soundPressureLevel.max"),
        reason: metrics(mute)
          .find(
            (metric: IAutoMovieAnalysisMetric): boolean =>
              metric.key === "room.soundPressureLevel",
          )
          ?.gap?.reason.includes("no acoustic energy at all"),
        samples: mute.outcome.success ? mute.outcome.samples : null,
      }, { level: "not-run", max: "not-run", reason: true, samples: [] }, "a source whose power underflows to no energy leaves a gap, not minus infinity");
    {
        const deafening: IAutoMovieAnalysisRun = study({
          sources: [
            {
              id: "fan",
              position: { x: 0, y: 0, z: 0 },
              soundPower: 4000,
              directivity: 1,
            },
          ],
        });
        assert.deepEqual({
            level: statusOf(deafening, "room.soundPressureLevel"),
            reason: metrics(deafening)
              .find(
                (metric: IAutoMovieAnalysisMetric): boolean =>
                  metric.key === "room.soundPressureLevel",
              )
              ?.gap?.reason.includes("exceeds the range of double precision"),
            samples: deafening.outcome.success ? deafening.outcome.samples : null,
          }, { level: "not-run", reason: true, samples: [] }, "a source whose power overflows leaves a gap that names the overflow, not silence");
        const bare: IAutoMovieAnalysisRun = study({ partitions: [] });
        const perfect: IAutoMovieAnalysisRun = study({
          partitions: [{ id: "vault", area: 10, transmissionLoss: 4000 }],
        });
        assert.deepEqual({
            bare: [
              statusOf(bare, "partition.compositeTransmissionLoss"),
              metrics(bare)
                .find(
                  (metric: IAutoMovieAnalysisMetric): boolean =>
                    metric.key === "partition.compositeTransmissionLoss",
                )
                ?.gap?.reason.includes("declares no partition"),
            ],
            perfect: [
              statusOf(perfect, "partition.compositeTransmissionLoss"),
              metrics(perfect)
                .find(
                  (metric: IAutoMovieAnalysisMetric): boolean =>
                    metric.key === "partition.compositeTransmissionLoss",
                )
                ?.gap?.reason.includes("transmits nothing at all"),
            ],
          }, { bare: ["not-run", true], perfect: ["not-run", true] }, "a room with no partition, or with one that transmits nothing, gaps the composite loss");
        assert.deepEqual({
            met: statusOf(
              study({
                targets: [
                  {
                    key: "room.reverberationTime",
                    unit: "s",
                    value: 0.5,
                    comparison: "at-most",
                  },
                ],
              }),
              "room.reverberationTime",
            ),
            missed: statusOf(
              study({
                targets: [
                  {
                    key: "room.reverberationTime",
                    unit: "s",
                    value: 0.2,
                    comparison: "at-most",
                  },
                ],
              }),
              "room.reverberationTime",
            ),
          }, { met: "meets", missed: "misses" }, "declared targets judge the reverberation time in its own unit");
        function codesOf(run: IAutoMovieAnalysisRun): [string, string | null][] {
          return run.outcome.success
            ? run.outcome.warnings.map(
                (warning: IAutoMovieAnalysisWarning): [string, string | null] => [
                  warning.code,
                  warning.subject,
                ],
              )
            : [];
        }
        const hopeful: IAutoMovieAnalysisRun = study({
          targets: [
            { key: "room.clarity", unit: "dB", value: 0, comparison: "at-least" },
            {
              key: "room.reverberationTime",
              unit: "s",
              value: 0.5,
              comparison: "at-most",
            },
          ],
        });
        // A key the study does report but could not measure is not unknown: that
        // metric already carries its own reason and reaches the report as a gap, so
        // warning about it would name the same absence twice.
        const unmeasured: IAutoMovieAnalysisRun = study({
          targets: [
            {
              key: "room.speechTransmissionIndex",
              unit: "ratio",
              value: 0.6,
              comparison: "at-least",
            },
          ],
        });
        assert.deepEqual({
            unknown: codesOf(hopeful),
            // The target that does name a metric still judges it, so the warning is
            // about the unmatched key alone and not about targets in general.
            judged: statusOf(hopeful, "room.reverberationTime"),
            unmeasured: codesOf(unmeasured),
            unmeasuredStatus: statusOf(unmeasured, "room.speechTransmissionIndex"),
          }, {
            unknown: [["target-key-unknown", "room.clarity"]],
            judged: "meets",
            unmeasured: [],
            unmeasuredStatus: "unsupported",
          }, "a target naming a metric the study never reports is stated, not dropped");
    }
    {
        assert.deepEqual(namedFacts([
            [
              "blank revision",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> => readStudy({ inputRevision: " " }),
                  "non-blank input revision",
                ),
            ],
            [
              "non-positive volume",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> => readStudy({ volume: 0 }),
                  "room volume must be above zero",
                ),
            ],
            [
              "no surface",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> => readStudy({ surfaces: [] }),
                  "at least one absorbing surface",
                ),
            ],
            [
              "duplicated surface",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      surfaces: [
                        { id: "s", area: 1, absorption: 0.5 },
                        { id: "s", area: 1, absorption: 0.5 },
                      ],
                    }),
                  'acoustic surface "s" is declared twice',
                ),
            ],
            [
              "non-positive surface area",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({ surfaces: [{ id: "s", area: 0, absorption: 0.5 }] }),
                  "area must be above zero",
                ),
            ],
            [
              "out of range absorption",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({ surfaces: [{ id: "s", area: 1, absorption: 1.2 }] }),
                  "absorption must be a fraction within [0, 1]",
                ),
            ],
            [
              "duplicated partition",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      partitions: [
                        { id: "p", area: 1, transmissionLoss: 30 },
                        { id: "p", area: 1, transmissionLoss: 30 },
                      ],
                    }),
                  'acoustic partition "p" is declared twice',
                ),
            ],
            [
              "non-positive partition area",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      partitions: [{ id: "p", area: -1, transmissionLoss: 30 }],
                    }),
                  "area must be above zero",
                ),
            ],
            [
              "negative transmission loss",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      partitions: [{ id: "p", area: 1, transmissionLoss: -3 }],
                    }),
                  "transmission loss must be at or above zero",
                ),
            ],
            [
              "duplicated source",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      sources: [
                        {
                          id: "s",
                          position: { x: 0, y: 0, z: 0 },
                          soundPower: 80,
                          directivity: 1,
                        },
                        {
                          id: "s",
                          position: { x: 0, y: 0, z: 0 },
                          soundPower: 80,
                          directivity: 1,
                        },
                      ],
                    }),
                  'acoustic source "s" is declared twice',
                ),
            ],
            [
              "non-positive directivity",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      sources: [
                        {
                          id: "s",
                          position: { x: 0, y: 0, z: 0 },
                          soundPower: 80,
                          directivity: 0,
                        },
                      ],
                    }),
                  "directivity must be above zero",
                ),
            ],
            [
              "too many receivers",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      receivers: Array.from(
                        { length: AutoMovieEngineAnalysisMaxSamples + 1 },
                        (
                          _: unknown,
                          index: number,
                        ): {
                          id: string;
                          position: { x: number; y: number; z: number };
                        } => ({
                          id: `r${index}`,
                          position: { x: index + 1, y: 0, z: 0 },
                        }),
                      ),
                    }),
                  "may not exceed 4096",
                ),
            ],
            [
              "duplicated receiver",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      receivers: [
                        { id: "r", position: { x: 1, y: 0, z: 0 } },
                        { id: "r", position: { x: 2, y: 0, z: 0 } },
                      ],
                    }),
                  'acoustic receiver "r" is declared twice',
                ),
            ],
            [
              "a receiver standing on a source",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      receivers: [{ id: "r", position: { x: 0, y: 0, z: 0 } }],
                    }),
                  "where the inverse square law has no value",
                ),
            ],
            [
              "duplicated target",
              (): boolean =>
                refuses(
                  (): ReturnType<typeof readStudy> =>
                    readStudy({
                      targets: [
                        {
                          key: "room.reverberationTime",
                          unit: "s",
                          value: 1,
                          comparison: "at-most",
                        },
                        {
                          key: "room.reverberationTime",
                          unit: "s",
                          value: 2,
                          comparison: "at-most",
                        },
                      ],
                    }),
                  "declared more than once",
                ),
            ],
          ]), {
            "blank revision": true,
            "non-positive volume": true,
            "no surface": true,
            "duplicated surface": true,
            "non-positive surface area": true,
            "out of range absorption": true,
            "duplicated partition": true,
            "non-positive partition area": true,
            "negative transmission loss": true,
            "duplicated source": true,
            "non-positive directivity": true,
            "too many receivers": true,
            "duplicated receiver": true,
            "a receiver standing on a source": true,
            "duplicated target": true,
          }, "every malformed room is refused at its own message");
    }
  });
});

describe("AutoMovieEngineAnalysis run contract", (): void => {
  /**
   * Seal and validate analysis artifacts, resolve metric targets and summarize required domains without confusing absence with a passing measurement.
   *
   * Scenarios:
   * 1. A sealed run validates and re-seals identically; the authored forged digest and changed metric with its original seal are refused.
   * 2. Identity fields have refusing twins: blank subject and revision, blank solver version and model, and a settings digest that is not one.
   * 3. A solved run with no metric is refused, and so is a duplicated metric key.
   * 4. A metric with no value must carry a reason and a remedy, must be `unsupported` or `not-run`, and may carry neither target nor comparison.
   * 5. A metric with a value may carry no gap, must not be `unsupported` or `not-run`, must carry both target and comparison when it judges, and must agree with its own comparison in both directions.
   * 6. A sample may only field a metric of the same run that produced a value; an unknown key, a gapped key, a duplicate id and an over-bound grid are each refused.
   * 7. Warnings must carry a nonblank code and detail, and a subject that is null or a nonblank string.
   * 8. The metric builder resolves declared targets in both directions, drops a target declared in the wrong unit with a warning rather than comparing across units, and refuses a value with a gap and a gap-less absence.
   * 9. Declared targets are refused at the door for a blank key, a blank unit and a duplicated key.
   * 10. A report is `meets` only when every required domain answered this revision, every metric produced a value and every target held; a miss, a stale run, an unsupported run, a not-run run, a gapped metric and an unanswered required domain each change that.
   * 11. The report bounds its gap list and counts the remainder, and refuses to exist over no required domain at all.
   * 12. Moving the authored newline or `|` between adjacent run identity fields or listed report gap fields changes the corresponding digest.
   * 13. Nonfinite measurements, targets and spatial samples are refused at
   *     their fields before sealing. A finite run keeps its fixed digest.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the metric builder, target admission, seal and validator. Nonfinite metric, target and sample values or coordinates reach the same refusal paths in the seal and validator. The summary exercises domain verdicts and bounded gaps.
   * @evidence contracts/development/testing.md#independent-expectations Authored measurements 0.8/1.2 and targets 1/0.5 determine inclusive verdicts; explicit six-domain accounting, five refused runs and maxGaps 2 determine listed gaps and omitted count 3. Full plain-data metric records use sameProductData with numeric tolerance zero, while malformed drafts receive the product digest solely to isolate semantic admission. Specified edit and separator-relocation relations check seal sensitivity, without independently proving SHA-256, every possible collision or solver accuracy.
   * @evidence contracts/development/common.md#meaningful-documentation Distinguishes finite and unavailable metrics, malformed numeric fields, target units and a changed seal. Exercises sample bounds and the effects of missing, stale and gapped required domains.
   */
  test("seal and validate analysis artifacts, resolve metric targets and summarize required domains without confusing absence with a passing measurement", (): void => {
    function digest(fill: string): `sha256:${string}` {
      return `sha256:${fill.repeat(64)}`;
    }
    function measured(
      overrides: Partial<IAutoMovieAnalysisMetric> = {},
    ): IAutoMovieAnalysisMetric {
      return {
        key: "room.reverberationTime",
        unit: "s",
        value: 0.8,
        target: null,
        comparison: null,
        status: "untargeted",
        gap: null,
        ...overrides,
      };
    }
    function draft(
      overrides: Partial<Omit<IAutoMovieAnalysisRun, "digest">> = {},
    ): Omit<IAutoMovieAnalysisRun, "digest"> {
      return {
        version: 1,
        protocol: "automovie.analysis-run.v1",
        id: "hall-acoustics",
        domain: "acoustic",
        subject: "space:hall",
        inputRevision: "r7",
        solver: { id: "solver", version: "1", model: "Sabine" },
        settings: digest("1"),
        outcome: {
          success: true,
          metrics: [measured()],
          samples: [],
          warnings: [],
        },
        ...overrides,
      };
    }
    function check(
      overrides: Partial<Omit<IAutoMovieAnalysisRun, "digest">> = {},
    ): IAutoMovieConstraintValidation {
      return AutoMovieEngineAnalysis.validateAnalysisRun({
        run: sealedAnalysisRun(draft(overrides)),
      });
    }
    function solved(
      metrics: IAutoMovieAnalysisMetric[],
      samples: IAutoMovieAnalysisSample[] = [],
      warnings: IAutoMovieAnalysisWarning[] = [],
    ): IAutoMovieConstraintValidation {
      return check({ outcome: { success: true, metrics, samples, warnings } });
    }
    const sealed: IAutoMovieAnalysisRun = AutoMovieEngineAnalysis.sealAnalysisRun(
      {
        id: "hall-acoustics",
        domain: "acoustic",
        subject: "space:hall",
        inputRevision: "r7",
        solver: { id: "solver", version: "1", model: "Sabine" },
        settings: "volume=100",
        outcome: {
          success: true,
          metrics: [measured()],
          samples: [],
          warnings: [],
        },
      },
    );
    const resealed: IAutoMovieAnalysisRun =
      AutoMovieEngineAnalysis.sealAnalysisRun({
        id: "hall-acoustics",
        domain: "acoustic",
        subject: "space:hall",
        inputRevision: "r7",
        solver: { id: "solver", version: "1", model: "Sabine" },
        settings: "volume=100",
        outcome: {
          success: true,
          metrics: [measured()],
          samples: [],
          warnings: [],
        },
      });
    assert.deepEqual({
        clean: AutoMovieEngineAnalysis.validateAnalysisRun({ run: sealed }),
        stable: sealed.digest === resealed.digest,
        forgedSeal: hasViolation(
          AutoMovieEngineAnalysis.validateAnalysisRun({
            run: { ...sealed, digest: digest("a") },
          }),
          "type",
          "$input.digest",
        ),
        forgedContents: hasViolation(
          AutoMovieEngineAnalysis.validateAnalysisRun({
            run: {
              ...sealed,
              outcome: {
                success: true,
                metrics: [measured({ value: 0.4 })],
                samples: [],
                warnings: [],
              },
            },
          }),
          "type",
          "$input.digest",
        ),
        current: AutoMovieEngineAnalysis.validateAnalysisRun({
          run: sealed,
          revision: "r7",
        }).success,
        stale: hasViolation(
          AutoMovieEngineAnalysis.validateAnalysisRun({
            run: sealed,
            revision: "r8",
          }),
          "type",
          "$input.inputRevision",
        ),
        refusesInvalid: throwsError(
          (): IAutoMovieAnalysisRun =>
            AutoMovieEngineAnalysis.sealAnalysisRun({
              id: "empty",
              domain: "acoustic",
              subject: "space:hall",
              inputRevision: "r7",
              solver: { id: "solver", version: "1", model: "Sabine" },
              settings: "none",
              outcome: {
                success: true,
                metrics: [],
                samples: [],
                warnings: [],
              },
            }),
          "at least one metric",
        ),
      }, {
        clean: { success: true, value: null },
        stable: true,
        forgedSeal: true,
        forgedContents: true,
        current: true,
        stale: true,
        refusesInvalid: true,
      }, "a sealed run validates, re-seals identically, and refuses every edit");
    // Each pair below holds the same characters in a different split between two
    // adjacent fields, so only a canonical text that delimits every field keeps
    // the two runs apart.
    assert.deepEqual({
        solver:
          AutoMovieEngineAnalysis.analysisRunDigest(
            draft({ solver: { id: "a|b", version: "1", model: "m" } }),
          ) !==
          AutoMovieEngineAnalysis.analysisRunDigest(
            draft({ solver: { id: "a", version: "b|1", model: "m" } }),
          ),
        header:
          AutoMovieEngineAnalysis.analysisRunDigest(
            draft({ subject: "space:hall\nr7", inputRevision: "r8" }),
          ) !==
          AutoMovieEngineAnalysis.analysisRunDigest(
            draft({ subject: "space:hall", inputRevision: "r7\nr8" }),
          ),
      }, { solver: true, header: true }, "moving a separator across a field boundary changes the run digest");
    assert.deepEqual(namedFacts([
        [
          "blank subject",
          (): boolean =>
            hasViolation(check({ subject: "" }), "type", "$input.subject"),
        ],
        [
          "blank revision",
          (): boolean =>
            hasViolation(
              check({ inputRevision: "  " }),
              "type",
              "$input.inputRevision",
            ),
        ],
        [
          "blank solver version",
          (): boolean =>
            hasViolation(
              check({ solver: { id: "s", version: " ", model: "m" } }),
              "type",
              "$input.solver.version",
            ),
        ],
        [
          "blank solver model",
          (): boolean =>
            hasViolation(
              check({ solver: { id: "s", version: "1", model: "" } }),
              "type",
              "$input.solver.model",
            ),
        ],
        [
          "settings digest",
          (): boolean =>
            hasViolation(
              check({
                settings: "sha256:not-a-digest" as unknown as `sha256:${string}`,
              }),
              "type",
              "$input.settings",
            ),
        ],
        [
          "unsupported without a reason",
          (): boolean =>
            hasViolation(
              check({
                outcome: {
                  success: false,
                  type: "unsupported",
                  reason: " ",
                  remedy: "bind one",
                },
              }),
              "type",
              "$input.outcome.reason",
            ),
        ],
        [
          "not-run without a remedy",
          (): boolean =>
            hasViolation(
              check({
                outcome: {
                  success: false,
                  type: "not-run",
                  reason: "no input",
                  remedy: "",
                },
              }),
              "type",
              "$input.outcome.remedy",
            ),
        ],
        [
          "not-run stated in full",
          (): boolean =>
            check({
              outcome: {
                success: false,
                type: "not-run",
                reason: "no exterior boundary condition",
                remedy: "declare the outdoor air temperature",
              },
            }).success,
        ],
        [
          "no metric at all",
          (): boolean =>
            hasViolation(solved([]), "range", "$input.outcome.metrics"),
        ],
        [
          "duplicate metric key",
          (): boolean =>
            hasViolation(
              solved([measured(), measured({ value: 0.9 })]),
              "type",
              "$input.outcome.metrics[1].key",
            ),
        ],
        [
          "blank metric key",
          (): boolean =>
            hasViolation(
              solved([measured({ key: " " })]),
              "type",
              "$input.outcome.metrics[0].key",
            ),
        ],
        [
          "blank metric unit",
          (): boolean =>
            hasViolation(
              solved([measured({ unit: "" })]),
              "type",
              "$input.outcome.metrics[0].unit",
            ),
        ],
      ]), {
        "blank subject": true,
        "blank revision": true,
        "blank solver version": true,
        "blank solver model": true,
        "settings digest": true,
        "unsupported without a reason": true,
        "not-run without a remedy": true,
        "not-run stated in full": true,
        "no metric at all": true,
        "duplicate metric key": true,
        "blank metric key": true,
        "blank metric unit": true,
      }, "every identity field of a run has a refusing twin");
    const gap: { reason: string; remedy: string } = {
      reason: "no solver",
      remedy: "bind one",
    };
    function absent(
      overrides: Partial<IAutoMovieAnalysisMetric> = {},
    ): IAutoMovieAnalysisMetric {
      return measured({ value: null, status: "not-run", gap, ...overrides });
    }
    assert.deepEqual(namedFacts([
        ["not-run in full", (): boolean => solved([absent()]).success],
        [
          "unsupported in full",
          (): boolean => solved([absent({ status: "unsupported" })]).success,
        ],
        [
          "absent but claiming a verdict",
          (): boolean =>
            hasViolation(
              solved([absent({ status: "meets" })]),
              "type",
              "$input.outcome.metrics[0].status",
            ),
        ],
        [
          "absent with no gap",
          (): boolean =>
            hasViolation(
              solved([measured({ value: null, status: "not-run", gap: null })]),
              "type",
              "$input.outcome.metrics[0].gap",
            ),
        ],
        [
          "absent with a blank reason",
          (): boolean =>
            hasViolation(
              solved([absent({ gap: { reason: " ", remedy: "bind one" } })]),
              "type",
              "$input.outcome.metrics[0].gap.reason",
            ),
        ],
        [
          "absent with a blank remedy",
          (): boolean =>
            hasViolation(
              solved([absent({ gap: { reason: "no solver", remedy: "" } })]),
              "type",
              "$input.outcome.metrics[0].gap.remedy",
            ),
        ],
        [
          "absent with a target",
          (): boolean =>
            hasViolation(
              solved([absent({ target: 1 })]),
              "type",
              "$input.outcome.metrics[0].target",
            ),
        ],
        [
          "absent with a comparison",
          (): boolean =>
            hasViolation(
              solved([absent({ comparison: "at-most" })]),
              "type",
              "$input.outcome.metrics[0].comparison",
            ),
        ],
      ]), {
        "not-run in full": true,
        "unsupported in full": true,
        "absent but claiming a verdict": true,
        "absent with no gap": true,
        "absent with a blank reason": true,
        "absent with a blank remedy": true,
        "absent with a target": true,
        "absent with a comparison": true,
      }, "an absent measurement must stay visibly absent");
    assert.deepEqual(namedFacts([
        [
          "value beside a gap",
          (): boolean =>
            hasViolation(
              solved([measured({ gap })]),
              "type",
              "$input.outcome.metrics[0].gap",
            ),
        ],
        [
          "untargeted with a target",
          (): boolean =>
            hasViolation(
              solved([measured({ target: 1 })]),
              "type",
              "$input.outcome.metrics[0].target",
            ),
        ],
        [
          "untargeted with a comparison",
          (): boolean =>
            hasViolation(
              solved([measured({ comparison: "at-most" })]),
              "type",
              "$input.outcome.metrics[0].target",
            ),
        ],
        [
          "value claiming to be unmeasured",
          (): boolean =>
            hasViolation(
              solved([measured({ status: "not-run", gap: null })]),
              "type",
              "$input.outcome.metrics[0].status",
            ),
        ],
        [
          "judging with no target",
          (): boolean =>
            hasViolation(
              solved([measured({ status: "meets", comparison: "at-most" })]),
              "type",
              "$input.outcome.metrics[0].target",
            ),
        ],
        [
          "judging with no comparison",
          (): boolean =>
            hasViolation(
              solved([measured({ status: "meets", target: 1 })]),
              "type",
              "$input.outcome.metrics[0].target",
            ),
        ],
        [
          "claiming to meet what it misses",
          (): boolean =>
            hasViolation(
              solved([
                measured({ status: "meets", target: 0.5, comparison: "at-most" }),
              ]),
              "type",
              "$input.outcome.metrics[0].status",
            ),
        ],
        [
          "claiming to miss what it meets",
          (): boolean =>
            hasViolation(
              solved([
                measured({ status: "misses", target: 1, comparison: "at-most" }),
              ]),
              "type",
              "$input.outcome.metrics[0].status",
            ),
        ],
        [
          "an honest at-most pass",
          (): boolean =>
            solved([
              measured({ status: "meets", target: 1, comparison: "at-most" }),
            ]).success,
        ],
        [
          "an honest at-least failure",
          (): boolean =>
            solved([
              measured({ status: "misses", target: 1, comparison: "at-least" }),
            ]).success,
        ],
      ]), {
        "value beside a gap": true,
        "untargeted with a target": true,
        "untargeted with a comparison": true,
        "value claiming to be unmeasured": true,
        "judging with no target": true,
        "judging with no comparison": true,
        "claiming to meet what it misses": true,
        "claiming to miss what it meets": true,
        "an honest at-most pass": true,
        "an honest at-least failure": true,
      }, "a measurement must agree with its own verdict");
    function at(
      id: string,
      key: string,
      value: number = 1,
    ): IAutoMovieAnalysisSample {
      return {
        id,
        key,
        position: { x: 0, y: 0, z: 0 },
        value,
      };
    }
    assert.deepEqual(namedFacts([
        [
          "a real field",
          (): boolean =>
            solved(
              [measured()],
              [
                at("a", "room.reverberationTime"),
                at("b", "room.reverberationTime"),
              ],
            ).success,
        ],
        [
          "a field of nothing",
          (): boolean =>
            hasViolation(
              solved([absent()], [at("a", "room.reverberationTime")]),
              "type",
              "$input.outcome.samples[0].key",
            ),
        ],
        [
          "a field of an unknown metric",
          (): boolean =>
            hasViolation(
              solved([measured()], [at("a", "room.clarity")]),
              "type",
              "$input.outcome.samples[0].key",
            ),
        ],
        [
          "a duplicated sample id",
          (): boolean =>
            hasViolation(
              solved(
                [measured()],
                [
                  at("a", "room.reverberationTime"),
                  at("a", "room.reverberationTime"),
                ],
              ),
              "type",
              "$input.outcome.samples[1].id",
            ),
        ],
        [
          "a grid past the bound",
          (): boolean =>
            hasViolation(
              solved(
                [measured()],
                Array.from(
                  { length: AutoMovieEngineAnalysisMaxSamples + 1 },
                  (_: unknown, index: number): IAutoMovieAnalysisSample =>
                    at(`s${index}`, "room.reverberationTime"),
                ),
              ),
              "range",
              "$input.outcome.samples",
            ),
        ],
      ]), {
        "a real field": true,
        "a field of nothing": true,
        "a field of an unknown metric": true,
        "a duplicated sample id": true,
        "a grid past the bound": true,
      }, "a field may only be drawn for a metric that produced a value");
    assert.deepEqual(namedFacts([
        [
          "stated in full",
          (): boolean =>
            solved(
              [measured()],
              [],
              [
                {
                  code: "reverse-heat-flow",
                  detail: "indoor is colder",
                  subject: null,
                },
              ],
            ).success,
        ],
        [
          "about a named subject",
          (): boolean =>
            solved(
              [measured()],
              [],
              [{ code: "c", detail: "d", subject: "assembly:wall" }],
            ).success,
        ],
        [
          "blank code",
          (): boolean =>
            hasViolation(
              solved(
                [measured()],
                [],
                [{ code: " ", detail: "d", subject: null }],
              ),
              "type",
              "$input.outcome.warnings[0].code",
            ),
        ],
        [
          "blank detail",
          (): boolean =>
            hasViolation(
              solved(
                [measured()],
                [],
                [{ code: "c", detail: "", subject: null }],
              ),
              "type",
              "$input.outcome.warnings[0].detail",
            ),
        ],
        [
          "blank subject",
          (): boolean =>
            hasViolation(
              solved(
                [measured()],
                [],
                [{ code: "c", detail: "d", subject: " " }],
              ),
              "type",
              "$input.outcome.warnings[0].subject",
            ),
        ],
      ]), {
        "stated in full": true,
        "about a named subject": true,
        "blank code": true,
        "blank detail": true,
        "blank subject": true,
      }, "a warning must say something about something");
    const warnings: IAutoMovieAnalysisWarning[] = [];
    function build(
      value: number | null,
      targets: Parameters<
        typeof AutoMovieEngineAnalysis.analysisMetric
      >[0]["targets"],
      extra: Partial<
        Parameters<typeof AutoMovieEngineAnalysis.analysisMetric>[0]
      > = {},
    ): IAutoMovieAnalysisMetric {
      return AutoMovieEngineAnalysis.analysisMetric({
        key: "room.reverberationTime",
        unit: "s",
        value,
        targets,
        warnings,
        ...extra,
      });
    }
    const archiveMetric: IAutoMovieAnalysisMetric = {
      key: "room.workplane",
      unit: "lux",
      value: 250,
      target: null,
      comparison: null,
      status: "untargeted",
      gap: null,
    };
    const archiveOutcome: Extract<
      IAutoMovieAnalysisRun["outcome"],
      { success: true }
    > = {
      success: true,
      metrics: [archiveMetric],
      samples: [],
      warnings: [],
    };
    const sealInput: Parameters<
      typeof AutoMovieEngineAnalysis.sealAnalysisRun
    >[0] = {
      id: "run",
      domain: "daylight",
      subject: "room",
      inputRevision: "r1",
      solver: { id: "toy", version: "1", model: "fixed" },
      settings: "fixture",
      outcome: archiveOutcome,
    };
    const archive: IAutoMovieAnalysisRun =
      AutoMovieEngineAnalysis.sealAnalysisRun(sealInput);
    assert.deepEqual(archive.digest, "sha256:6d9d8af88e95e5027e8628aaf70f01b114fdc4019df8cf30bda3c53f00c686a1", "sealed archive digest");
    assert.ok(sameProductData(
        {
          untargeted: build(0.8, []),
          meetsAtMost: build(0.8, [
            {
              key: "room.reverberationTime",
              unit: "s",
              value: 1,
              comparison: "at-most",
            },
          ]),
          missesAtMost: build(1.2, [
            {
              key: "room.reverberationTime",
              unit: "s",
              value: 1,
              comparison: "at-most",
            },
          ]),
          meetsAtLeast: build(0.8, [
            {
              key: "room.reverberationTime",
              unit: "s",
              value: 0.5,
              comparison: "at-least",
            },
          ]),
          missesAtLeast: build(0.4, [
            {
              key: "room.reverberationTime",
              unit: "s",
              value: 0.5,
              comparison: "at-least",
            },
          ]),
          wrongUnit: build(0.8, [
            {
              key: "room.reverberationTime",
              unit: "ms",
              value: 800,
              comparison: "at-most",
            },
          ]),
          otherKey: build(0.8, [
            {
              key: "room.constant",
              unit: "m2",
              value: 1,
              comparison: "at-least",
            },
          ]),
          absent: build(null, [], { gap, status: "unsupported" }),
          warnings,
        },
        {
          untargeted: measured(),
          meetsAtMost: measured({
            target: 1,
            comparison: "at-most",
            status: "meets",
          }),
          missesAtMost: measured({
            value: 1.2,
            target: 1,
            comparison: "at-most",
            status: "misses",
          }),
          meetsAtLeast: measured({
            target: 0.5,
            comparison: "at-least",
            status: "meets",
          }),
          missesAtLeast: measured({
            value: 0.4,
            target: 0.5,
            comparison: "at-least",
            status: "misses",
          }),
          wrongUnit: measured(),
          otherKey: measured(),
          absent: measured({ value: null, status: "unsupported", gap }),
          warnings: [
            {
              code: "target-unit-mismatch",
              detail:
                'target for "room.reverberationTime" is declared in ms while the metric is measured in s; the target was ignored',
              subject: "room.reverberationTime",
            },
          ],
        },
      ), "the metric builder judges only what it can compare");
    assert.deepEqual(namedFacts([
        [
          "absence with no reason",
          (): boolean =>
            throwsError(
              (): IAutoMovieAnalysisMetric => build(null, []),
              "must state why",
            ),
        ],
        [
          "a value beside a gap",
          (): boolean =>
            throwsError(
              (): IAutoMovieAnalysisMetric => build(0.8, [], { gap }),
              "a measured metric has no gap",
            ),
        ],
        [
          "a blank target key",
          (): boolean =>
            throwsError(
              (): void =>
                AutoMovieEngineAnalysis.assertAnalysisTargets([
                  { key: " ", unit: "s", value: 1, comparison: "at-most" },
                ]),
              "non-blank metric key",
            ),
        ],
        [
          "a blank target unit",
          (): boolean =>
            throwsError(
              (): void =>
                AutoMovieEngineAnalysis.assertAnalysisTargets([
                  { key: "k", unit: "", value: 1, comparison: "at-most" },
                ]),
              "must state the unit",
            ),
        ],
        [
          "a duplicated target",
          (): boolean =>
            throwsError(
              (): void =>
                AutoMovieEngineAnalysis.assertAnalysisTargets([
                  { key: "k", unit: "s", value: 1, comparison: "at-most" },
                  { key: "k", unit: "s", value: 2, comparison: "at-most" },
                ]),
              "declared more than once",
            ),
        ],
      ]), {
        "absence with no reason": true,
        "a value beside a gap": true,
        "a blank target key": true,
        "a blank target unit": true,
        "a duplicated target": true,
      }, "the builder and the target table refuse what has no honest reading");
    function run(
      id: string,
      overrides: Partial<Omit<IAutoMovieAnalysisRun, "digest">>,
    ): IAutoMovieAnalysisRun {
      return sealedAnalysisRun(draft({ id, ...overrides }));
    }
    const clean: IAutoMovieAnalysisRun = run("clean", {
      outcome: {
        success: true,
        metrics: [
          measured({ status: "meets", target: 1, comparison: "at-most" }),
        ],
        samples: [],
        warnings: [],
      },
    });
    const report: IAutoMovieAnalysisReport =
      AutoMovieEngineAnalysis.summarizeAnalysis({
        runs: [clean],
        revision: "r7",
        required: ["acoustic"],
      });
    {
        assert.ok(((): boolean => {
            const observed: {
              status: "meets" | "misses" | "incomplete";
              gaps: IAutoMovieAnalysisGap[];
              omitted: number;
              acoustic: IAutoMovieAnalysisDomainRollup | undefined;
              domains: AutoMovieAnalysisDomain[];
              required: number;
              stable: boolean;
              different: boolean;
            } = {
              status: report.status,
              gaps: report.gaps,
              omitted: report.omittedGaps,
              acoustic: report.domains.find(
                (row: IAutoMovieAnalysisDomainRollup): boolean =>
                  row.domain === "acoustic",
              ),
              domains: report.domains.map(
                (row: IAutoMovieAnalysisDomainRollup): AutoMovieAnalysisDomain =>
                  row.domain,
              ),
              required: report.domains.filter(
                (row: IAutoMovieAnalysisDomainRollup): boolean => row.required,
              ).length,
              stable:
                report.digest ===
                AutoMovieEngineAnalysis.summarizeAnalysis({
                  runs: [clean],
                  revision: "r7",
                  required: ["acoustic"],
                }).digest,
              different:
                report.digest !==
                AutoMovieEngineAnalysis.summarizeAnalysis({
                  runs: [clean],
                  revision: "r7",
                  required: ["acoustic", "thermal"],
                }).digest,
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 8 &&
              Object.hasOwn(observed, "status") &&
              observed["status"] === "meets" &&
              Object.hasOwn(observed, "gaps") &&
              Array.isArray(observed["gaps"]) &&
              observed["gaps"].length === 0 &&
              Object.hasOwn(observed, "omitted") &&
              typeof observed["omitted"] === "number" &&
              nclose(observed["omitted"], 0, 0) &&
              Object.hasOwn(observed, "acoustic") &&
              typeof observed["acoustic"] === "object" &&
              observed["acoustic"] !== null &&
              observed["acoustic"] !== undefined &&
              Object.keys(observed["acoustic"]).length === 11 &&
              Object.hasOwn(observed["acoustic"], "domain") &&
              observed["acoustic"]["domain"] === "acoustic" &&
              Object.hasOwn(observed["acoustic"], "runs") &&
              typeof observed["acoustic"]["runs"] === "number" &&
              nclose(observed["acoustic"]["runs"], 1, 0) &&
              Object.hasOwn(observed["acoustic"], "solved") &&
              typeof observed["acoustic"]["solved"] === "number" &&
              nclose(observed["acoustic"]["solved"], 1, 0) &&
              Object.hasOwn(observed["acoustic"], "unsupported") &&
              typeof observed["acoustic"]["unsupported"] === "number" &&
              nclose(observed["acoustic"]["unsupported"], 0, 0) &&
              Object.hasOwn(observed["acoustic"], "notRun") &&
              typeof observed["acoustic"]["notRun"] === "number" &&
              nclose(observed["acoustic"]["notRun"], 0, 0) &&
              Object.hasOwn(observed["acoustic"], "stale") &&
              typeof observed["acoustic"]["stale"] === "number" &&
              nclose(observed["acoustic"]["stale"], 0, 0) &&
              Object.hasOwn(observed["acoustic"], "metrics") &&
              typeof observed["acoustic"]["metrics"] === "number" &&
              nclose(observed["acoustic"]["metrics"], 1, 0) &&
              Object.hasOwn(observed["acoustic"], "measured") &&
              typeof observed["acoustic"]["measured"] === "number" &&
              nclose(observed["acoustic"]["measured"], 1, 0) &&
              Object.hasOwn(observed["acoustic"], "meets") &&
              typeof observed["acoustic"]["meets"] === "number" &&
              nclose(observed["acoustic"]["meets"], 1) &&
              Object.hasOwn(observed["acoustic"], "misses") &&
              typeof observed["acoustic"]["misses"] === "number" &&
              nclose(observed["acoustic"]["misses"], 0) &&
              Object.hasOwn(observed["acoustic"], "required") &&
              observed["acoustic"]["required"] === true &&
              Object.hasOwn(observed, "domains") &&
              Array.isArray(observed["domains"]) &&
              observed["domains"].length === 6 &&
              observed["domains"][0] === "daylight" &&
              observed["domains"][1] === "artificial-light" &&
              observed["domains"][2] === "thermal" &&
              observed["domains"][3] === "moisture" &&
              observed["domains"][4] === "air" &&
              observed["domains"][5] === "acoustic" &&
              Object.hasOwn(observed, "required") &&
              typeof observed["required"] === "number" &&
              nclose(observed["required"], 1, 0) &&
              Object.hasOwn(observed, "stable") &&
              observed["stable"] === true &&
              Object.hasOwn(observed, "different") &&
              observed["different"] === true
            );
          })(), "a report meets only when the required domain answered this revision");
        const missing: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [clean],
            revision: "r7",
            required: ["acoustic", "air"],
          });
        const stale: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [run("stale", { inputRevision: "r6" })],
            revision: "r7",
            required: ["acoustic"],
          });
        const refused: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [
              run("unsupported", {
                outcome: {
                  success: false,
                  type: "unsupported",
                  reason: "no adapter",
                  remedy: "bind one",
                },
              }),
              run("skipped", {
                domain: "air",
                outcome: {
                  success: false,
                  type: "not-run",
                  reason: "no flow declared",
                  remedy: "declare the supply flow",
                },
              }),
            ],
            revision: "r7",
            required: ["acoustic", "air"],
          });
        const gapped: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [
              run("gapped", {
                outcome: {
                  success: true,
                  metrics: [
                    measured(),
                    absent({ key: "room.speechTransmissionIndex" }),
                    absent({ key: "room.impulseResponse", status: "unsupported" }),
                  ],
                  samples: [],
                  warnings: [],
                },
              }),
            ],
            revision: "r7",
            required: ["acoustic"],
          });
        const failing: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [
              run("failing", {
                outcome: {
                  success: true,
                  metrics: [
                    measured({
                      status: "misses",
                      target: 0.5,
                      comparison: "at-most",
                    }),
                    absent({ key: "room.speechTransmissionIndex" }),
                  ],
                  samples: [],
                  warnings: [],
                },
              }),
            ],
            revision: "r7",
            required: ["acoustic"],
          });
        assert.ok(((): boolean => {
            const observed: {
              missing: ((string | null)[][] | "meets" | "misses" | "incomplete")[];
              stale: (
                | number
                | boolean
                | "meets"
                | "misses"
                | "incomplete"
                | undefined
              )[];
              refused: (
                | number
                | "meets"
                | "misses"
                | "incomplete"
                | ("unsupported" | "not-run")[]
                | undefined
              )[];
              gapped: (
                | number
                | (string | null)[][]
                | "meets"
                | "misses"
                | "incomplete"
                | undefined
              )[];
              failing: (number | "meets" | "misses" | "incomplete")[];
            } = {
              missing: [
                missing.status,
                missing.gaps.map(
                  (entry: IAutoMovieAnalysisGap): (string | null)[] => [
                    entry.domain,
                    entry.run,
                    entry.status,
                  ],
                ),
              ],
              stale: [
                stale.status,
                stale.domains.find(
                  (row: IAutoMovieAnalysisDomainRollup): boolean =>
                    row.domain === "acoustic",
                )?.stale,
                stale.gaps[0]?.reason.includes("r6"),
              ],
              refused: [
                refused.status,
                refused.domains.find(
                  (row: IAutoMovieAnalysisDomainRollup): boolean =>
                    row.domain === "acoustic",
                )?.unsupported,
                refused.domains.find(
                  (row: IAutoMovieAnalysisDomainRollup): boolean =>
                    row.domain === "air",
                )?.notRun,
                refused.gaps.map(
                  (entry: IAutoMovieAnalysisGap): "unsupported" | "not-run" =>
                    entry.status,
                ),
              ],
              gapped: [
                gapped.status,
                gapped.gaps.map((entry: IAutoMovieAnalysisGap): (string | null)[] => [
                  entry.metric,
                  entry.status,
                ]),
                gapped.domains.find(
                  (row: IAutoMovieAnalysisDomainRollup): boolean =>
                    row.domain === "acoustic",
                )?.measured,
              ],
              failing: [failing.status, failing.gaps.length],
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 5 &&
              Object.hasOwn(observed, "missing") &&
              Array.isArray(observed["missing"]) &&
              observed["missing"].length === 2 &&
              observed["missing"][0] === "incomplete" &&
              Array.isArray(observed["missing"][1]!) &&
              observed["missing"][1]!.length === 1 &&
              Array.isArray(observed["missing"][1]![0]!) &&
              observed["missing"][1]![0]!.length === 3 &&
              observed["missing"][1]![0]![0] === "air" &&
              observed["missing"][1]![0]![1] === null &&
              observed["missing"][1]![0]![2] === "not-run" &&
              Object.hasOwn(observed, "stale") &&
              Array.isArray(observed["stale"]) &&
              observed["stale"].length === 3 &&
              observed["stale"][0] === "incomplete" &&
              typeof observed["stale"][1]! === "number" &&
              nclose(observed["stale"][1]!, 1) &&
              observed["stale"][2] === true &&
              Object.hasOwn(observed, "refused") &&
              Array.isArray(observed["refused"]) &&
              observed["refused"].length === 4 &&
              observed["refused"][0] === "incomplete" &&
              typeof observed["refused"][1]! === "number" &&
              nclose(observed["refused"][1]!, 1) &&
              typeof observed["refused"][2]! === "number" &&
              nclose(observed["refused"][2]!, 1) &&
              Array.isArray(observed["refused"][3]!) &&
              observed["refused"][3]!.length === 2 &&
              observed["refused"][3]![0] === "unsupported" &&
              observed["refused"][3]![1] === "not-run" &&
              Object.hasOwn(observed, "gapped") &&
              Array.isArray(observed["gapped"]) &&
              observed["gapped"].length === 3 &&
              observed["gapped"][0] === "incomplete" &&
              Array.isArray(observed["gapped"][1]!) &&
              observed["gapped"][1]!.length === 2 &&
              Array.isArray(observed["gapped"][1]![0]!) &&
              observed["gapped"][1]![0]!.length === 2 &&
              observed["gapped"][1]![0]![0] === "room.speechTransmissionIndex" &&
              observed["gapped"][1]![0]![1] === "not-run" &&
              Array.isArray(observed["gapped"][1]![1]!) &&
              observed["gapped"][1]![1]!.length === 2 &&
              observed["gapped"][1]![1]![0] === "room.impulseResponse" &&
              observed["gapped"][1]![1]![1] === "unsupported" &&
              typeof observed["gapped"][2]! === "number" &&
              nclose(observed["gapped"][2]!, 1) &&
              Object.hasOwn(observed, "failing") &&
              Array.isArray(observed["failing"]) &&
              observed["failing"].length === 2 &&
              observed["failing"][0] === "misses" &&
              typeof observed["failing"][1]! === "number" &&
              nclose(observed["failing"][1]!, 1)
            );
          })(), "a missing, stale, refused or gapped answer is incomplete, and a miss outranks it");
        const crowded: IAutoMovieAnalysisReport =
          AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: Array.from(
              { length: 5 },
              (_: unknown, index: number): IAutoMovieAnalysisRun =>
                run(`skip-${index}`, {
                  outcome: {
                    success: false,
                    type: "not-run",
                    reason: `no input ${index}`,
                    remedy: "declare it",
                  },
                }),
            ),
            revision: "r7",
            required: ["acoustic"],
            maxGaps: 2,
          });
        assert.ok(((): boolean => {
            const observed: {
              listed: (string | null)[];
              omitted: number;
              status: "meets" | "misses" | "incomplete";
            } = {
              listed: crowded.gaps.map(
                (entry: IAutoMovieAnalysisGap): string | null => entry.run,
              ),
              omitted: crowded.omittedGaps,
              status: crowded.status,
            };
            return (
              typeof observed === "object" &&
              observed !== null &&
              observed !== undefined &&
              Object.keys(observed).length === 3 &&
              Object.hasOwn(observed, "listed") &&
              Array.isArray(observed["listed"]) &&
              observed["listed"].length === 2 &&
              observed["listed"][0] === "skip-0" &&
              observed["listed"][1] === "skip-1" &&
              Object.hasOwn(observed, "omitted") &&
              typeof observed["omitted"] === "number" &&
              nclose(observed["omitted"], 3, 0) &&
              Object.hasOwn(observed, "status") &&
              observed["status"] === "incomplete"
            );
          })(), "the report bounds its gap list and counts the rest");
        function refusal(reason: string, remedy: string): string {
          return AutoMovieEngineAnalysis.summarizeAnalysis({
            runs: [
              run("skip", {
                outcome: { success: false, type: "not-run", reason, remedy },
              }),
            ],
            revision: "r7",
            required: ["acoustic"],
          }).digest;
        }
        assert.deepEqual(refusal("no input|declare", "it") !== refusal("no input", "declare|it"), true, "moving a separator between a gap's reason and remedy changes the report digest");
    }
    {
        assert.deepEqual(namedFacts([
            [
              "blank revision",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [],
                      revision: " ",
                      required: ["acoustic"],
                    }),
                  "state the design revision",
                ),
            ],
            [
              "no required domain",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [],
                      revision: "r7",
                      required: [],
                    }),
                  "cannot clear anything",
                ),
            ],

            [
              "fractional gap bound",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [],
                      revision: "r7",
                      required: ["acoustic"],
                      maxGaps: 1.5,
                    }),
                  "positive safe integer",
                ),
            ],
            [
              "zero gap bound",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [],
                      revision: "r7",
                      required: ["acoustic"],
                      maxGaps: 0,
                    }),
                  "positive safe integer",
                ),
            ],
            [
              "a duplicated run",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [clean, clean],
                      revision: "r7",
                      required: ["acoustic"],
                    }),
                  "reported more than once",
                ),
            ],
            [
              "an unreadable run",
              (): boolean =>
                throwsError(
                  (): IAutoMovieAnalysisReport =>
                    AutoMovieEngineAnalysis.summarizeAnalysis({
                      runs: [{ ...clean, digest: digest("b") }],
                      revision: "r7",
                      required: ["acoustic"],
                    }),
                  "cannot be reported at",
                ),
            ],
          ]), {
            "blank revision": true,
            "no required domain": true,
            "fractional gap bound": true,
            "zero gap bound": true,
            "a duplicated run": true,
            "an unreadable run": true,
          }, "a report over nothing, or over a run that cannot be read, does not exist");
    }
  });
});
