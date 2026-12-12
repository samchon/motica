import type {
  IAutoMovieBuiltFloatingBody,
  IAutoMovieBuiltPlacementBodyLocator,
  IAutoMovieConstraintError,
  IAutoMovieEnvironmentSupportReport,
  IAutoMovieResult,
  IAutoMovieSetPieceSupport,
} from "@automovie/interface";

import { buildingFinding } from "./buildingFinding";
import { environmentSupportSweep } from "./environmentSupportSweep";

/*
 * Each composed building's bodies with the verdict its own sweep gives, keyed
 * by the staged node `lowerBuiltEnvironment` names them by.
 */
export function buildingFindings(
  buildings: readonly IAutoMovieEnvironmentSupportReport.IBuilding[],
  tolerance: number,
): IAutoMovieResult<IAutoMovieSetPieceSupport[], IAutoMovieConstraintError> {
  const value: IAutoMovieSetPieceSupport[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const warnings: IAutoMovieConstraintError[] = [];
  for (const { environment, groundY } of buildings) {
    const sweep =
      environmentSupportSweep({
        environment,
        groundY,
        tolerance,
      });
    warnings.push(...(sweep.warnings ?? []));
    if (!sweep.success) errors.push(...sweep.errors);
    const report = sweep.value;
    if (report === null) continue;
    const floating: readonly IAutoMovieBuiltFloatingBody[] = report.floating.filter(
      (body: IAutoMovieBuiltFloatingBody): boolean =>
        body.body.kind === "element",
    );
    const unresolved: readonly IAutoMovieBuiltPlacementBodyLocator[] =
      report.unresolved.filter(
        (body: IAutoMovieBuiltPlacementBodyLocator): boolean =>
          body.kind === "element",
      );
    for (const element of environment.elements) {
      if (element.model === null) continue;
      const node: string = `${environment.id}/${element.id}`;
      value.push(buildingFinding(node, element, floating, unresolved));
    }
  }
  const findings = warnings.length > 0 ? { warnings } : {};
  return errors.length === 0
    ? { success: true, value, ...findings }
    : { success: false, value, errors, ...findings };
}
