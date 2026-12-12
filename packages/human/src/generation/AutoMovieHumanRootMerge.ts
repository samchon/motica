import { humanCalibratedSection } from "../internal/result/humanCalibratedSection";
import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineViewChain,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionJoin,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionWidth,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanConicSection,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewAxis,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { AutoMovieHumanConicLoft } from "./AutoMovieHumanConicLoft";
import { AutoMovieHumanConicSection } from "./AutoMovieHumanConicSection";
import { AutoMovieHumanSegmentFrame } from "./AutoMovieHumanSegmentFrame";

/**
 * A part that leaves another part's end: both lofts run past each other and the
 * engine merges them along the curve where they cross, under a G2 blend.
 *
 * The parent's own family closes as a dome past the last place its skin shows
 * (`IFamily.tips`): a palm between the fingers, a forefoot between the toes. Each child is lofted
 * back along its own bone into the parent and closes there (`extend`). The
 * dome's skin left between two children is the web, and the blend round each
 * child is its knuckle, its side of the web and its flexion crease (`merge`).
 * Nothing else is authored: a web's depth is the dome's height between its two
 * digits, and it moves with either of them.
 *
 * The same three steps build a hand's fingers, a foot's toes and a thumb on its
 * hand. HM08, the base mesh MakeHuman and MPFB2 share, draws the same
 * arrangement as quads: the lines of a digit's back and of its pulp run on into
 * its limb, and the lines of its two sides turn back in the web to its
 * neighbour. Here the first pair crosses the blend and the second lies on the
 * dome.
 */
export namespace AutoMovieHumanRootMerge {
  /** A child's end inside its parent. */
  export interface IRoot {
    /**
     * The station the child's own sections are carried back to, mm: before its
     * first knot, beside its joint with the parent.
     */
    station: number;

    /**
     * The reaches of the section there as shares of the child's first section's:
     * toward `+u`, `+v`, `-u` and `-v`. Under 1 the side dives under the
     * parent's skin.
     */
    reach: [number, number, number, number];

    /** How far behind that station the buried end closes, mm. */
    bury: number;
  }

  /**
   * Where a side of one of a child's sections stands against its parent's skin:
   * a child that lies along its parent crosses it almost tangentially, and a
   * section stored as its own size stands proud of one person's parent and
   * under another's.
   */
  export interface IPlace {
    /** The section, by its knot of the extended child (`extend`). */
    knot: number;

    /** The side: 0 to 3 toward `+u`, `+v`, `-u` and `-v`. */
    side: 0 | 1 | 2 | 3;

    /** How far that side's extreme stands outside the parent's skin, mm. */
    proud: number;

    /**
     * Whether the place is the middle of the arc after that side instead of its
     * extreme. The arc's shoulder is then solved, within `ARC_SHOULDER`, on a
     * section whose quarters are single arcs.
     */
    arc?: boolean;
  }

  /**
   * The child with the named extremes moved along their own rays from the
   * child's path, each until it stands its distance outside the parent.
   *
   * The parent is read as its own lofted wall, one ring a millimetre, cast
   * against as triangles. Where a ray meets the parent nowhere, past its end,
   * the section keeps its own size.
   */
  export function register(
    child: IAutoMovieHumanConicLoft.IFamily,
    parent: IAutoMovieHumanConicLoft.IFamily,
    places: readonly IPlace[],
  ): IAutoMovieHumanConicLoft.IFamily {
    if (places.length === 0) return child;
    const axis: IAutoMovieViewAxis.IAxis = AutoMovieHumanConicLoft.axis(child);
    const cast: Cast = caster(
      parent,
      places.map(
        ({ knot }: IPlace): readonly number[] => axis.at(child.knots[knot]!).origin,
      ),
    );
    const at: number[] = AutoMovieHumanConicSection.offsets(child.layout).at;
    const extremes: number[] = child.layout.anchors.flatMap(
      (anchor: IAutoMovieHumanConicSection.IAnchor, k: number): number[] =>
        anchor.kind === "u" || anchor.kind === "v" ? [k] : [],
    );
    const values: number[][] = child.values.map((row: number[]): number[] => [
      ...row,
    ]);
    for (const { knot, side, proud, arc } of places) {
      if (arc === true) {
        shoulder(
          child,
          values,
          knot,
          side,
          proud,
          axis.at(child.knots[knot]!),
          cast,
        );
        continue;
      }
      const f: number = at[extremes[side]!]!;
      const u: number = values[f]![knot]!;
      const v: number = values[f + 1]![knot]!;
      const size: number = Math.hypot(u, v);
      const frame: IAutoMovieLoftSectionFrame = axis.at(child.knots[knot]!);
      const skin: number | null = cast(frame.origin, [
        (u * frame.u[0] + v * frame.v[0]) / size,
        (u * frame.u[1] + v * frame.v[1]) / size,
        (u * frame.u[2] + v * frame.v[2]) / size,
      ]);
      if (skin === null) continue;
      values[f]![knot] = (u * (skin + proud)) / size;
      values[f + 1]![knot] = (v * (skin + proud)) / size;
    }
    return { ...child, values };
  }

