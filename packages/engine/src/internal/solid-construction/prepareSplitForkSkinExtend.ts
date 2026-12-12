import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { AutoMovieEngineSolidVector as V } from "../../geometry/AutoMovieEngineSolidVector";
import type { PrepareSplitForkSkinJet } from "./PrepareSplitForkSkinJet";
import type { PrepareSplitForkSkinVec } from "./PrepareSplitForkSkinVec";

/** Hestenes reflection with two kept-side samples supplies the same 2-jet at station zero. */
export function prepareSplitForkSkinExtend(
  host: IAutoMovieSolidSurface,
  station: number,
  inward: number,
  s: number,
  c: number,
): ReturnType<IAutoMovieSolidSurface["jet"]> {
  if (inward * s >= 0) return host.jet(station + s, c);
  const edge = host.jet(station, c);
  if (!edge.success) return edge;
  const a = host.jet(station - s, c);
  if (!a.success) return a;
  const b = host.jet(station - 2 * s, c);
  if (!b.success) return b;
  const sample = (key: keyof PrepareSplitForkSkinJet, x: number, y: number, z: number): PrepareSplitForkSkinVec =>
    V.combine([
      [x, edge.value[key]],
      [y, a.value[key]],
      [z, b.value[key]],
    ]);
  return { success: true, value: {
    p: sample("p", 3, -3, 1),
    u: sample("u", 0, 3, -2),
    v: sample("v", 3, -3, 1),
    uu: sample("uu", 0, -3, 4),
    uv: sample("uv", 0, 3, -2),
    vv: sample("vv", 3, -3, 1),
  } };
}
