import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionPortField,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { invertConstructionRailPhase } from "../solid-construction/invertConstructionRailPhase";
import { CONSTRUCTION_PORT_BAND_REFLECTED } from "./CONSTRUCTION_PORT_BAND_REFLECTED";
import { CREATE_CONSTRUCTION_PORT_BAND_DIRECT } from "./CREATE_CONSTRUCTION_PORT_BAND_DIRECT";
import { CREATE_CONSTRUCTION_PORT_BAND_SIGMA_END } from "./CREATE_CONSTRUCTION_PORT_BAND_SIGMA_END";
import type { ConstructionPortBandV2 } from "./ConstructionPortBandV2";
import type { IConstructionPortBandCurve2 } from "./IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "./IConstructionPortBandJet2";
import type { ICreateConstructionPortBandEdge } from "./ICreateConstructionPortBandEdge";
import type { ICreateConstructionPortBandInput } from "./ICreateConstructionPortBandInput";
import { constructionPortBandAdd } from "./constructionPortBandAdd";
import { constructionPortBandScale } from "./constructionPortBandScale";
import { constructionPortBandSide } from "./constructionPortBandSide";
import { constructionPortBandSigma } from "./constructionPortBandSigma";
import { createConstructionPortBandWeigh } from "./createConstructionPortBandWeigh";
import { crossConstructionPortSpeed } from "./crossConstructionPortSpeed";
import { periodicConstructionPortField } from "./periodicConstructionPortField";

