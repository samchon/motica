import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieLoftChain,
  IAutoMovieLoftContract,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMoviePolarSector,
  IAutoMovieSolidSurface,
  IAutoMovieViewChain,
  IAutoMovieViewLoft,
  IAutoMovieViewLoftInputsInputs,
  IAutoMovieViewPart,
  IAutoMovieViewSection,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { viewLoftInputs } from "../../view-loft-inputs/viewLoftInputs";
import { AutoMovieEngineLoftCapSource } from "../../../geometry/AutoMovieEngineLoftCapSource";
import { AutoMovieEngineLoftCoefficientSource } from "../../../geometry/AutoMovieEngineLoftCoefficientSource";
import { AutoMovieEngineLoftContract } from "../../../geometry/AutoMovieEngineLoftContract";
import { retain } from "../../surface-frame/engineLoftFrameSource/retain";
import { AutoMovieEngineLoftSectionNative } from "../../../geometry/AutoMovieEngineLoftSectionNative";
import { AutoMovieEngineLoftSectionSource } from "../../../geometry/AutoMovieEngineLoftSectionSource";
import { AutoMovieEngineLoftViewRead } from "../../../geometry/AutoMovieEngineLoftViewRead";
import { AutoMovieEngineLoftViewSource } from "../../../geometry/AutoMovieEngineLoftViewSource";
import { continueSeamStations } from "../../seam-station/continueSeamStations";
import { solidChainSurface } from "../../solid-join/solidChainSurface";
import { AutoMovieEngineSplineCurve } from "../../../geometry/AutoMovieEngineSplineCurve";
import { AutoMovieEngineViewChain } from "../../../geometry/AutoMovieEngineViewChain";
import { AutoMovieEngineViewSection } from "../../../geometry/AutoMovieEngineViewSection";
import { AutoMovieEngineViewSectionConic } from "../../../geometry/AutoMovieEngineViewSectionConic";
import { CONTINUITY } from "./CONTINUITY";
import type { ICreatePole } from "./ICreatePole";
import type { Row } from "./Row";

/**
 * Build a view part's loft, collecting diagnostics instead of partial geometry.
 */
