import type {
  IAutoMovieInspectionCamera,
  IAutoMovieInspectionCameraRecordError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { isIdentity } from "./isIdentity";
import { isVector } from "./isVector";

/**
 * Decode the exact recorded camera grammar.
 *
 * Perspective requires field of view and orthographic requires scale. Report
 * invalid JSON at the input root, or all invalid fields at their record paths.
 */
export function decodeRecordedInspectionCamera(
  text: string,
): IAutoMovieResult<IAutoMovieInspectionCamera, IAutoMovieInspectionCameraRecordError, null> {
  const errors: IAutoMovieInspectionCameraRecordError[] = [];
  function report(path: string, value: unknown, expected: string, reason?: string): null {
    errors.push({
      domain: "inspection",
      kind: "camera-record",
      severity: "error",
      path,
      value,
      expected,
      reason: reason ?? `The recorded camera requires ${expected} at ${path}.`,
      fix: "Regenerate the camera record with automovie capture.",
    });
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    report("$input", text, "a JSON camera object", `The recorded camera is not JSON: ${error.message}`);
    return { success: false, value: null, errors };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    report("$input", parsed, "a camera object");
    return { success: false, value: null, errors };
  }
  const {
    view,
    projection,
    position,
    target,
    up,
    fovDeg,
    metresPerPixel,
    near,
    far,
    projectionIdentity,
    ...extra
  }: Partial<Record<keyof IAutoMovieInspectionCamera, unknown>> = parsed;
  const viewText: string | null =
    typeof view === "string" ? view : report("$input.view", view, "view text");
  const eye: IAutoMovieVector3 | null = isVector(position)
    ? position : report("$input.position", position, "an XYZ position in metres");
  const aim: IAutoMovieVector3 | null = isVector(target)
    ? target : report("$input.target", target, "an XYZ target in metres");
  const direction: IAutoMovieVector3 | null = isVector(up)
    ? up : report("$input.up", up, "an XYZ up direction");
  const nearDistance: number | null = typeof near === "number"
    ? near : report("$input.near", near, "a near clip distance in metres");
  const farDistance: number | null = typeof far === "number"
    ? far : report("$input.far", far, "a far clip distance in metres");
  const identity: IAutoMovieInspectionCamera.IProjectionIdentity | null | undefined =
    projectionIdentity === undefined || isIdentity(projectionIdentity)
      ? projectionIdentity
      : report("$input.projectionIdentity", projectionIdentity, "a raster, two 4 × 4 matrices and a layer mask");
  let lens: Pick<
    IAutoMovieInspectionCamera,
    "projection" | "fovDeg" | "metresPerPixel"
  > | null = null;
  if (projection === "perspective") {
    const fieldOfView: number | null = typeof fovDeg === "number"
      ? fovDeg : report("$input.fovDeg", fovDeg, "a field of view in degrees");
    const scaleValid: boolean = metresPerPixel === null;
    if (!scaleValid) report("$input.metresPerPixel", metresPerPixel, "null for a perspective camera");
    if (fieldOfView !== null && scaleValid)
      lens = { projection, fovDeg: fieldOfView, metresPerPixel: null };
  } else if (projection === "orthographic") {
    const fovValid: boolean = fovDeg === null;
    if (!fovValid) report("$input.fovDeg", fovDeg, "null for an orthographic camera");
    const scale: number | null = typeof metresPerPixel === "number"
      ? metresPerPixel : report("$input.metresPerPixel", metresPerPixel, "a scale in metres per pixel");
    if (fovValid && scale !== null)
      lens = { projection, fovDeg: null, metresPerPixel: scale };
  } else report("$input.projection", projection, "perspective or orthographic projection");
  const foreign: [string, unknown][] = Object.entries(extra);
  for (const [key, value] of foreign)
    report(`$input[${JSON.stringify(key)}]`, value, "only defined camera fields",
      `The recorded camera has an unrecognized field ${JSON.stringify(key)}.`);
  if (viewText === null || eye === null || aim === null || direction === null ||
      nearDistance === null || farDistance === null || identity === null ||
      lens === null || foreign.length !== 0)
    return { success: false, value: null, errors };
  return {
    success: true,
    value: {
      view: viewText,
      ...lens,
      position: eye,
      target: aim,
      up: direction,
      near: nearDistance,
      far: farDistance,
      ...(identity === undefined ? {} : { projectionIdentity: identity }),
    },
  };
}
