import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidBlendChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import { carrySurfaceConstructionSplitEdge } from "../construction-split/carrySurfaceConstructionSplitEdge";
import { CARRY_SOLID_BLEND_RAIL_EDGE_SHARE } from "./CARRY_SOLID_BLEND_RAIL_EDGE_SHARE";
import { CARRY_SOLID_BLEND_RAIL_REPAIR_ROWS } from "./CARRY_SOLID_BLEND_RAIL_REPAIR_ROWS";
import type { BlendRailRibbonReader } from "./BlendRailRibbonReader";
import type { ISolidBlendCarriedRail } from "./ISolidBlendCarriedRail";
import { carrySolidBlendRailDirection } from "./carrySolidBlendRailDirection";
import { carrySolidBlendRailInside } from "./carrySolidBlendRailInside";
import { carrySolidBlendRailOn } from "./carrySolidBlendRailOn";
import { carrySolidBlendRailRepair } from "./carrySolidBlendRailRepair";
import { carrySolidBlendRailRibbon } from "./carrySolidBlendRailRibbon";
import { carrySolidBlendRailSeam } from "./carrySolidBlendRailSeam";
import { carrySolidBlendRailSplice } from "./carrySolidBlendRailSplice";
import { carrySolidBlendRailTransverse } from "./carrySolidBlendRailTransverse";
import { prepareBlendRailChart } from "./prepareBlendRailChart";

/**
 * Evaluate both registered curves on their owning surfaces. Where the kept
 * chart has room for a continuation, carry the owner's complete two-jet
 * across the seam. The middle of the strip retains its original ribbons. A
 * rail across multiple faces continues to use the atlas clipping path.
 */
export function carrySolidBlendRail(
  strip: IAutoMovieSolidSurface,
  blend: IAutoMovieSolidBlendChain.IBlend,
  host: readonly IAutoMovieSolidSurface[],
  part: IAutoMovieSolidSurface,
): IAutoMovieResult<ISolidBlendCarriedRail | null, IAutoMovieGeometryError, null> {
  const faces: readonly number[] | undefined = blend.host.faces;
  if (faces === undefined || faces.length === 0)
    return { success: true, value: null };
  const first: number = faces[0]!;
  if (!faces.every((face: number): boolean => face === first))
    return { success: true, value: null };
  const parent: IAutoMovieSolidSurface = host[first]!;
  const from = prepareBlendRailChart(blend.host.chart, parent.period);
  const to = prepareBlendRailChart(blend.part.chart, part.period);
  if (
    parent.period === undefined ||
    part.period === undefined ||
    !carrySolidBlendRailInside(parent, from.u.bounds) ||
    !carrySolidBlendRailInside(part, to.u.bounds)
  )
    return { success: true, value: null };

  const length: number = blend.length;
  const carried: IAutoMovieSolidSurface =
    carrySurfaceConstructionSplitEdge(
      strip,
      length,
      (c) => carrySolidBlendRailOn(part, to.at(c)),
      (c) => carrySolidBlendRailOn(parent, from.at(c)),
    );
  const firstJets: IAutoMovieSolidSurface.IJet[] = [];
  const lastJets: IAutoMovieSolidSurface.IJet[] = [];
  const widths: number[] = [];
  for (const [k, p] of blend.host.chart.entries()) {
    const first = parent.jet(...p);
    if (!first.success) return first;
    const last = part.jet(...blend.part.chart[k]!);
    if (!last.success) return last;
    const a = first.value;
    const b = last.value;
    firstJets.push(a);
    lastJets.push(b);
    widths.push(Vector.norm(Vector.sub(a.p, b.p)));
  }
  const left = carrySolidBlendRailDirection(blend.across, firstJets, widths);
  const right = carrySolidBlendRailDirection(
    blend.partAcross,
    lastJets,
    widths,
  );
  const count: number = blend.part.chart.length;
  const startSign: number = -strip.orientation * parent.orientation;
  const endSign: number = strip.orientation * part.orientation;
  const startRegular: boolean =
    left === null || carrySolidBlendRailTransverse(from, left, startSign, count);
  const endRegular: boolean =
    right === null || carrySolidBlendRailTransverse(to, right, endSign, count);
  const folded: boolean = !startRegular || !endRegular;
  const repair = folded
    ? carrySolidBlendRailRepair(
        strip,
        length,
        parent,
        part,
        from,
        to,
        widths,
        startSign,
        endSign,
      )
    : { success: true as const, value: null };
  if (!repair.success) return repair;
  const repaired = repair.value;
  const a: BlendRailRibbonReader | null =
    left === null || !startRegular || repaired !== null
      ? null
      : carrySolidBlendRailRibbon(
          parent,
          from,
          left,
          CARRY_SOLID_BLEND_RAIL_EDGE_SHARE,
        );
  const b: BlendRailRibbonReader | null =
    right === null || !endRegular || repaired !== null
      ? null
      : carrySolidBlendRailRibbon(
          part,
          to,
          right,
          CARRY_SOLID_BLEND_RAIL_EDGE_SHARE,
        );
  return { success: true, value: {
    surface:
      repaired ??
      (a === null && b === null
        ? carried
        : {
            ...carried,
            jet: (u: number, c: number) => {
              const s: number = u / length;
              if (s >= 0 && s < CARRY_SOLID_BLEND_RAIL_EDGE_SHARE && a !== null)
                return carrySolidBlendRailSplice(carried, a, u, c, s, 1, length);
              if (s <= 1 && s > 1 - CARRY_SOLID_BLEND_RAIL_EDGE_SHARE && b !== null)
                return carrySolidBlendRailSplice(carried, b, u, c, 1 - s, -1, length);
              return carried.jet(u, c);
            },
          }),
    start: carrySolidBlendRailSeam(from, parent.period, 0, count),
    end: carrySolidBlendRailSeam(to, part.period, length, count),
    ...(repaired === null ? {} : { minimumRows: CARRY_SOLID_BLEND_RAIL_REPAIR_ROWS }),
  } };
}