export function create(part: IAutoMovieViewPart): IAutoMovieViewLoft.IResult {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const producer: string = `view.${part.name}`;
  /** Record a failed input premise under the view producer that met it. */
  function report(
    contract: string,
    detail: string,
    findings?: readonly IAutoMovieGeometryError[],
  ): void {
    diagnostics.push({
      producer, level: 2, contract, detail,
      ...(findings === undefined ? {} : { findings }),
    });
  }
  /** Return a failed admission: diagnostics without partial geometry. */
  function empty(): IAutoMovieViewLoft.IResult {
    return {
      chain: null,
      surface: null,
      sections: [],
      chains: [],
      diagnostics,
      continuity: CONTINUITY,
    };
  }

  // Inputs: stations, the order and every curve's knots.
  if (part.order < 8 || part.order % 4 !== 0) {
    report(
      "order",
      `order ${part.order} is not a positive multiple of 4 of at least 8`,
    );
    return empty();
  }
  /** Whether stations rise by at least the spline-gap premise. */
  function rising(values: readonly number[]): boolean {
    return (
      values.length >= 2 &&
      values.every(
        (v: number, i: number): boolean =>
          i === 0 ||
          (v > values[i - 1]! &&
            v - values[i - 1]! >=
              AutoMovieEngineLoftContract.splineGap(values)),
      )
    );
  }
  if (!rising(part.stations)) {
    report(
      "stations",
      `stations [${part.stations.join(", ")}] are not at least two strictly increasing values`,
    );
    return empty();
  }
  // The poles' end stations close in points and carry no section.
  const first: number = part.stations[0]!;
  const last: number = part.stations[part.stations.length - 1]!;
  const closes: ("bottom" | "top")[] =
    part.pole === "both"
      ? ["bottom", "top"]
      : part.pole === undefined
        ? []
        : [part.pole];
  const tips: number[] = closes.map((end: "bottom" | "top"): number =>
    end === "bottom" ? first : last,
  );

  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (admitted !== null && !admitted.success) {
    for (const fault of admitted.errors)
      report(fault.contract, fault.reason, [fault]);
    return empty();
  }
  const direct: IAutoMovieLoftViewSource.ISource | null =
    admitted?.value ?? null;
  const inputs: IAutoMovieViewLoftInputsInputs | null = viewLoftInputs(
    part,
    direct,
    report,
  );
  if (inputs === null) return empty();
  const { lateral, medial, ahead, behind, owner, shoulders } = inputs;
  const fullness: IAutoMovieViewPart.IFullness = part.fullness;

  // Generic girth coefficients interpolate emitted rows; direct fields keep their original continuous source.
  const required: [string, IAutoMovieViewPart.IOutline][] = [
    ["front positive", part.front.positive],
    ["front negative", part.front.negative],
    ["side positive", part.side.positive],
    ["side negative", part.side.negative],
  ];
  if (fullness.kind === "top") {
    required.push(
      ...fullness.shoulders.map(
        (
          outline: IAutoMovieViewPart.IOutline,
          q: number,
        ): [string, IAutoMovieViewPart.IOutline] => [
          `top shoulder ${q}`,
          outline,
        ],
      ),
    );
    if (fullness.touch !== undefined)
      required.push(
        ...fullness.touch.map(
          (
            outline: IAutoMovieViewPart.IOutline,
            q: number,
          ): [string, IAutoMovieViewPart.IOutline] => [`touch ${q}`, outline],
        ),
      );
    if (fullness.splits !== undefined)
      required.push(
        ...fullness.splits.flatMap(
          (
            split: IAutoMovieViewPart.ISplit,
            q: number,
          ): [string, IAutoMovieViewPart.IOutline][] => [
            [`split ${q} u`, split.u],
            [`split ${q} v`, split.v],
            [`split ${q} angle`, split.angle],
            [`split ${q} shoulder`, split.shoulder],
          ],
        ),
      );
  } else {
    required.push(
      fullness.kind === "girth"
        ? ["girth", fullness.girth]
        : ["shoulder", fullness.shoulder],
    );
    if (fullness.departures !== undefined)
      required.push(
        ...fullness.departures.map(
          (
            outline: IAutoMovieViewPart.IOutline,
            q: number,
          ): [string, IAutoMovieViewPart.IOutline] => [
            `departure ${q}`,
            outline,
          ],
        ),
      );
  }
  const declared: Set<number> = new Set(part.stations);
  let missing: boolean = false;
  for (const [name, outline] of direct === null ? required : [])
    for (const knot of outline.knots)
      if (
        knot.station >= first &&
        knot.station <= last &&
        !declared.has(knot.station)
      ) {
        report(
          "stations",
          `${name} knot ${knot.site}@${knot.station} mm lies inside the retained interval but is absent from declared stations`,
        );
        missing = true;
      }
  if (missing) return empty();

  // Each cap: between its pole and the given station nearest it, rings at
  // equal root-distance steps. Existing density uses the mean half extent
  // over the authored station gap, not a certified physical arc spacing.
  // Within the cap span to the nearest other outline knot, shoulders reach
  // the ellipse by quintic smoothstep: the osculating section of a
  // nondegenerate quadratic cap. This policy alone does not certify apex G2.
  const given: number[] = part.stations.filter(
    (s: number): boolean => !tips.includes(s),
  );
  let stations: number[] = given;
  const caps: ((s: number) => number)[] = [];
  const knots: number[] = [
    part.front.positive,
    part.front.negative,
    part.side.positive,
    part.side.negative,
  ].flatMap((o: IAutoMovieViewPart.IOutline): number[] =>
    o.knots.map((k: IAutoMovieViewPart.IKnot): number => k.station),
  );
  const gap: number = (last - first) / (part.stations.length - 1);
  for (const tip of given.length > 0 ? tips : []) {
    const near: number = tip === first ? given[0]! : given[given.length - 1]!;
    const read: (number | null)[] = [
      lateral(near),
      ahead(near),
      medial(near),
      behind(near),
    ];
    // A rejected read is already reported and adds no cap rings.
    const rings: number = read.some((x: number | null): boolean => x === null)
      ? 0
      : Math.max(
          0,
          Math.ceil((read[0]! + read[1]! + -read[2]! + -read[3]!) / 4 / gap) -
            1,
        );
    const added: number[] = Array.from(
      { length: rings },
      (_: unknown, j: number): number => {
        const share: number = (j + 1) / (rings + 1);
        return tip + (near - tip) * share * share;
      },
    );
    stations = [...stations, ...added];
    const span: number = Math.min(
      ...knots
        .filter((s: number): boolean => !tips.includes(s))
        .map((s: number): number => Math.abs(s - tip)),
    );
    caps.push((s: number): number => {
      const x: number = Math.min(1, Math.abs(s - tip) / span);
      return 1 - x * x * x * (10 - 15 * x + 6 * x * x);
    });
  }
  stations.sort((a: number, b: number): number => a - b);
  /** Read the strongest cap-shoulder weight at station `s`. */
  function cap(s: number): number {
    return Math.max(0, ...caps.map((c: (s: number) => number): number => c(s)));
  }
  /** Blend four quarter values toward the ellipse by the cap weight at `s`. */
  function domed(r: IAutoMovieViewPart.IQuarters<number>, s: number): IAutoMovieViewPart.IQuarters<number> {
    const w: number = cap(s);
    return w === 0
      ? r
      : (r.map(
          (x: number): number =>
            x + w * (AutoMovieEngineViewSection.ELLIPSE - x),
        ) as IAutoMovieViewPart.IQuarters<number>);
  }

  const sections: IAutoMovieViewLoft.IStation[] = [];
  const chains: IAutoMovieViewLoft.IChainStation[] = [];
  for (const s of stations) {
    const at: string = `station ${s} mm`;
    const reading: IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> | null =
      direct === null ? null : AutoMovieEngineLoftViewRead.values(direct, s);
    // Without a direct source there is no reading, and the generic readers
    // below take its place.
    if (reading !== null && !reading.success) {
      report("outline", readGeometryFailureReason(reading), reading.errors);
      continue;
    }
    const actual: IAutoMovieLoftViewRead.IValues | null =
      reading === null ? null : reading.value;

    // The box: each outline on its own side of the axis, and the opposite
    // edges apart.
    const read: (number | null)[] =
      actual === null
        ? [lateral(s), ahead(s), medial(s), behind(s)]
        : [
            actual.extents[0]!,
            actual.extents[1]!,
            -actual.extents[2]!,
            -actual.extents[3]!,
          ];
    // A rejected outline read is already reported; the station is skipped.
    if (read.some((x: number | null): boolean => x === null)) continue;
    const signed: [number, number, number, number] = read as [
      number,
      number,
      number,
      number,
    ];
    if (signed[0] <= signed[2] || signed[1] <= signed[3]) {
      report(
        "outline order",
        `${at}: an outline crosses its opposite (front ${signed[0]} over ${signed[2]} mm, side ${signed[1]} over ${signed[3]} mm)`,
      );
      continue;
    }
    const extents: IAutoMovieViewPart.IQuarters<number> = [
      signed[0],
      signed[1],
      -signed[2],
      -signed[3],
    ];
    if (extents.some((e: number): boolean => e <= 0)) {
      report(
        "half extent",
        `${at}: half extents [${extents.join(", ")}] mm; the axis must lie strictly inside the box`,
      );
      continue;
    }

    // A declared touch/split source: the station's own conic chain.
    if (
      actual !== null &&
      (actual.touch !== undefined ||
        actual.splits !== undefined ||
        actual.pieces !== undefined)
    ) {
      const prepared: IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> =
        AutoMovieEngineLoftSectionNative.chain(actual);
      if (!prepared.success) {
        report("view chain", `${at}: ${readGeometryFailureReason(prepared)}`, prepared.errors);
        continue;
      }
      chains.push({
        station: s,
        frame: part.axis.at(s),
        chain: prepared.value,
      });
      continue;
    }
    const box: IAutoMovieViewSection.IBox = { extents };

    // The quarters' fullness from its owner.
    let section: IAutoMovieViewSection.ISection | null;
    if (fullness.kind === "girth") {
      const girth: number | null = owner(s);
      const departures: IAutoMovieViewPart.IQuarters<number> | null = shoulders(
        s,
      );
      // A rejected outline read is already reported; the station is skipped.
      if (girth === null || departures === null) continue;
      const solved: IAutoMovieViewSection.ISolved =
        AutoMovieEngineViewSection.solve(
          `${producer} ${at}`,
          box,
          girth,
          departures,
        );
      diagnostics.push(...solved.diagnostics);
      section =
        solved.section !== null && cap(s) > 0
          ? AutoMovieEngineViewSection.of(
              box,
              domed(solved.section.shoulders, s),
            )
          : solved.section;
    } else {
      let r: IAutoMovieViewPart.IQuarters<number>;
      if (actual === null) {
        const departures: IAutoMovieViewPart.IQuarters<number> | null = shoulders(
          s,
        );
        const base: number | null = fullness.kind === "top" ? 0 : owner(s);
        // A rejected outline read is already reported; the station is
        // skipped.
        if (departures === null || base === null) continue;
        r = domed(
          departures.map((d: number): number =>
            fullness.kind === "top" ? d : base + d,
          ) as IAutoMovieViewPart.IQuarters<number>,
          s,
        );
      } else r = actual.shoulders as IAutoMovieViewPart.IQuarters<number>;
      if (r.some((x: number): boolean => x <= 0 || x >= 1)) {
        report("shoulder", `${at}: shoulders [${r.join(", ")}] outside (0, 1)`);
        continue;
      }
      section = AutoMovieEngineViewSection.of(box, r);
      const fault: string | null = AutoMovieEngineViewSectionConic.fault(
        section,
      );
      if (fault !== null) {
        report(
          "view section",
          `${at}: shoulders [${r.join(", ")}] on the box [${extents.join(", ")}] mm: ${fault}`,
        );
        section = null;
      }
    }
    if (section === null) continue;
    sections.push({ station: s, frame: part.axis.at(s), section });
  }
  const emitted: number = sections.length + chains.length;
  if (emitted < 2) {
    report(
      "stations",
      `${emitted} of ${part.stations.length} stations carry a section; a chain needs two`,
    );
    return { ...empty(), sections, chains };
  }

  // A skipped compatibility row does not erase the original source there.
  // Keep the diagnosed sections for inspection without publishing that field.
  if (direct !== null && emitted !== stations.length)
    return { ...empty(), sections, chains };

  const N: number = part.order;
  const rows: Row[] = [
    ...sections.map(
      (st: IAutoMovieViewLoft.IStation): Row => ({
        station: st.station,
        frame: st.frame,
        radius: (phi: number): number =>
          AutoMovieEngineViewSection.radius(st.section, phi)[0],
        view: {
          extents: [...st.section.box.extents],
          shoulders: [...st.section.shoulders],
          curvatures: st.section.guides.map(
            (g: IAutoMoviePolarSector.IGuide): number =>
              (g.value - g.curvature) / (g.value * g.value),
          ) as IAutoMovieViewPart.IQuarters<number>,
        },
      }),
    ),
    ...chains.map(
      (st: IAutoMovieViewLoft.IChainStation): Row => ({
        station: st.station,
        frame: st.frame,
        radius: (phi: number): number =>
          AutoMovieEngineViewChain.radius(st.chain, phi),
        view: undefined,
      }),
    ),
  ].sort((a: Row, b: Row): number => a.station - b.station);
  const layers: IAutoMovieLoftChain.ILayer[] = [];
  for (const row of rows) {
    const points: [number, number][] = Array.from(
      { length: N },
      (_: unknown, m: number): [number, number] => {
        const phi: number = (2 * Math.PI * m) / N;
        const r: number = row.radius(phi);
        return [r * Math.cos(phi), r * Math.sin(phi)];
      },
    );
    const coefficients: number[] =
      AutoMovieEngineSplineCurve.interpolate(points);
    layers.push({
      y: row.station,
      frame: row.frame,
      coefficients,
      slopes: new Array<number>(coefficients.length).fill(0),
      ...(row.view === undefined ? {} : { view: row.view }),
    });
  }
  const poles: ICreatePole[] = closes.map(
    (
      end: "bottom" | "top",
      k: number,
    ): { end: "bottom" | "top"; point: [number, number, number] } => ({
      end,
      point: [...part.axis.at(tips[k]!).origin],
    }),
  );
  let chain: IAutoMovieLoftChain = {
    name: part.name,
    basis: "spline",
    order: N,
    rule: "polar",
    samples: part.samples,
    layers,
    ...(poles[0] !== undefined ? { pole: poles[0] } : {}),
    ...(poles[1] !== undefined ? { opposite: poles[1] } : {}),
  };
  if (closes.length !== 0) {
    const parameter: IAutoMovieConstructionOutlineParameter =
      closes.length === 2
        ? { type: "angle", bottom: first, top: last }
        : { type: "root", end: closes[0]!, pole: tips[0]! };
    const coefficients: IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> =
      AutoMovieEngineLoftCoefficientSource.prepare(chain, parameter);
    if (!coefficients.success) {
      report("coefficient parameter", readGeometryFailureReason(coefficients), coefficients.errors);
      return { ...empty(), sections, chains };
    }
    chain = coefficients.value;
  }
  const source: IAutoMovieLoftChain = retain(
    chain,
    part.axis,
  );
  const continued = continueSeamStations(source, []);
  if (!continued.success) {
    report("section continuation", readGeometryFailureReason(continued), continued.errors);
    return { ...empty(), sections, chains };
  }
  chain = continued.value;
  if (direct !== null)
    chain = AutoMovieEngineLoftSectionSource.retain(chain, direct);
  const capped = AutoMovieEngineLoftCapSource.retain(chain, part.axis);
  if (!capped.success) {
    report("retained cap", readGeometryFailureReason(capped), capped.errors);
    return { ...empty(), chain, sections, chains };
  }
  chain = capped.value;
  // The part's reliefs ride on the chain it returns, as its owner composes
  // them (`{ ...chain, reliefs }`), so the surface and every reader of the
  // chain, a realized construction face included, carry them.
  if (part.reliefs !== undefined) chain = { ...chain, reliefs: part.reliefs };
  // Declared ring phases ride on it the same way; a list that is not `samples` phases strictly increasing within one turn is refused.
  if (part.phases !== undefined) {
    const phases: number[] = part.phases;
    if (
      phases.length !== part.samples ||
      !phases.every(
        (p: number, k: number): boolean => k === 0 || p > phases[k - 1]!,
      ) ||
      phases[phases.length - 1]! - phases[0]! >= 2 * Math.PI
    ) {
      report(
        "ring phases",
        "the declared ring phases are not `samples` phases strictly increasing within one turn",
      );
      return { ...empty(), sections, chains };
    }
    chain = { ...chain, phases: [...phases] };
  }
  const solid: IAutoMovieResult<IAutoMovieSolidSurface, IAutoMovieGeometryError, null> =
    solidChainSurface(chain);
  if (!solid.success)
    for (const error of solid.errors)
      report("solid surface", error.reason, [error]);
  return {
    chain,
    surface: solid.value,
    sections,
    chains,
    diagnostics,
    continuity:
      chains.length === 0 ? CONTINUITY : { phase: "C1", station: "C1" },
  };
}