  /**
   * The child carried back along its own path into the parent and closed
   * there.
   */
  export function extend(
    family: IAutoMovieHumanConicLoft.IFamily,
    root: IRoot,
  ): IAutoMovieHumanConicLoft.IFamily {
    const at: number[] = AutoMovieHumanConicSection.offsets(family.layout).at;
    const share: Map<number, number> = new Map();
    let quarter: number = 0;
    family.layout.anchors.forEach(
      (anchor: IAutoMovieHumanConicSection.IAnchor, k: number): void => {
        if (anchor.kind !== "u" && anchor.kind !== "v") return;
        share.set(
          anchor.kind === "u" ? at[k]! : at[k]! + 1,
          root.reach[quarter]!,
        );
        ++quarter;
      },
    );
    return {
      ...family,
      knots: [root.station, ...family.knots],
      values: family.values.map((row: number[], k: number): number[] => [
        row[0]! * (share.get(k) ?? 1),
        ...row,
      ]),
      tips: [
        {
          from: root.station,
          tip: root.station - root.bury,
          covered: true,
          rings: RINGS,
        },
        family.tips?.[1] ?? null,
      ],
    };
  }

  /** What one merge joins. */
  export interface IMerge {
    /** The merge's name. */
    name: string;

    /** The parent's subtree. */
    host: IAutoMovieConstructionNode;

    /** The parent's face the child leaves. */
    hostFace: string;

    /** The child's leaf. */
    part: IAutoMovieConstructionNode;

    /** The child's face. */
    partFace: string;

    /**
     * The blend's greatest chord on the child, mm, at the child's phases
     * `2 pi k / n`: wide where the child runs on from its parent, as over a
     * knuckle, narrow in a web.
     */
    chords: readonly number[];

    /** Parent chords in the same units and phase convention, defaulting to `chords`. */
    hostChords?: readonly number[];

    /** The child's size against the one the chords are stated for (`size`). */
    scale: number;

    /**
     * The share of the tighter radius every chord keeps to
     * (`IAutoMovieConstructionCurvatureWidth.share`); absent, the chords stand
     * as given. A wall under fine reliefs reads its own ripple as curvature.
     */
    share?: number;

    /** Whether the child lies along its parent and crosses it nearly tangentially. */
    along: boolean;

    /** Whether the child is the reflected one, whose phases run the other way. */
    mirrored: boolean;

    /** Columns round the blend; absent, a digit's 144. A multiple of 4. */
    columns?: number;

    /** Rows of the blend from rail to rail; absent, a digit's 8. */
    rows?: number;
  }

  /** One child merged onto its parent. */
  export function merge(props: IMerge): IAutoMovieConstructionJoin {
    function widthOf(values: readonly number[]): IAutoMovieConstructionWidth {
      const n: number = values.length;
      const chords: number[] = values.map(
        (_: number, k: number): number =>
          (props.scale * values[props.mirrored ? (n - k) % n : k]!) / 1000,
      );
      return props.share === undefined
        ? { type: "chords", values: chords, clock: "phase" }
        : {
            type: "curvature",
            share: props.share,
            cap: Math.max(...chords),
            caps: chords,
            clock: "phase",
            end: null,
          };
    }
    const width = widthOf(props.chords);
    return {
      type: "join",
      kind: "merge",
      name: props.name,
      host: props.host,
      part: props.part,
      seed: {
        type: "search",
        partFace: props.partFace,
        hostFace: props.hostFace,
        phase: 0,
        phases: SEARCH_PHASES,
        from: 0,
        to: SEARCH_TO,
      },
      // A child that lies along its parent crosses it in a curve that turns back in the child's phase, where no phase has one crossing: it
      // is marched by its own arclength, as a CAD kernel's walking intersection is (OpenCascade, `IntWalk_PWalking`).
      parameter: props.along
        ? { type: "arc", rail: "station" }
        : { type: "phase" },
      partWidth: width,
      hostWidth:
        props.hostChords === undefined ? width : widthOf(props.hostChords),
      continuity: "G2",
      count: props.columns ?? COLUMNS,
      rows: props.rows ?? ROWS,
      tolerance: TOLERANCE_M,
      grazing: GRAZING_RAD,
      clamp: true,
    };
  }

