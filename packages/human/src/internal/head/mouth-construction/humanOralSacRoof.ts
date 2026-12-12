import { AutoMovieEnginePchip64 } from "@automovie/engine";
import type {
  IAutoMovieHumanToothPlacement,
  IAutoMovieViewPart,
  IAutoMovieViewPartTop,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_MOUTH_PRIOR_SAC } from "../mouth-prior/HUMAN_MOUTH_PRIOR_SAC";

/**
 * The oral sac's fullness, its roof resting on the upper gum as the palate
 * rests on the alveolar process.
 *
 * The hard palate belongs to the upper cover of Birkholz 2013, Figure 6
 * (docs/sources/birkholz-2013-vocal-tract.md). Here the fitted conic
 * `HUMAN_MOUTH_PRIOR_SAC.vault` leaves the palatal gum at its measured
 * slope and meets the midline with a horizontal tangent.
 *
 * Across, a mouth's roof is no single arch: the cheek rises to the buccal
 * fornix over the upper gum, and inside the arch the palate's vault falls
 * from the midline to the crowns' palatal necks. One convex section must pass
 * over the upper crowns' buccal faces, so it stands as high there as at the
 * midline and leaves the upper teeth hanging under a flat roof many
 * millimetres above their gum.
 *
 * So each upper quarter is a chain of three corner conics. The cheek runs
 * from its guide to the gum's buccal extreme A, leaving it inward. A span
 * clears the attached gum (`humanGingiva`) and runs to the gum's
 * palatal extreme B. The vault runs from B to the midline guide by
 * `HUMAN_MOUTH_PRIOR_SAC.vault`, leaving B at its foot's slope. A and B stand
 * over the gum's thickness and half a mucosa beyond the crown. A stands
 * a quarter of a mucosa over the gum and B at least that much over A
 * (Own). The span turns concave, as the palate meets the gum, so the vault's
 * foot is never shallower than the slope that puts the span's corner halfway
 * across the gum, twice its chord's (Own); the vault law's own is steeper
 * wherever the roof rests. Each conic is then admitted while
 * `0 < uB < uA < W` and `0 < vA < vB < H`, its tangents meeting ahead of
 * both ends, and the section stays star-shaped about its axis.
 *
 * A and B follow the teeth as shares of each section's box, through the
 * teeth by the shape-preserving cubic, so the chain scales with the section.
 * Behind the last molar they hold their shares into the pharynx, the fauces
 * arching under the velum as the palate does: MetaHuman's keeps its vault a
 * molar's width behind its last molar, 17.7 mm above the stomion 6 mm off the
 * midline, while its sides fall to the tuberosity, 7.7 to 12.4 mm up 28 to
 * 30 mm off it. A roof gathering there rose as a wall behind the molars.
 *
 * Ahead of the canine, as MetaHuman's vault still rises 6.3 mm from the
 * canine's gum 12 mm off the midline 18 mm behind the lips' front, the arch
 * turns across the sections, and the palate flattens into a shelf behind the
 * incisors: MetaHuman's lies flat within 0.4 mm across 12 mm at 16 mm. There
 * the chain gathers under the midline over the canine's width by a quintic
 * smoothstep; gathered, the cheek is the section's quarter conic within a
 * hundredth of its height. The span stays concave as it gathers, since a
 * span turning convex would pass through a straight one, which no conic
 * forms. The gathered outline bounds the shoulder heights where the
 * clearance envelope would reach the midline.
 *
 * By the same weight the cheek's and the floor's shoulders round from the
 * sac's own to an ellipse's, `sqrt 2 - 1`: ahead of the canine the sections
 * are the vestibule's dome's, closed by parabolas in plan and profile as an
 * elliptic paraboloid is, whose sections are ellipses. MetaHuman's bag cut 8
 * to 16 mm behind the lips' front has upper shoulders 0.35 to 0.62 and lower
 * ones -0.07 to 0.55, where its cavity's lower ones behind are 0.68 to 0.79.
 * The cavity's square corner turned across the phases at which the lips'
 * lining meets the sac as the dome narrowed, and the lining, which carries
 * the sac on past its rail, folded there into a fin.
 *
 * @param props.teeth The teeth.
 * @param props.origin The sac's back pole, `[x, y]`, mm.
 * @param props.along The sac's axis, unit `[x, y]`.
 * @param props.up The sac's chart `v`, unit `[x, y]`.
 * @param props.stations The sac's stations, mm, increasing; one knot each.
 * @param props.width The section's `+u` extent at each station, mm.
 * @param props.high The section's `+v` extent at each station, mm.
 * @param props.shoulder The sac's own quarter shoulder share.
 * @returns The fullness.
 */
