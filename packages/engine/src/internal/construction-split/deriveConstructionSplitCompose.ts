import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionComposedEnd,
  IAutoMovieConstructionSkinCut,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineConstructionSkinCut } from "../../geometry/AutoMovieEngineConstructionSkinCut";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { createConstructionSkinCut } from "../construction-skin/createConstructionSkinCut";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import { createConstructionComposedEnd } from "./createConstructionComposedEnd";
import { planeConstructionSplitCompose } from "./planeConstructionSplitCompose";
import { sectionConstructionComposedEnd } from "./sectionConstructionComposedEnd";

export function deriveConstructionSplitCompose(
  input: IAutoMovieConstructionSplitCompose.IDeriveInput,
): IAutoMovieResult<IAutoMovieConstructionSplitCompose.IDerived, IAutoMovieGeometryError, null> {
  const { compose, host, children, count }: typeof input = input;
  const turn: number = 2 * Math.PI;
  const declared: IAutoMovieConstructionSkinCut.IPlane | null = planeConstructionSplitCompose(
    compose.plane,
    compose.frame === "tree" ? null : host.basis,
  );
  if (declared === null)
    return refuseGeometry("construction", "the composed end's plane has no normal");
  // Bound after the refusal, so the hoisted readers below see a present
  // plane.
  const end: IAutoMovieConstructionSkinCut.IPlane = declared;

  // Each child's section in the end plane.
  const sections: IAutoMovieConstructionComposedEnd.ISection[] = [];
  for (const child of children) {
    const across: ReturnType<typeof AutoMovieEngineConstructionSkinCut.create> = createConstructionSkinCut(
      {
        surface: child.surface,
        planes: [end],
        into: child.into,
        stations: child.stations,
        samples: count,
      },
    );
    if (!across.success)
      return mapGeometryFailureReason(across, (reason) => `the child face ${child.name}'s section is not admitted in the end plane: ${reason}`);
    const section = sectionConstructionComposedEnd(
      child.name,
      child.surface,
      across.value,
      child.into,
      count,
    );
    if (!section.success) return section;
    sections.push(section.value);
  }
  const result = createConstructionComposedEnd({
    point: end.point,
    normal: end.normal,
    sections,
    samples: count,
  });
  if (!result.success) return result;
  const composition: IAutoMovieConstructionComposedEnd.IComposition =
    result.value;

  // Each seam's forks on the host's ring: where its plane crosses the ring.
  function ring(phi: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    const sampled = host.surface.jet(host.station, phi);
    return sampled.success ? { ...sampled, value: sampled.value.p } : sampled;
  }
  const m: number = 8 * count;
  const sampledRing: AutoMovieVector3Tuple[] = [];
  for (let k = 0; k < m; k++) {
    const point = ring((turn * k) / m);
    if (!point.success) return point;
    sampledRing.push(point.value);
  }
  const seams: [number, number][] = [];
  for (const [j, seam] of composition.seams.entries()) {
    function side(point: AutoMovieVector3Tuple): number {
      return AutoMovieEngineSolidVector.dot(
        seam.normal,
        AutoMovieEngineSolidVector.sub(point, seam.forks[0].point),
      );
    }
    const values = sampledRing.map(side);
    const falls: number[] = [];
    const rises: number[] = [];
    for (let k: number = 0; k < m; ++k) {
      const [here, next]: [number, number] = [values[k]!, values[(k + 1) % m]!];
      if (here > 0 === next > 0) continue;
      let [lo, hi]: [number, number] = [(turn * k) / m, (turn * (k + 1)) / m];
      for (let step: number = 0; step < 200; ++step) {
        const mid: number = (lo + hi) / 2;
        if (mid === lo || mid === hi) break;
        const point = ring(mid);
        if (!point.success) return point;
        if (side(point.value) > 0 === here > 0) lo = mid;
        else hi = mid;
      }
      (here > 0 ? falls : rises).push(hi);
    }
    if (falls.length !== 1 || rises.length !== 1)
      return refuseGeometry("construction", `seam ${j}'s plane crosses the host's end ring ${falls.length + rises.length} times, not twice`);
    let a: number = falls[0]!;
    if (j > 0) {
      const before: [number, number] = seams[j - 1]!;
      a -= turn * Math.ceil((a - before[0]) / turn);
      if (a === before[0]) a -= turn;
    } else if (a > Math.PI) a -= turn;
    let b: number = rises[0]!;
    b += turn * Math.ceil((a - b) / turn);
    if (b === a) b += turn;
    if (
      j > 0 &&
      (b <= seams[j - 1]![1] || seams[j - 1]![0] - a >= turn || b >= a + turn)
    )
      return refuseGeometry("construction", `seam ${j}'s forks on the host's end ring, phases [${a}, ${b}], do not enclose seam ${j - 1}'s [${seams[j - 1]![0]}, ${seams[j - 1]![1]}]`);
    seams.push([a, b]);
  }

  // The host's end ring against the composed outline, in the end plane: a band spans what stands between them, so a ring farther
  // from the outline than the shortest band is long is refused; beyond that the band's columns would run more across the children
  // than along them.
  let most: number = 0;
  let sum: number = 0;
  for (const point of sampledRing) {
    const distance = composition.outline.distance(point);
    if (!distance.success) return distance;
    most = Math.max(most, distance.value);
    sum += distance.value;
  }
  const least: number = Math.min(
    ...children.map(
      (child: IAutoMovieConstructionSplitCompose.IChild): number =>
        child.rail,
    ),
  );
  if (most > least)
    return refuseGeometry("construction", `the host's end ring stands up to ${most} mm (mean ${sum / m} mm) from the composed outline in the end plane, more than the band's length ${least} mm`);

  // Each child's boundary in the composition: its skin cut by the end plane and its seam planes where they stand.
  function wedge(
    i: number,
    shift: AutoMovieVector3Tuple,
  ): IAutoMovieConstructionSkinCut.IPlane[] {
    const planes: IAutoMovieConstructionSkinCut.IPlane[] = [
      {
        point: AutoMovieEngineSolidVector.add(end.point, shift),
        normal: end.normal,
      },
    ];
    if (i > 0)
      planes.push({
        point: AutoMovieEngineSolidVector.add(composition.seams[i - 1]!.forks[0].point, shift),
        normal: composition.seams[i - 1]!.normal,
      });
    if (i < composition.seams.length)
      planes.push({
        point: AutoMovieEngineSolidVector.add(composition.seams[i]!.forks[0].point, shift),
        normal: AutoMovieEngineSolidVector.scale(composition.seams[i]!.normal, -1),
      });
    return planes;
  }
  const bounds: IAutoMovieConstructionSkinCut.ICut[] = [];
  for (const [i, child] of children.entries()) {
    const made: ReturnType<typeof AutoMovieEngineConstructionSkinCut.create> = createConstructionSkinCut(
      {
        surface: child.surface,
        planes: wedge(i, [0, 0, 0]),
        into: child.into,
        stations: child.stations,
        samples: count,
      },
    );
    if (!made.success)
      return mapGeometryFailureReason(made, (reason) => `the child face ${child.name}'s boundary in the composition: ${reason}`);
    bounds.push(made.value);
  }

  // Each seam's valley: where the union of the two children crosses the seam plane, the deeper of the two children's own cuts by
  // that plane at each place along the chord between the forks, read at the seam's inner columns' shares of that chord.
  const q: number = count / 4;
  const valleys: [number, number][][] = [];
  for (const [j, seam] of composition.seams.entries()) {
    const first = ring(seams[j]![0]);
    if (!first.success) return first;
    const last = ring(seams[j]![1]);
    if (!last.success) return last;
    const A: AutoMovieVector3Tuple = first.value;
    const B: AutoMovieVector3Tuple = last.value;
    const span: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(B, A),
    );
    if (span === null)
      return refuseGeometry("construction", `seam ${j}'s forks on the host's end ring coincide`);
    // Bound after the refusal, so the hoisted readers below see a present
    // axis.
    const e1: AutoMovieVector3Tuple = span;
    const across: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(
        seam.heading,
        AutoMovieEngineSolidVector.scale(
          e1,
          AutoMovieEngineSolidVector.dot(seam.heading, e1),
        ),
      ),
    );
    if (across === null)
      return refuseGeometry("construction", `seam ${j}'s bisector runs along its chord on the host's end ring`);
    const e2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.dot(across, end.normal) < 0
      ? AutoMovieEngineSolidVector.scale(across, -1)
      : across;
    function place(p: readonly number[]): [number, number] {
      const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        [p[0]!, p[1]!, p[2]!],
        A,
      );
      return [
        AutoMovieEngineSolidVector.dot(d, e1),
        AutoMovieEngineSolidVector.dot(d, e2),
      ];
    }
    const ends: [number, number] = [
      place(seam.forks[0].point)[0],
      place(seam.forks[1].point)[0],
    ];
    /**
     * Read one child's seam-plane cut as a depth at a place along the chord.
     *
     * Bisects on its phase over its covered arc.
     */
    function depth(
      i: number,
      which: 0 | 1,
    ): IAutoMovieResult<(along: number) => IAutoMovieResult<number, IAutoMovieGeometryError, null>, IAutoMovieGeometryError, null> {
      const child: IAutoMovieConstructionSplitCompose.IChild = children[i]!;
      const [pa, pb]: [number, number] = [
        seam.forks[0].phases[which],
        seam.forks[1].phases[which],
      ];
      function free(psi: number): boolean {
        return composition.lobes[i]!.some(
          ([from, to]: [number, number]): boolean => {
            const x: number = (((psi - from) % turn) + turn) % turn;
            return x > 0 && x < to - from;
          },
        );
      }
      // The arc from fork 0 to fork 1 that no lobe holds, by increasing or by decreasing phase.
      const up: number = pa + ((((pb - pa) % turn) + turn) % turn);
      const to: number = free((pa + up) / 2) ? up - turn : up;
      function at(psi: number): IAutoMovieResult<ReturnType<typeof place>, IAutoMovieGeometryError, null> {
        const root = bounds[i]!.at(psi);
        if (!root.success) return root;
        const sampled = child.surface.jet(root.value.station, psi);
        return sampled.success ? { ...sampled, value: place(sampled.value.p) } : sampled;
      }
      const start = at(pa);
      if (!start.success) return start;
      const end = at(to);
      if (!end.success) return end;
      const forward = ends[0] < ends[1];
      if (Math.sign(end.value[0] - start.value[0]) !== Math.sign(ends[1] - ends[0]))
        return refuseGeometry("construction", `the child face ${child.name}'s cut by seam ${j}'s plane does not run from fork to fork`);
      function read(along: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
        let lo: number = pa;
        let hi: number = to;
        for (let step: number = 0; step < 200; ++step) {
          const mid: number = (lo + hi) / 2;
          if (mid === lo || mid === hi) break;
          const point = at(mid);
          if (!point.success) return point;
          if (point.value[0] < along === forward) lo = mid;
          else hi = mid;
        }
        const point = at((lo + hi) / 2);
        return point.success ? { ...point, value: point.value[1] } : point;
      }
      return { success: true, value: read };
    }
    const lower = depth(j, 0);
    const upper = depth(j + 1, 1);
    if (!lower.success) return lower;
    if (!upper.success) return upper;
    const knots: [number, number][] = [];
    for (let i: number = 1; i < q; ++i) {
      const along: number = ends[0] + ((ends[1] - ends[0]) * i) / q;
      const low = lower.value(along);
      if (!low.success) return low;
      const high = upper.value(along);
      if (!high.success) return high;
      knots.push([along, Math.max(low.value, high.value)]);
    }
    // Where the host's ring is not the outline its forks stand outside the composition's on the same line, and the seam runs
    // through the composition's forks too; a fork within 1e-9 mm of the ring's, rounding of the two solves, is the ring's own.
    const chord: number = place(B)[0];
    const forks: [number, number][] = seam.forks.map(
      (f: IAutoMovieConstructionComposedEnd.IFork): [number, number] =>
        place(f.point),
    );
    const ordered: [number, number][] = [forks[0]!, ...knots, forks[1]!];
    if (ends[0] >= ends[1]) ordered.reverse();
    valleys.push(
      ordered.filter(
        ([along]: [number, number], k: number): boolean =>
          (k !== 0 && k !== ordered.length - 1) ||
          (along > 1e-9 && along < chord - 1e-9),
      ),
    );
  }

  // Each child's rail: the end plane and its seam planes, each moved along the child's axis by its rail distance, so the rail is the
  // child's boundary in the composition moved along its stations.
  const cuts: IAutoMovieConstructionSkinCut.ICut[] = [];
  for (const [i, child] of children.entries()) {
    const shift: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
      sections[i]!.axis,
      child.rail,
    );
    const planes: IAutoMovieConstructionSkinCut.IPlane[] = wedge(i, shift);
    const made: ReturnType<typeof AutoMovieEngineConstructionSkinCut.create> = createConstructionSkinCut(
      {
        surface: child.surface,
        planes,
        ...(compose.round === undefined ? {} : { round: compose.round * CONSTRUCTION_VIEWS_SCALE }),
        into: child.into,
        stations: child.stations,
        samples: count,
      },
    );
    if (!made.success)
      return mapGeometryFailureReason(made, (reason) => `the child face ${child.name}'s rail: ${reason}`);
    cuts.push(made.value);
  }
  const derived: IAutoMovieConstructionSplitCompose.IDerived = {
    seams,
    headings: composition.seams.map(
      (seam: IAutoMovieConstructionComposedEnd.ISeam): AutoMovieVector3Tuple => seam.heading,
    ),
    valleys,
    host: { max: most, mean: sum / m },
    cuts,
    composition,
  };
  return { success: true, value: derived };
}
