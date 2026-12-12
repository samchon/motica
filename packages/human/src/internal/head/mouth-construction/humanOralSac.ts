import {
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanOralCavitySection,
  IAutoMovieHumanToothPlacement,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";
import type { IHumanMouthConstructionParams } from "./IHumanMouthConstructionParams";
import { humanMouthArchEnvelope } from "./humanMouthArchEnvelope";
import { humanMouthOutline } from "./humanMouthOutline";
import { humanOralSacRoof } from "./humanOralSacRoof";

/**
 * The oral lining's sac: one closed loft from a pole at the pharynx through
 * the cavity's sections to a pole in front of the upper incisors, which the
 * mouth's port opens into.
 *
 * Birkholz 2013, Figure 6, places an upper cover over a lower cover
 * (docs/sources/birkholz-2013-vocal-tract.md). A single loft joins the
 * palate and velum to the floor at the cheeks (`HUMAN_MOUTH_PRIOR_SAC`).
 * The front dome wraps the dental arch at the vestibule (Gray 1918, XI.2a).
 *
 * The axis runs straight from the back pole to the front pole, its chart
 * `u` lateral (+Z) and `v` square to it upward. Behind, the sections are the
 * mouth's cavity sections behind the dome's deepest one, the roof of each
 * the palate or velum and its half width the cheeks' at the axis. In front,
 * the vestibule's wall is a dome over the
 * teeth closed by two parabolas, as a cavity wrapped over a parabolic arch
 * is: in plan its half width is `width sqrt(back / Lw)` at a depth `back`
 * behind the front pole, where `Lw` reaches the canines' necks; in the
 * midsagittal plane its height above and below the vestibule's middle is
 * `reach sqrt(back / Lh)`, where `Lh` reaches the central incisors' labial
 * faces at the fornix, with their mucosa, so the lining stands outside them.
 * The front pole stands `params.sac.domeClearanceMm` ahead of the upper
 * incisors' labial faces with their mucosa (Own, a clearance).
 *
 * In plan the lining also rests on the dental arch: its half width is never
 * less than the crowns' plan hull grown by the gum's half-mucosa cover
 * and the vestibule's full mucosal thickness
 * (`humanMouthArchEnvelope`), which the arch's squarer canine region needs
 * beyond the dome's parabola. From the cavity's sections to the dome's
 * deepest one, where the hull stands, the half width is read off it every
 * `params.sac.archStepMm` at most, no less than the line between the
 * neighbouring sections' half widths.
 *
 * In the midsagittal plane the palate falls from its front on to the upper
 * central incisors' palatal gum. The roof clears the entire attached gum by
 * half a mucosa before rising to the upper fornix. The floor includes one
 * mucosa below the lower fornix where the dome curves up at the sides. Each
 * step keeps its sections' shape (`humanMouthOutline`), where a natural cubic
 * would ring past it as a crease.
 *
 * Across, the roof rests on the upper gum from the last molar to the canine,
 * the cheek meeting the gum's buccal face and the palate's vault its palatal
 * one (`humanOralSacRoof`). Its chain reads each section's box as the loft
 * does, the extents closing at the poles.
 *
 * @param mouth The mouth.
 * @param params The construction's parameters.
 * @returns The sac, and the stations of its frontmost cavity section and of
 *   its front pole, mm.
 */
export function humanOralSac(
  mouth: IAutoMovieHumanOralAnatomy,
  params: IHumanMouthConstructionParams,
): { part: IAutoMovieViewPart; back: number; front: number } {
  const mucosa: number = HUMAN_MOUTH_PRIOR_MUCOSA;
  const vestibule = mouth.vestibule;
  function tooth(name: string): IAutoMovieHumanToothPlacement {
    const found: IAutoMovieHumanToothPlacement | undefined = mouth.teeth.find(
      (t: IAutoMovieHumanToothPlacement): boolean => t.name === name,
    );
    if (found === undefined) throw new Error(`mouth has no tooth ${name}`);
    return found;
  }
  // The labial face's forward place at a height, along the crown's axis.
  function labialAt(t: IAutoMovieHumanToothPlacement, y: number): number {
    const k: number = (y - t.neck[1]) / t.axis[1];
    return t.neck[0] + t.axis[0] * k + (t.out[0] * t.crown.depth) / 2;
  }
  const upper: IAutoMovieHumanToothPlacement = tooth(
    "upper.right.centralIncisor",
  );
  const lower: IAutoMovieHumanToothPlacement = tooth(
    "lower.right.centralIncisor",
  );
  const upperFornix: number = vestibule.y + vestibule.up;
  // The lower vestibule curves away on either side of the incisors.
  // Keep one mucosal thickness under the attached gum across that bend.
  const lowerFornix: number = vestibule.y - vestibule.down - mucosa;
  const upperEdge: number = upper.neck[1] + upper.axis[1] * upper.crown.height;
  const top: number =
    Math.max(labialAt(upper, upperFornix), labialAt(upper, upperEdge)) +
    mucosa +
    params.sac.domeClearanceMm;
  const reachUp: number = top - (labialAt(upper, upperFornix) + mucosa);
  const reachDown: number = top - (labialAt(lower, lowerFornix) + mucosa);
  // The dome reaches its full width at the canine neck with its mucosa.
  // The band meets that surface farther forward at the gum. Moving the
  // dome with the band shortened the palate's transition to the vault.
  const reachWide: number = top - (tooth("upper.right.canine").neck[0] + mucosa);
  const middle: number = vestibule.y + (vestibule.up - vestibule.down) / 2;
  const arch: (x: number) => number = humanMouthArchEnvelope(
    mouth.teeth,
    mucosa + mucosa / 2,
  );
  function dome(depth: number): number {
    return Math.max(
      vestibule.width * Math.sqrt(Math.min(1, depth / reachWide)),
      arch(top - depth),
    );
  }

  // World sections `(x, y, half width, up, down)`, back to front: the back
  // pole at the last cavity section's centre, closing on that section as a
  // rounded end (`HUMAN_MOUTH_ROUNDED_END`), the cavity's sections behind the
  // dome's deepest, the dome's and the front pole.
  const deepest: number = top - params.sac.domeShares[0]! * reachWide;
  const back: [number, number] = [mouth.pharynx[0], mouth.pharynx[1]];
  const cavity: IAutoMovieHumanOralCavitySection[] = mouth.cavity
    .filter(
      (section: IAutoMovieHumanOralCavitySection): boolean =>
        section.x < deepest - params.sac.archStepMm / 2,
    )
    .reverse();
  if (cavity.length === 0)
    throw new Error("sac requires a cavity section behind the vestibule");
  const last: IAutoMovieHumanOralCavitySection = cavity[0]!;
  const lastWidth: number = Math.max(last.width, arch(last.x));
  const sections: [number, number, number, number, number][] = [
    [back[0], back[1], 0, 0, 0],
    ...HUMAN_MOUTH_ROUNDED_END.map(
      ([share, reach]): [number, number, number, number, number] => [
        back[0] + share * (last.x - back[0]),
        back[1] + share * (last.y - back[1]),
        reach * lastWidth,
        reach * last.up,
        reach * last.down,
      ],
    ),
    ...cavity.map(
      (
        section: IAutoMovieHumanOralCavitySection,
      ): [number, number, number, number, number] => [
        section.x,
        section.y,
        Math.max(section.width, arch(section.x)),
        section.up,
        section.down,
      ],
    ),
    ...params.sac.domeShares.map(
      (share: number): [number, number, number, number, number] => {
        const depth: number = share * reachWide;
        return [
          top - depth,
          middle,
          dome(depth),
          (upperFornix - middle) * Math.sqrt(Math.min(1, depth / reachUp)),
          (middle - lowerFornix) * Math.sqrt(Math.min(1, depth / reachDown)),
        ];
      },
    ),
    [top, middle, 0, 0, 0],
  ];
  const length: number = Math.hypot(top - back[0], middle - back[1]);
  const d: [number, number] = [
    (top - back[0]) / length,
    (middle - back[1]) / length,
  ];
  const v: [number, number] = [-d[1], d[0]];
  const rows = sections.map(([x, y, w, up, down]) => {
    const c: [number, number] = [x - back[0], y - back[1]];
    const off: number = c[0] * v[0] + c[1] * v[1];
    return {
      station: c[0] * d[0] + c[1] * d[1],
      width: w,
      high: w === 0 ? 0 : off + up,
      low: w === 0 ? 0 : off - down,
    };
  });
  function outline(
    read: (row: (typeof rows)[number]) => number,
  ): IAutoMovieViewPart.IOutline {
    return {
      knots: rows.map(
        (row, i: number): IAutoMovieViewPart.IKnot => ({
          site: `mouth.sac.${i}`,
          station: row.station,
          value: read(row),
        }),
      ),
    };
  }
  // Between the cavity's sections and on to the dome's deepest, the arch's
  // half width where it stands under the teeth, every archStep at most, no
  // less than the line between the neighbouring sections' widths.
  const first: number = 1 + HUMAN_MOUTH_ROUNDED_END.length;
  const widths: { station: number; width: number }[] = rows.slice(0, first);
  for (let k: number = first; k < first + cavity.length; ++k) {
    const [x0] = sections[k]!;
    const [x1] = sections[k + 1]!;
    const a = rows[k]!;
    const b = rows[k + 1]!;
    widths.push(a);
    const between: number = Math.max(
      0,
      Math.ceil((x1 - x0) / params.sac.archStepMm) - 1,
    );
    for (let i: number = 1; i <= between; ++i) {
      const t: number = i / (between + 1);
      const reach: number = arch(x0 + t * (x1 - x0));
      if (reach > 0)
        widths.push({
          station: a.station + t * (b.station - a.station),
          width: Math.max(a.width + t * (b.width - a.width), reach),
        });
    }
  }
  widths.push(...rows.slice(first + cavity.length));
  function across(sign: number): IAutoMovieViewPart.IOutline {
    return {
      knots: widths.map(
        (row, i: number): IAutoMovieViewPart.IKnot => ({
          site: `mouth.sac.width.${i}`,
          station: row.station,
          value: sign * row.width,
        }),
      ),
    };
  }
  // The floor steps from the cavity's onto the dome's held lower fornix: a
  // natural cubic rings past the step. The step's run is the cavity's
  // frontmost section and the dome's sections at the fornix's full depth.
  function floor(): IAutoMovieViewPart.IOutline {
    const held: number = params.sac.domeShares.filter(
      (share: number): boolean => share * reachWide >= reachDown,
    ).length;
    return held === 0
      ? outline((row) => row.low)
      : humanMouthOutline(
          "mouth.sac",
          rows.map((row): [number, number] => [row.station, row.low]),
          [first + cavity.length - 1, first + cavity.length + held - 1],
        );
  }
  const start: number = rows[0]!.station;
  const end: number = rows.at(-1)!.station;
  const count: number = Math.ceil((end - start) / params.sac.stepMm);
  const stations: number[] = Array.from(
    { length: count + 1 },
    (_: unknown, i: number): number =>
      i === count ? end : start + ((end - start) * i) / count,
  );
  // The roof in front of the cavity's sections: the palate falls on to the
  // upper central incisors' palatal gum with half a mucosa of clearance, then
  // rises to the fornix's held height by their neck,
  // holding it over the dome's sections ahead. A natural cubic rings past
  // each step, a crease across the palate; the run keeps their shape.
  function chart(x: number, y: number): [number, number] {
    const c: [number, number] = [x - back[0], y - back[1]];
    return [c[0] * d[0] + c[1] * d[1], c[0] * v[0] + c[1] * v[1]];
  }
  const plan: number = Math.hypot(upper.out[0], upper.out[2]);
  const palatal: [number, number] = chart(
    upper.neck[0] - (upper.out[0] / plan) * (upper.crown.depth / 2 + mucosa / 2),
    upper.neck[1] + HUMAN_MOUTH_PRIOR_GINGIVA + mucosa / 2,
  );
  const [neck, centre] = chart(upper.neck[0], middle);
  const fornix: number =
    centre +
    (upperFornix - middle) *
      Math.sqrt(Math.min(1, (top - upper.neck[0]) / reachUp));
  const cavityEnd: number = first + cavity.length;
  if (!(rows[cavityEnd - 1]!.station < palatal[0] && palatal[0] < neck))
    throw new Error(
      "sac requires the incisors' palatal gum between the palate's front and their neck",
    );
  const ahead = rows
    .slice(cavityEnd)
    .map((row, k: number) => ({ row, k }))
    .filter(({ row }): boolean => row.station > neck);
  const roof: IAutoMovieViewPart.IOutline = humanMouthOutline(
    "mouth.sac.roof",
    [
      ...rows
        .slice(0, cavityEnd)
        .map((row): [number, number] => [row.station, row.high]),
      palatal,
      [neck, fornix],
      ...ahead.map(({ row }): [number, number] => [row.station, row.high]),
    ],
    [
      cavityEnd - 1,
      cavityEnd +
        1 +
        ahead.filter(
          ({ k }): boolean =>
            k < params.sac.domeShares.length &&
            params.sac.domeShares[k]! * reachWide >= reachUp,
        ).length,
    ],
  );
  const front: IAutoMovieViewPart.IOutline = across(1);
  // The section's box at each station, as the loft reads its closing outlines.
  function sample(outline: IAutoMovieViewPart.IOutline): number[] {
    const prepared: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(outline, {
        bottom: start,
        top: end,
      });
    if (!prepared.success)
      throw new Error(`sac outline is not admitted: ${prepared.detail}`);
    return stations.map((station: number): number => {
      const value = AutoMovieEngineViewOutlineRead.value(
        prepared.value,
        station,
      );
      if (!value.success)
        throw new Error(`sac outline cannot be read at ${station}`);
      return value.value;
    });
  }
  return {
    part: {
      name: "mouth.sac",
      axis: AutoMovieEngineViewAxis.straight(
        [back[0], back[1], 0],
        [0, 0, 1],
        [v[0], v[1], 0],
      ),
      stations,
      front: { positive: front, negative: across(-1) },
      side: {
        positive: roof,
        negative: floor(),
      },
      fullness: humanOralSacRoof({
        teeth: mouth.teeth,
        origin: back,
        along: d,
        up: v,
        stations,
        width: sample(front),
        high: sample(roof),
        shoulder: params.sac.shoulder,
      }),
      pole: "both",
      order: params.sac.order,
      samples: params.sac.samples,
    },
    back: rows[first + cavity.length - 1]!.station,
    front: end,
  };
}
