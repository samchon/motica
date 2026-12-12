import type {
  IAutoMovieSolidBlendChain,
  IAutoMovieSolidJoin,
} from "@automovie/interface";

import { solidCycleRead } from "../solid-cycle/solidCycleRead";
import type { ISolidBlendChainOfPublished } from "./ISolidBlendChainOfPublished";
import { solidBlendChainStrip } from "./solidBlendChainStrip";

export function solidBlendChainOf(
  name: string,
  join: IAutoMovieSolidJoin.IJoin,
  count: number,
): IAutoMovieSolidBlendChain.IBlend | null {
  if (count < 8 || count % 4 !== 0) return null;
  const seed: number = join.curve.points[0]!.t;
  const columns: IAutoMovieSolidJoin.IColumn[] = [];

  for (let k: number = 0; k < count; k++) {
    const c: IAutoMovieSolidJoin.IColumn | null = join.column(
      seed + (2 * Math.PI * k) / count,
    ).value;
    if (c === null) return null;

    // A column with a vanishing outward source (a solve that failed
    // silently) is refused, never published into a chain.
    if (Math.hypot(...c.outward) <= 0) return null;
    columns.push(c);
  }

  const r0: IAutoMovieSolidJoin.IColumn = columns[0]!;
  const published: ISolidBlendChainOfPublished | null = solidBlendChainStrip(
    name,
    columns,
    r0.outward,
  );
  if (published === null) return null;
  const { chain, length: L } = published;

  // A part's rail that does not wind round its phase encloses a region of
  // its chart; the part keeps the side its rail stands toward from the
  // curve (`partAcross`): inside when a step that way from the rail enters
  // the region (an island, as a nose along the face), else outside (a
  // hole). Taken as a hole always, a part whose kept skin lay inside was
  // drawn turned inside out, a pit where it should stand out.
  const partChart: [number, number][] = columns.map(
    (c: IAutoMovieSolidJoin.IColumn): [number, number] => [
      c.rail.s,
      c.rail.phi,
    ],
  );
  /** Whether a step along `partAcross` from the rail enters its region. */
  function island(): boolean {
    const a: [number, number] = r0.rail.partAcross;
    const l: number = Math.hypot(a[0], a[1]);
    if (l <= 0) return false;
    const span: number = Math.max(
      ...partChart.map((p: [number, number]): number =>
        Math.hypot(p[0] - r0.rail.s, p[1] - r0.rail.phi),
      ),
    );
    const step: number = (1e-3 * span) / l;
    return !solidCycleRead(
      { kind: "hole", chart: partChart },
      r0.rail.s + step * a[0],
      r0.rail.phi + step * a[1],
      2 * Math.PI,
    );
  }
  return {
    chain,
    length: L,
    seed,
    host: {
      kind:
        join.curve.winding === 0
          ? "hole"
          : r0.rail.across[0] > 0
            ? "start"
            : "end",
      chart: columns.map(
        (c: IAutoMovieSolidJoin.IColumn): [number, number] => [
          c.rail.host[0],
          c.rail.host[1],
        ],
      ),
      faces: columns.map(
        (c: IAutoMovieSolidJoin.IColumn): number => c.rail.hostFace,
      ),
    },
    across: columns.map(
      (c: IAutoMovieSolidJoin.IColumn): [number, number] => [
        c.rail.across[0],
        c.rail.across[1],
      ],
    ),
    partAcross: columns.map(
      (c: IAutoMovieSolidJoin.IColumn): [number, number] => [
        c.rail.partAcross[0],
        c.rail.partAcross[1],
      ],
    ),
    curve: columns.map(
      (c: IAutoMovieSolidJoin.IColumn): [number, number, number] => [
        c.rail.curve.point[0],
        c.rail.curve.point[1],
        c.rail.curve.point[2],
      ],
    ),
    widths: {
      host: columns.map(
        (_: IAutoMovieSolidJoin.IColumn, k: number): number =>
          join.widths(seed + (2 * Math.PI * k) / count).host,
      ),
      part: columns.map(
        (_: IAutoMovieSolidJoin.IColumn, k: number): number | null =>
          join.widths(seed + (2 * Math.PI * k) / count).part,
      ),
    },
    parameter: join.curve.parameter.kind,
    sigma: r0.rail.sigma > 0 ? 1 : -1,
    part: {
      kind:
        join.curve.partWinding === 0
          ? island()
            ? "island"
            : "hole"
          : r0.rail.sigma > 0
            ? "start"
            : "end",
      chart: partChart,
    },
  };
}