  /**
   * A child's size where it leaves its parent: the mean reach of its first
   * section's four extremes, mm.
   */
  export function size(family: IAutoMovieHumanConicLoft.IFamily): number {
    const at: number[] = AutoMovieHumanConicSection.offsets(family.layout).at;
    const reaches: number[] = family.layout.anchors.flatMap(
      (anchor: IAutoMovieHumanConicSection.IAnchor, k: number): number[] =>
        anchor.kind === "u"
          ? [Math.abs(family.values[at[k]!]![1]!)]
          : anchor.kind === "v"
            ? [Math.abs(family.values[at[k]! + 1]![1]!)]
            : [],
    );
    return (
      reaches.reduce((sum: number, r: number): number => sum + r, 0) /
      reaches.length
    );
  }

  /** Rings a buried end is meshed in. */
  const RINGS: number = 40;

  /** Columns and rows of a blend. */
  const COLUMNS: number = 144;
  const ROWS: number = 8;

  /** Station lines the seed's search walks, and the share of the child it ends at. */
  const SEARCH_PHASES: number = 16;
  const SEARCH_TO: number = 0.7;

  /** Largest gap accepted between the two surfaces at a traced point, metres. */
  const TOLERANCE_M: number = 1e-6;

  /** Least angle between the two surfaces along the crossing, radians. */
  const GRAZING_RAD: number = 0.02;

