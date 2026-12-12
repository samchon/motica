import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSweepSpine,
  IAutoMovieSweepTransport,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { transportSweepSpine } from "./transportSweepSpine";

/** Prepare a spine transport from the authored path. */
export function loadSweepSpine(
  spine: IAutoMovieSweepSpine,
  frames: boolean,
): IAutoMovieResult<IAutoMovieSweepTransport, IAutoMovieGeometryError, null> {
  if (spine.points.length < 2)
    return refuseGeometry("surface", "sweep spine needs at least two points", {
      path: "$input.spine.points",
      value: spine.points,
    });
  const transport: IAutoMovieSweepTransport = transportSweepSpine(
    spine.points.length,
    frames,
  );
  spine.points.forEach((p: IAutoMovieVector3, k: number): void => {
    transport.points[3 * k] = p.x;
    transport.points[3 * k + 1] = p.y;
    transport.points[3 * k + 2] = p.z;
  });
  function write(
    target: Float64Array,
    v: IAutoMovieVector3 | undefined,
    what: "start" | "end",
  ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
    if (v === undefined) return null;
    if (Math.hypot(v.x, v.y, v.z) === 0)
      return refuseGeometry("surface", `sweep spine ${what} tangent must not be zero`, {
        path: `$input.spine.tangents.${what}`,
        value: v,
      });
    target[0] = v.x;
    target[1] = v.y;
    target[2] = v.z;
    return null;
  }
  transport.normal[0] = spine.normal.x;
  transport.normal[1] = spine.normal.y;
  transport.normal[2] = spine.normal.z;
  const start = write(transport.start, spine.tangents?.start, "start");
  if (start !== null) return start;
  const end = write(transport.end, spine.tangents?.end, "end");
  if (end !== null) return end;
  const loaded = transport.updateChecked();
  if (!loaded.success) return loaded;
  return { success: true, value: transport };
}