export function humanOralSacRoof(props: {
  teeth: readonly IAutoMovieHumanToothPlacement[];
  origin: readonly [number, number];
  along: readonly [number, number];
  up: readonly [number, number];
  stations: readonly number[];
  width: readonly number[];
  high: readonly number[];
  shoulder: number;
}): IAutoMovieViewPartTop {
  const vault = HUMAN_MOUTH_PRIOR_SAC.vault;
  const cover: number = HUMAN_MOUTH_PRIOR_MUCOSA / 2;
  const rise: number = HUMAN_MOUTH_PRIOR_MUCOSA / 4;

  // The canine and the upper teeth behind it on the +Z side, back to front.
  function station(x: number, y: number): number {
    return (
      (x - props.origin[0]) * props.along[0] +
      (y - props.origin[1]) * props.along[1]
    );
  }
  function neck(t: IAutoMovieHumanToothPlacement): number {
    return station(t.neck[0], t.neck[1]);
  }
  const posterior: IAutoMovieHumanToothPlacement[] = props.teeth
    .filter(
      (t: IAutoMovieHumanToothPlacement): boolean =>
        t.jaw === "upper" && t.neck[2] > 0 && t.crown.kind !== "incisor",
    )
    .sort((a, b): number => neck(a) - neck(b));
  if (posterior.length < 2 || posterior.at(-1)!.crown.kind !== "canine")
    throw new Error("sac roof requires the canine and a tooth behind it");
  const canine: IAutoMovieHumanToothPlacement = posterior.at(-1)!;

  // The section's box at a station, read between the stations' boxes.
  function box(s: number): [number, number] {
    const k: number = Math.min(
      props.stations.length - 2,
      Math.max(0, props.stations.findIndex((x: number): boolean => x > s) - 1),
    );
    const t: number =
      (s - props.stations[k]!) / (props.stations[k + 1]! - props.stations[k]!);
    return [
      props.width[k]! + t * (props.width[k + 1]! - props.width[k]!),
      props.high[k]! + t * (props.high[k + 1]! - props.high[k]!),
    ];
  }
  // The gum's buccal (sign 1) or palatal (-1) extreme of each tooth as
  // shares of the section's box at its station, `[station, u, v]`, by
  // increasing station.
  function line(sign: 1 | -1): [number, number, number][] {
    return posterior
      .map((t: IAutoMovieHumanToothPlacement): [number, number, number] => {
        const plan: number = Math.hypot(t.out[0], t.out[2]);
        const reach: number = sign * (t.crown.depth / 2 + cover);
        const x: number = t.neck[0] + (t.out[0] / plan) * reach;
        const y: number = t.neck[1] + HUMAN_MOUTH_PRIOR_GINGIVA + rise;
        const s: number = station(x, y);
        const [W, H] = box(s);
        return [
          s,
          (t.neck[2] + (t.out[2] / plan) * reach) / W,
          ((x - props.origin[0]) * props.up[0] +
            (y - props.origin[1]) * props.up[1]) /
            H,
        ];
      })
      .sort((a, b): number => a[0] - b[0]);
  }
  // Each line's shares through its teeth by the shape-preserving cubic, flat
  // at its ends and held beyond, so the chain scales with the section: a line
  // kinked at each tooth creased the palate across there.
  function smooth(
    points: readonly [number, number, number][],
  ): (s: number) => [number, number] {
    const xs: number[] = points.map((p): number => p[0]);
    const [u, v] = [1, 2].map((k: number): AutoMovieEnginePchip64 => {
      const values: number[] = points.map((p): number => p[k]!);
      const slopes: number[] = AutoMovieEnginePchip64.slopes(xs, values);
      slopes[0] = 0;
      slopes[slopes.length - 1] = 0;
      return new AutoMovieEnginePchip64(xs, values, slopes);
    }) as [AutoMovieEnginePchip64, AutoMovieEnginePchip64];
    return (s: number): [number, number] => {
      const x: number = Math.min(xs.at(-1)!, Math.max(xs[0]!, s));
      return [u.at(x), v.at(x)];
    };
  }
  const buccal: (s: number) => [number, number] = smooth(line(1));
  const palatal: (s: number) => [number, number] = smooth(line(-1));
  function weight(s: number): number {
    const c: number = Math.min(
      1,
      Math.max(0, 1 - (s - neck(canine)) / canine.crown.width),
    );
    return c * c * c * (10 - 15 * c + 6 * c * c);
  }

  const weights: number[] = props.stations.map(weight);

  // Each station's chain `[uA, vA, uB, vB, foot]`: the shares of its box
  // gathered under the midline, mixed toward the gum's extremes by the
  // station's weight; the foot is the vault's slope at B, radians.
  const GATHERED: readonly number[] = [0.1, 0.99, 0.05, 0.995];
  const rows: [number, number, number, number, number][] = props.stations.map(
    (s: number, i: number): [number, number, number, number, number] => {
      const W: number = props.width[i]!;
      const H: number = props.high[i]!;
      if (!(W > 0 && H > 0)) return [0, 0, 0, 0, 0];
      const w: number = weights[i]!;
      const [a0, b0] = buccal(s);
      const [c0, d0] = palatal(s);
      // Limit the shoulder heights to keep the span below the midline.
      const gum: number[] = [
        a0,
        Math.min(b0, GATHERED[1]!),
        c0,
        Math.min(Math.max(d0, b0 + rise / H), GATHERED[3]!),
      ];
      const [a, b, c, d] = GATHERED.map(
        (g: number, k: number): number => g + w * (gum[k]! - g),
      ) as [number, number, number, number];
      const chord: number = ((d - b) * H) / ((a - c) * W);
      const foot: number = Math.max(
        (vault.slope * (1 - d) * H) / (c * W),
        2 * chord,
      );
      if (!(0 < c && c < a && a < 1 && 0 < b && b < d && d < 1))
        throw new Error(
          `sac roof: the upper gum leaves the section at station ${s} mm (shares ${[a, b, c, d].join(", ")})`,
        );
      return [a * W, b * H, c * W, d * H, Math.atan(foot)];
    },
  );
  // A pole's section is a point; its foot repeats its neighbour's.
  for (let i: number = 0; i < rows.length; ++i)
    if (rows[i]![0] === 0)
      rows[i]![4] = (i === 0 ? rows[1] : rows[i - 1])![4];

  function outline(
    name: string,
    read: (row: [number, number, number, number, number], i: number) => number,
  ): IAutoMovieViewPart.IOutline {
    return {
      knots: rows.map(
        (row, i: number): IAutoMovieViewPart.IKnot => ({
          site: `mouth.sac.roof.${name}.${i}`,
          station: props.stations[i]!,
          value: read(row, i),
        }),
      ),
    };
  }
  // The cheek's and the floor's shoulder: the sac's own where the roof
  // rests, an ellipse's (`sqrt 2 - 1`) ahead of the canine, by the same
  // weight.
  const ellipse: number = Math.SQRT2 - 1;
  function outer(_: unknown, i: number): number {
    return ellipse + weights[i]! * (props.shoulder - ellipse);
  }
  const span: number = 0.5;
  return {
    kind: "top",
    shoulders: [
      outline("cheek", outer),
      outline("vault", () => vault.shoulder),
      outline("floor", outer),
      outline("floor", outer),
    ],
    pieces: [
      [
        {
          u: outline("buccal.u", (r) => r[0]),
          v: outline("buccal.v", (r) => r[1]),
          angle: outline("buccal.angle", () => Math.PI),
          shoulder: outline("span", () => span),
        },
        {
          u: outline("palatal.u", (r) => r[2]),
          v: outline("palatal.v", (r) => r[3]),
          angle: outline("palatal.angle", (r) => Math.PI - r[4]),
          shoulder: outline("vault", () => vault.shoulder),
        },
      ],
      [
        {
          u: outline("palatal.u", (r) => -r[2]),
          v: outline("palatal.v", (r) => r[3]),
          angle: outline("palatal.angle", (r) => Math.PI + r[4]),
          shoulder: outline("span", () => span),
        },
        {
          u: outline("buccal.u", (r) => -r[0]),
          v: outline("buccal.v", (r) => r[1]),
          angle: outline("buccal.angle", () => Math.PI),
          shoulder: outline("cheek", outer),
        },
      ],
      [],
      [],
    ],
  };
}