export function createConstructionPortBand(
  input: ICreateConstructionPortBandInput,
): IAutoMovieResult<IAutoMovieConstructionBandEdge> {
  const {
    host,
    curve,
    child,
    childPhases,
    field,
    length: L,
    crease,
    recess,
  }: ICreateConstructionPortBandInput = input;
  const n: number = childPhases.length;
  const turn: number = 2 * Math.PI;
  /** Read column `k`'s clock, in radians. */
  function clock(k: number): number {
    return (turn * k) / n;
  }
  if (field.length !== n || curve.addresses.length !== n)
    return {
      success: false,
      reason: `the band has ${n} columns, ${field.length} factors and ${curve.addresses.length} port points`,
    };
  if (recess !== undefined && (crease === undefined || recess.length !== n))
    return {
      success: false,
      reason: `the band's ${recess.length} rim recesses need a crease and one per column of its ${n}`,
    };
  // The rims' offsets from the host on the curve, one periodic cubic per axis.
  const offsets: IAutoMovieConstructionPortField.IField[] | null =
    recess === undefined
      ? null
      : [0, 1, 2].map(
          (i: number): IAutoMovieConstructionPortField.IField =>
            periodicConstructionPortField(
              recess.map((e: AutoMovieVector3Tuple): number => e[i]!),
            ),
        );

  // Each column's cross speeds, the column strip's own ribbons: factor times the column's chord over each side's speed along its direction.
  const sense: number = Math.sign(childPhases[n - 1]! - childPhases[0]!);
  const starts: number[] = [];
  const ends: number[] = [];
  for (let k: number = 0; k < n; ++k) {
    const [u, v]: ConstructionPortBandV2 = curve.addresses[k]!;
    const h: IAutoMovieSolidSurface.IJet = host.jet(u, v);
    const station: number = child.rail.at(childPhases[k]!)[0];
    const far: IAutoMovieSolidSurface.IJet = child.surface.jet(
      station,
      childPhases[k]!,
    );
    const chord: number = AutoMovieEngineSolidVector.norm(
      AutoMovieEngineSolidVector.sub(
        far.p,
        recess === undefined
          ? h.p
          : AutoMovieEngineSolidVector.add(h.p, recess[k]!),
      ),
    );
    const [du, dv]: ConstructionPortBandV2 = curve.inward[k]!;
    // A crease leaves along its unit direction, a host ribbon along the host read into the curve.
    const speed: number =
      crease !== undefined
        ? 1
        : AutoMovieEngineSolidVector.norm(
            AutoMovieEngineSolidVector.combine([
              [du, h.u],
              [dv, h.v],
            ]),
          );
    starts.push((field[k]! * chord) / speed);
    ends.push((field[k]! * chord) / AutoMovieEngineSolidVector.norm(far.u));
  }
  const ga: IAutoMovieConstructionPortField.IField =
    crossConstructionPortSpeed(starts);
  const gb: IAutoMovieConstructionPortField.IField =
    crossConstructionPortSpeed(ends);
  const delta: IAutoMovieConstructionPortField.IField = periodicConstructionPortField(
    childPhases.map(
      (phase: number, k: number): number => phase - sense * clock(k),
    ),
  );

  // Admission from the fields' own bounds: positive speeds and a monotone correspondence.
  if (ga.bounds[0] <= 0 || gb.bounds[0] <= 0)
    return {
      success: false,
      reason:
        "a side's cross speed between the band's columns is not positive",
    };
  if (
    !(
      sense !== 0 &&
      (sense > 0 ? 1 + delta.slopes[0] > 0 : 1 - delta.slopes[1] > 0)
    )
  )
    return {
      success: false,
      reason:
        "the part's phase between the band's columns does not advance with its clock",
    };

  /** Read the part's phase at a band clock, with two derivatives. */
  function phase(c: number): [number, number, number] {
    const [x, x1, x2]: [number, number, number] = delta.at(c);
    return [sense * c + x, sense + x1, x2];
  }

  // Every reading inside its side's domain, span by span: over the clocks of one column span each field lies within its controls
  // there (`IAutoMovieConstructionPortField.IField.range`). The host is read at the station `y0 + a cos c (r - t g)`, the part at `rho(chi) - into t g`, for
  // `t` in `[0, sigma(1)]`.
  const y0: number = (curve.reach[0] + curve.reach[1]) / 2;
  for (let k: number = 0; k < n; ++k) {
    const [from, to]: [number, number] = [clock(k), clock(k + 1)];
    // A crease reads the host on the curve only.
    if (host.domain !== undefined && crease === undefined) {
      const r: [number, number] = curve.share.range(from, to);
      const g: [number, number] = ga.range(from, to);
      const factors: [number, number] = [
        r[0] - CREATE_CONSTRUCTION_PORT_BAND_SIGMA_END * g[1],
        r[1],
      ];
      const cosines: number[] = [Math.cos(from), Math.cos(to)];
      if (Math.floor(from / Math.PI) !== Math.floor(to / Math.PI))
        cosines.push(Math.floor(to / Math.PI) % 2 === 0 ? 1 : -1);
      const products: number[] = cosines.flatMap((w: number): number[] => [
        w * factors[0],
        w * factors[1],
      ]);
      if (
        y0 + curve.semi * Math.min(...products) < host.domain[0] ||
        y0 + curve.semi * Math.max(...products) > host.domain[1]
      )
        return {
          success: false,
          reason: `the band reads the host past its domain inside the port curve between columns ${k} and ${k + 1}`,
        };
    }
    if (child.surface.domain !== undefined) {
      const rho: [number, number] = child.rail.range(
        phase(from)[0],
        phase(to)[0],
      );
      const reach: number = CREATE_CONSTRUCTION_PORT_BAND_SIGMA_END * gb.range(from, to)[1];
      if (
        rho[0] - Math.max(0, -child.into * reach) < child.surface.domain[0] ||
        rho[1] + Math.max(0, child.into * reach) > child.surface.domain[1]
      )
        return {
          success: false,
          reason: `the band reads the part past its domain on its kept side of its rail between columns ${k} and ${k + 1}`,
        };
    }
  }

  /** Read the rail's chart curve on the part at a band clock. */
  function rail(c: number): IConstructionPortBandCurve2 {
    const [chi, chi1, chi2]: [number, number, number] = phase(c);
    const [r, r1, r2]: [number, number, number] = child.rail.at(chi);
    return {
      p: [r, chi],
      d1: [r1 * chi1, chi1],
      d2: [r2 * chi1 * chi1 + r1 * chi2, chi2],
    };
  }

  /** Read the host's reading direction `g d`, into the port curve. */
  function inside(c: number): IConstructionPortBandCurve2 {
    const [g, g1, g2]: [number, number, number] = ga.at(c);
    const { d, first, second }: { d: ConstructionPortBandV2; first: ConstructionPortBandV2; second: ConstructionPortBandV2 } =
      curve.direction(c);
    return {
      p: [g * d[0], g * d[1]],
      d1: [g1 * d[0] + g * first[0], g1 * d[1] + g * first[1]],
      d2: [
        g2 * d[0] + 2 * g1 * first[0] + g * second[0],
        g2 * d[1] + 2 * g1 * first[1] + g * second[1],
      ],
    };
  }

  /** Read the part's direction `g (into, 0)` from rail into kept side. */
  function kept(c: number): IConstructionPortBandCurve2 {
    const [g, g1, g2]: [number, number, number] = gb.at(c);
    return {
      p: [g * child.into, 0],
      d1: [g1 * child.into, 0],
      d2: [g2 * child.into, 0],
    };
  }

  /**
   * Read the crease side `H(x(c)) + e(c) + t g(c) D` with its `(t, c)` 2-jet:
   * the host on the curve, its clock derivatives by the chain rule on the
   * surface's 2-jet, the rims' recess from it, and the straight ray along `D`,
   * which has no second derivative in `t`.
   */
  function creased(
    D: AutoMovieVector3Tuple,
    x: IConstructionPortBandCurve2,
    c: number,
    t: number,
  ): IConstructionPortBandJet2 {
    const on: IConstructionPortBandJet2 = constructionPortBandSide(
      host,
      x,
      { p: [0, 0], d1: [0, 0], d2: [0, 0] },
      0,
      CREATE_CONSTRUCTION_PORT_BAND_DIRECT,
    );
    const [g, g1, g2]: [number, number, number] = ga.at(c);
    const e: [number, number, number][] =
      offsets === null
        ? [
            [0, 0, 0],
            [0, 0, 0],
            [0, 0, 0],
          ]
        : offsets.map(
            (o: IAutoMovieConstructionPortField.IField): [number, number, number] =>
              o.at(c),
          );
    return {
      p: AutoMovieEngineSolidVector.combine([
        [1, on.p],
        [1, [e[0]![0], e[1]![0], e[2]![0]]],
        [t * g, D],
      ]),
      s: AutoMovieEngineSolidVector.scale(D, g),
      v: AutoMovieEngineSolidVector.combine([
        [1, on.v],
        [1, [e[0]![1], e[1]![1], e[2]![1]]],
        [t * g1, D],
      ]),
      ss: [0, 0, 0],
      sv: AutoMovieEngineSolidVector.scale(D, g1),
      vv: AutoMovieEngineSolidVector.combine([
        [1, on.vv],
        [1, [e[0]![2], e[1]![2], e[2]![2]]],
        [t * g2, D],
      ]),
    };
  }

  const surface: IAutoMovieSolidSurface = {
    name: input.name,
    orientation: input.orientation,
    period: turn,
    domain: [0, L],
    jet: (u: number, c: number): IAutoMovieSolidSurface.IJet => {
      const s: number = u / L;
      const zero: AutoMovieVector3Tuple = [0, 0, 0];
      let out: IConstructionPortBandJet2 = {
        p: zero,
        s: zero,
        v: zero,
        ss: zero,
        sv: zero,
        vv: zero,
      };

      // Each side's term vanishes with its whole 2-jet at the other side's seam (`W(1) = W'(1) = W''(1) = 0`).
      if (s !== 1) {
        const edge: ICreateConstructionPortBandEdge = curve.at(c);
        const x: IConstructionPortBandCurve2 = {
          p: edge.point,
          d1: edge.first,
          d2: edge.second,
        };
        out = constructionPortBandAdd(
          out,
          createConstructionPortBandWeigh(
            crease === undefined
              ? constructionPortBandSide(
                  host,
                  x,
                  inside(c),
                  constructionPortBandSigma(s)[0],
                  CREATE_CONSTRUCTION_PORT_BAND_DIRECT,
                )
              : creased(crease, x, c, constructionPortBandSigma(s)[0]),
            s,
            1,
          ),
        );
      }
      if (s !== 0)
        out = constructionPortBandAdd(
          out,
          createConstructionPortBandWeigh(
            constructionPortBandSide(child.surface, rail(c), kept(c), constructionPortBandSigma(1 - s)[0], CONSTRUCTION_PORT_BAND_REFLECTED),
            1 - s,
            -1,
          ),
        );
      return {
        p: out.p,
        u: constructionPortBandScale(out.s, 1 / L),
        v: out.v,
        uu: constructionPortBandScale(out.ss, 1 / (L * L)),
        uv: constructionPortBandScale(out.sv, 1 / L),
        vv: out.vv,
      };
    },
  };
  const value: IAutoMovieConstructionBandEdge = {
    surface,
    rail: (c: number): ConstructionPortBandV2 => rail(c).p,
    clock: (target: number): number =>
      invertConstructionRailPhase(phase, sense, turn, target),
  };
  return { success: true, value };
}
