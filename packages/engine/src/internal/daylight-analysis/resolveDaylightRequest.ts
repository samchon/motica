import {
  IAutoMovieConstraintViolation,
  IAutoMovieEnvironmentInstant,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  type IAutoMovieAnalysisWorkplane,
  type IAutoMovieDaylightRequest,
  type IAutoMovieResolveDaylightRequest,
} from "@automovie/interface";

import { AutoMovieEngineAnalysisMaxSamples } from "../../analysis/AutoMovieEngineAnalysisMaxSamples";
import { ANALYSIS_EPSILON } from "../analysis-run/ANALYSIS_EPSILON";
import { assertAnalysisSolids } from "../analysis-run/assertAnalysisSolids";
import { assertAnalysisTargets } from "../analysis-run/assertAnalysisTargets";
import { findEnvironmentInstant } from "../environment-context/findEnvironmentInstant";
import { validateEnvironmentContext } from "../environment-context/validateEnvironmentContext";
import { cross } from "../vectors/vector3/cross";
import { length } from "../vectors/vector3/length";
import { normalize } from "../vectors/vector3/normalize";

export function resolveDaylightRequest(
  request: IAutoMovieDaylightRequest,
): IAutoMovieResolveDaylightRequest.IResult {
  for (const [label, value] of [
    ["subject", request.subject],
    ["input revision", request.inputRevision],
    ["sky model", request.sky],
  ] as const)
    if (value.trim().length === 0)
      throw new Error(`a daylight study must state a non-blank ${label}`);
  const validated: IAutoMovieConstraintValidation = validateEnvironmentContext({
    context: request.context,
  });
  if (validated.success === false) {
    const first: IAutoMovieConstraintViolation = validated.errors[0]!;
    throw new Error(
      `daylight study "${request.id}" reads an invalid environment context at ${first.path}: ${first.expected}`,
    );
  }
  const instant: IAutoMovieEnvironmentInstant | null =
    request.instant === null
      ? null
      : findEnvironmentInstant(request.context, request.instant);
  if (request.instant !== null && instant === null)
    throw new Error(
      `daylight study "${request.id}" names instant "${request.instant}", which the environment context does not declare`,
    );
  const workplane: IAutoMovieAnalysisWorkplane = request.workplane;
  for (const axis of ["sizeU", "sizeV"] as const)
    if (workplane[axis] <= 0)
      throw new Error(
        `workplane ${axis} must be above zero, but was ${workplane[axis]}`,
      );
  for (const axis of ["countU", "countV"] as const) {
    const count: number = workplane[axis];
    if (
      count < 1 ||
      count > Number.MAX_SAFE_INTEGER ||
      Math.floor(count) !== count
    )
      throw new Error(
        `workplane ${axis} must be a whole number at or above one, but was ${count}`,
      );
  }
  const cells: number = workplane.countU * workplane.countV;
  if (cells > AutoMovieEngineAnalysisMaxSamples)
    throw new Error(
      `a workplane grid of ${cells} cells exceeds the ${AutoMovieEngineAnalysisMaxSamples}-sample bound one run may carry; measure a coarser grid or split the plane`,
    );
  for (const key of ["axisU", "axisV"] as const) {
    if (length(workplane[key]) <= ANALYSIS_EPSILON)
      throw new Error(`workplane ${key} must be a non-zero in-plane direction`);
  }
  const axisU: IAutoMovieVector3 = normalize(workplane.axisU);
  const axisV: IAutoMovieVector3 = normalize(workplane.axisV);
  const normal: IAutoMovieVector3 = cross(axisU, axisV);
  if (length(normal) <= ANALYSIS_EPSILON)
    throw new Error(
      "a workplane needs two non-parallel in-plane axes to have a normal",
    );
  const diffuseSamples: number = request.diffuseSamples;
  if (
    diffuseSamples < 1 ||
    diffuseSamples > Number.MAX_SAFE_INTEGER ||
    Math.floor(diffuseSamples) !== diffuseSamples
  )
    throw new Error(
      `a daylight study needs a positive whole sky sample count, but was ${diffuseSamples}`,
    );
  const luminaires: Set<string> = new Set<string>();
  for (const luminaire of request.luminaires) {
    if (luminaires.has(luminaire.id))
      throw new Error(`luminaire id "${luminaire.id}" is declared twice`);
    luminaires.add(luminaire.id);
    if (luminaire.intensity < 0)
      throw new Error(
        `luminaire "${luminaire.id}" intensity must be at or above zero, but was ${luminaire.intensity}`,
      );
  }
  assertAnalysisSolids(request.shades, "shading solid");
  assertAnalysisTargets(request.targets);
  return {
    instant,
    normal: normalize(normal),
    axisU,
    axisV,
  };
}