  /** The shoulder of one arc of one section, solved for where its middle stands. */
  function shoulder(
    child: IAutoMovieHumanConicLoft.IFamily,
    values: number[][],
    knot: number,
    side: number,
    proud: number,
    frame: IAutoMovieLoftSectionFrame,
    cast: Cast,
  ): void {
    const { at, shoulders }: IAutoMovieHumanConicSection.IOffsetsResult =
      AutoMovieHumanConicSection.offsets(child.layout);
    if (child.layout.anchors.length !== 4)
      throw new Error(
        "root merge: " + child.name + " has no single arc in a quarter",
      );
    const row: number = shoulders + side;
    const next: number = (side + 1) % 4;
    function angle(k: number): number {
      return Math.atan2(values[at[k]! + 1]![knot]!, values[at[k]!]![knot]!);
    }
    const from: number = angle(side);
    const span: number =
      (((angle(next) - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const phase: number = from + span / 2;
    const [x, y]: number[] = [Math.cos(phase), Math.sin(phase)];
    const skin: number | null = cast(frame.origin, [
      x! * frame.u[0] + y! * frame.v[0],
      x! * frame.u[1] + y! * frame.v[1],
      x! * frame.u[2] + y! * frame.v[2],
    ]);
    if (skin === null) return;
    function reach(rho: number): number {
      const fields: number[] = values.map((r: number[]): number => r[knot]!);
      fields[row] = rho;
      return AutoMovieEngineViewChain.radius(
        AutoMovieHumanConicSection.chain(fields, child.layout),
        phase,
      );
    }
    let [low, high]: [number, number] = ARC_SHOULDER;
    for (let k: number = 0; k < 40; ++k) {
      const middle: number = (low + high) / 2;
      if (reach(middle) < skin + proud) low = middle;
      else high = middle;
    }
    values[row]![knot] = (low + high) / 2;
  }

  /** The shoulders an arc may be solved to. */
  const ARC_SHOULDER: [number, number] = [0.3, 0.62];

  /** A ray's distance to a wall, mm, or null where it meets none. */
  type Cast = (
    origin: AutoMovieVector3Tuple,
    direction: AutoMovieVector3Tuple,
  ) => number | null;

  /** The parent's wall about some points, cast against as triangles. */
  function caster(
    parent: IAutoMovieHumanConicLoft.IFamily,
    centres: readonly (readonly number[])[],
  ): Cast {
    const tip: IAutoMovieHumanConicLoft.ITip | null = parent.tips?.[1] ?? null;
    const to: number = tip === null ? parent.knots.at(-1)! : tip.from;
    const from: number = Math.max(parent.knots[0]!, to - REGISTER_SPAN_MM);
    const count: number = Math.ceil(to - from);
    const stations: number[] = Array.from(
      { length: count + 1 },
      (_: unknown, k: number): number =>
        k === count ? to : from + ((to - from) * k) / count,
    );
    const loft: IAutoMovieViewLoft.IResult = AutoMovieHumanConicLoft.create(
      parent,
      stations,
    );
    if (loft.chain === null)
      throw new Error("root merge: " + parent.name + " does not loft");
    const chain: IAutoMovieLoftChain = loft.chain;
    const dome: number[] =
      tip === null
        ? []
        : Array.from(
            { length: REGISTER_RINGS },
            (_: unknown, k: number): number =>
              tip.from + ((tip.tip - tip.from) * (k + 1)) / (REGISTER_RINGS + 1),
          );
    const rings: AutoMovieVector3Tuple[][] = [...stations, ...dome].map(
      (s: number): AutoMovieVector3Tuple[] => {
        const point: (t: number) => AutoMovieVector3Tuple =
          humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(chain, s));
        return Array.from(
          { length: REGISTER_PHASES },
          (_: unknown, k: number): AutoMovieVector3Tuple =>
            point((2 * Math.PI * k) / REGISTER_PHASES),
        );
      },
    );
    const triangles: AutoMovieVector3Tuple[][] = [];
    for (let i: number = 0; i + 1 < rings.length; ++i)
      for (let k: number = 0; k < REGISTER_PHASES; ++k) {
        const j: number = (k + 1) % REGISTER_PHASES;
        const a: AutoMovieVector3Tuple = rings[i]![k]!;
        const far: boolean = centres.every(
          (o: readonly number[]): boolean =>
            Math.hypot(a[0] - o[0]!, a[1] - o[1]!, a[2] - o[2]!) >
            REGISTER_SPAN_MM,
        );
        if (far) continue;
        const c: AutoMovieVector3Tuple = AutoMovieHumanSegmentFrame.sub(
          rings[i + 1]![j]!,
          a,
        );
        triangles.push([
          a,
          AutoMovieHumanSegmentFrame.sub(rings[i + 1]![k]!, a),
          c,
        ]);
        triangles.push([
          a,
          c,
          AutoMovieHumanSegmentFrame.sub(rings[i]![j]!, a),
        ]);
      }
    return (
      origin: AutoMovieVector3Tuple,
      direction: AutoMovieVector3Tuple,
    ): number | null => {
      let best: number | null = null;
      for (const [a, e, f] of triangles) {
        const q: AutoMovieVector3Tuple = AutoMovieHumanSegmentFrame.cross(
          direction,
          f!,
        );
        const det: number = AutoMovieHumanSegmentFrame.dot(e!, q);
        if (det === 0) continue;
        const w: AutoMovieVector3Tuple = AutoMovieHumanSegmentFrame.sub(
          origin,
          a!,
        );
        const x: number = AutoMovieHumanSegmentFrame.dot(w, q) / det;
        if (x < 0 || x > 1) continue;
        const r: AutoMovieVector3Tuple = AutoMovieHumanSegmentFrame.cross(
          w,
          e!,
        );
        const y: number = AutoMovieHumanSegmentFrame.dot(direction, r) / det;
        if (y < 0 || x + y > 1) continue;
        const h: number = AutoMovieHumanSegmentFrame.dot(f!, r) / det;
        if (h > 0 && (best === null || h < best)) best = h;
      }
      return best;
    };
  }

  /** How far from a place, and along the parent from its end, its wall is read, mm. */
  const REGISTER_SPAN_MM: number = 130;

  /** Phases of each ring the parent is cast against as, and rings of its closed end. */
  const REGISTER_PHASES: number = 240;
  const REGISTER_RINGS: number = 24;
}
