import { AutoMovieEngineCurve } from "@automovie/engine";
import type {
  IAutoMovieContourLoft64,
  IAutoMovieModel,
  IAutoMovieReconstructRecovery,
  IAutoMovieRecoveryAnalyticRealization,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryReconstruction,
  IAutoMovieRecoveryTensorFamiliesInput,
  IAutoMovieRecoveryTensorRealization,
} from "@automovie/interface";

import {
  realizeRecoveryAnalyticDomains,
} from "../atlas-compilation/realizeRecoveryAnalyticDomains";
import {
  realizeRecoveryTensorFamilies,
} from "../atlas-compilation/realizeRecoveryTensorFamilies";

/**
 * Generate saved ordinary tensor families and retained curve-only event or
 * contour domains. Delegated groups have one tensor owner and are not also tiled
 * by the contour operator. Shared analytic end-curve coefficients are admitted
 * before engine dispatch; their polygonal conformity and transverse continuity
 * remain independently unqualified. The contour engine shares each retained
 * generating boundary across incident slabs. Unmet fitting tolerances and
 * strip-quality failures remain visible and unqualified. An actual missing
 * incidence or unrepresentable primitive remains a local gap rather than a
 * quality warning. Optional work observation changes timing records only; saved
 * generating inputs are immutable.
 */
export function reconstructRecovery(
  bundle: IAutoMovieRecoveryTensorFamiliesInput,
  options: IAutoMovieReconstructRecovery.IOptions = {},
): IAutoMovieRecoveryReconstruction {
  if (
    bundle.reports.length !== bundle.loft.sections.length ||
    !bundle.loft.intervals
  )
    throw new Error(
      "A generic cubic bundle with explicit curve continuation is required",
    );
  const diagnostics: string[] = [...bundle.diagnostics];
  for (let i: number = 0; i < bundle.loft.sections.length; i++) {
    const report: IAutoMovieRecoveryMeshSections["reports"][number] =
      bundle.reports[i]!;
    const section: IAutoMovieContourLoft64.ISection = bundle.loft.sections[i]!;
    if (
      report.coordinateMm !== section.coordinateMm ||
      report.fits.length !== section.loops.length
    )
      throw new Error(
        "Recovery quality reports are not aligned with their curve authority",
      );
    for (const diagnostic of report.diagnostics)
      diagnostics.push(`${section.coordinateMm} mm: ${diagnostic}`);
  }
  const tensor: IAutoMovieRecoveryTensorRealization =
    realizeRecoveryTensorFamilies(bundle);
  const analytic: IAutoMovieRecoveryAnalyticRealization =
    options.analytic ?? realizeRecoveryAnalyticDomains(bundle);
  const replacements: Map<string, string> = new Map(tensor.replacements);
  for (const [key, id] of analytic.closedGroups) replacements.set(key, id);
  const delegated: Map<string, string> = new Map();
  const declaredGaps: Map<string, string> = new Map();
  const contour: ReturnType<typeof AutoMovieEngineCurve.realizeContourLoft64> =
    AutoMovieEngineCurve.realizeContourLoft64({
      ...bundle.loft,
      intervals: bundle.loft.intervals.map(
        (
          interval: IAutoMovieContourLoft64.IInterval,
          i: number,
        ): IAutoMovieContourLoft64.IInterval => ({
          ...interval,
          groups: interval.groups.map(
            (
              group: IAutoMovieContourLoft64.IInterval["groups"][number],
              j: number,
            ): IAutoMovieContourLoft64.IInterval["groups"][number] => {
              const owner: string | undefined = replacements.get(`${i}:${j}`);
              if (owner !== undefined) {
                const reason: string = `Saved domain delegated to analytic owner ${owner}`;
                delegated.set(`${i}:${j}`, reason);
                return { ...group, supported: false, reason };
              }
              if (!group.supported && group.reason !== null)
                declaredGaps.set(`${i}:${j}`, group.reason);
              return group;
            },
          ),
        }),
      ),
      observeWork: options.observeWork ?? false,
    });
  const generated: IAutoMovieContourLoft64.IResult | null = contour.value;
  const model: IAutoMovieModel = {
    id: "recovered-curves",
    name: null,
    origin: "generated",
    parts: [],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
  };
  model.parts.push(...tensor.parts, ...analytic.parts);
  const construction: IAutoMovieRecoveryTensorRealization["construction"] = [
    ...(generated?.construction ?? []),
    ...tensor.construction,
    ...analytic.construction,
  ];
  for (const report of [...tensor.reports, ...analytic.reports])
    diagnostics.push(
      ...report.diagnostics.map(
        (message: string): string => `${report.id}: ${message}`,
      ),
    );
  if (generated !== null && generated.mesh.indices!.length > 0)
    model.parts.push({
      id: "recovery.curve-loft",
      name: null,
      geometry: { type: "mesh", mesh: generated.mesh },
      material: null,
      attachedBone: null,
      transform: null,
    });
  const unresolved: IAutoMovieContourLoft64.IResult["unresolved"] =
    (generated?.unresolved ?? []).filter(
      (record): boolean => {
        const address: string | null = relationAddress(record);
        const reason: string | undefined = address === null ? undefined : delegated.get(address);
        return reason === undefined || record.reason !== reason;
      },
    );
  const contourFindings: IAutoMovieRecoveryError.IGeometry[] = [
    ...(contour.success ? [] : contour.errors),
    ...(contour.warnings ?? []),
  ].flatMap((source): IAutoMovieRecoveryError.IGeometry[] => {
    const address: string | null = relationAddress(source.value);
    if (address !== null && delegated.get(address) === source.reason) return [];
    return [{
      ...source,
      domain: "recovery",
      kind: "geometry",
      source,
      severity: address !== null && declaredGaps.get(address) === source.reason ? "warning" : source.severity,
    }];
  });
  return {
    model,
    construction,
    diagnostics,
    unresolved,
    ...(contourFindings.length === 0 ? {} : { contourFindings }),
    stripObservations: generated?.stripObservations ?? [],
    primitiveRanges: generated?.primitiveRanges ?? [],
    interactionObservations: generated?.interactionObservations ?? [],
    tensorReports: tensor.reports,
    analyticReports: analytic.reports,
  };
}

function relationAddress(relation: unknown): string | null {
  if (typeof relation !== "object" || relation === null ||
      !("interval" in relation) || typeof relation.interval !== "number" ||
      !("group" in relation) || typeof relation.group !== "number")
    return null;
  return `${relation.interval}:${relation.group}`;
}
