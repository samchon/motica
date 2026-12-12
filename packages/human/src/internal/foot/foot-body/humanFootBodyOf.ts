import { AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanFootBody,
  IAutoMovieHumanFootSectionJets,
  IAutoMovieHumanFootSectors,
  IAutoMovieHumanFootWebLine,
  IAutoMovieHumanLimbFrame,
  IAutoMovieLoftContract,
  IAutoMovieLoftSectionFrame,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_FOOT_ARC_BODY } from "../foot-arc/HUMAN_FOOT_ARC_BODY";
import { humanFootArcPieces } from "../foot-arc/humanFootArcPieces";
import { humanFootFanPlane } from "../foot-fan/humanFootFanPlane";
import { HUMAN_FOOT_GEOMETRY_TWO_PI } from "../foot-geometry/HUMAN_FOOT_GEOMETRY_TWO_PI";
import { humanFootGuideAt } from "../foot-guide/humanFootGuideAt";
import { humanFootHeelCornerHeight } from "../foot-heel-corner/humanFootHeelCornerHeight";
import { humanFootSectionJetsPrepareJets } from "../foot-section-jets/humanFootSectionJetsPrepareJets";
import { humanFootSectorsJoin } from "../foot-sectors/humanFootSectorsJoin";
import { humanFootSectorsPiece } from "../foot-sectors/humanFootSectorsPiece";
import { HUMAN_FOOT_BODY_ORDER } from "./HUMAN_FOOT_BODY_ORDER";
import { humanResultReason } from "../../result/humanResultReason";
import { humanResultFailure } from "../../result/humanResultFailure";

/** A foot's body. */
export function humanFootBodyOf(
  input: IAutoMovieHumanFootBody.IInput,
): IAutoMovieHumanFootBody.IBody {
  const line: IAutoMovieHumanFootWebLine.IWebLine = input.line;
  const guides: IAutoMovieHumanFootBody.IGuides = input.guides;
  const corner: number = humanFootHeelCornerHeight(input.frame);
  const sectionJets = humanFootSectionJetsPrepareJets(corner);

  // A broken contract degrades and is recorded once per kind and place.
  const sink: IAutoMovieLoftContract.IDiagnostic[] = input.diagnostics ?? [];
  const recorded: Set<string> = new Set();
  function record(contract: string, detail: string): void {
    if (recorded.has(detail)) return;
    recorded.add(detail);
    sink.push({
      producer: input.producer ?? "foot",
      level: BASE_LEVEL,
      contract,
      detail,
    });
  }

  // The section at a station, or why its premise fails there.
  function attempt(
    station: number,
    force: boolean,
  ): IAutoMovieResult<IAutoMovieHumanFootBody.ISection, IAutoMovieGeometryError, null> {
    const frame: IAutoMovieLoftSectionFrame = humanFootFanPlane(line, station);
    function local(p: AutoMovieVector3Tuple): Vec2 {
      const r: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
        p,
        line.origin,
      );

      return [
        AutoMovieEngineSolidVector.dot(r, frame.v),
        AutoMovieEngineSolidVector.dot(r, frame.u),
      ];
    }
    function world(q: Vec2): AutoMovieVector3Tuple {
      return AutoMovieEngineSolidVector.add(
        line.origin,
        AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(frame.v, q[0]),
          AutoMovieEngineSolidVector.scale(frame.u, q[1]),
        ),
      );
    }
    const C: Vec2 = local(humanFootGuideAt(guides.crest, line, station));
    const X: Vec2 = local(humanFootGuideAt(guides.lateral, line, station));
    const El: Vec2 = local(
      humanFootGuideAt(guides.contactLateral, line, station),
    );
    const Em: Vec2 = local(
      humanFootGuideAt(guides.contactMedial, line, station),
    );
    const M: Vec2 = local(humanFootGuideAt(guides.medial, line, station));

    // Premise of the pieces: the five points stand in the order the
    // section runs; a section whose guides cross is not built here.
    const ordered: boolean =
      M[0] < C[0] &&
      C[0] < X[0] &&
      M[0] < Em[0] &&
      Em[0] <= El[0] + 1e-6 &&
      El[0] < X[0] &&
      El[1] < X[1] &&
      X[1] < C[1] &&
      Em[1] < M[1] &&
      M[1] < C[1];
    if (!ordered && !force)
      return humanResultFailure(
        `guide points out of order at station ${station.toFixed(3)}: ` +
        [C, X, El, Em, M]
          .map((q: Vec2): string => `(${q[0].toFixed(1)}, ${q[1].toFixed(1)})`)
          .join(" "),
        "$input.guides", { station, points: [C, X, El, Em, M] },
        "noncrossing heel guide points in section order", "construction",
      );

    // The guides' jets: what both arcs meeting at each point copy.
    const jets: IAutoMovieHumanFootSectionJets.IJets =
      sectionJets({
        points: {
          crest: C,
          lateral: X,
          contactLateral: El,
          contactMedial: Em,
          medial: M,
        },
        heights: { lateral: world(El)[1], medial: world(Em)[1] },
      });
    const sectors: IAutoMovieHumanFootSectors.ISectors =
      humanFootSectorsJoin(
        humanFootArcPieces(
          HUMAN_FOOT_ARC_BODY,
          jets,
          POINTS,
        ).map(humanFootSectorsPiece),
        SHARES,
        (detail: string): void =>
          record(
            "a cleft lies on the web ring",
            `${detail} at station ${station.toFixed(3)}`,
          ),
      );

    return { success: true, value: {
      ring: Array.from(
        { length: HUMAN_FOOT_BODY_ORDER },
        (_: unknown, m: number): AutoMovieVector3Tuple =>
          world(sectors.at((HUMAN_FOOT_GEOMETRY_TWO_PI * m) / HUMAN_FOOT_BODY_ORDER)),
      ),
      frame,
      at: (t: number): AutoMovieVector3Tuple => world(sectors.at(t)),
      lateral: sectors.start(1),
      medial: sectors.start(4),

      // The upper boundary (medial point, crest, lateral point) and the
      // lower one are graphs over the across coordinate.
      pinches: (v: number): IOfPinchesResult => ({
        dorsal: sectors.find(v, v >= C[0] ? [0] : [4]),
        plantar: sectors.find(v, [1, 2, 3]),
      }),
    } };
  }

  // A section whose guide points fall out of order degrades to the
  // nearest station, searched outward, whose points stand in order; with
  // none, the pieces are drawn on the points as they stand.
  function section(station: number): IAutoMovieHumanFootBody.ISection {
    const own: IAutoMovieResult<IAutoMovieHumanFootBody.ISection, IAutoMovieGeometryError, null> = attempt(
      station,
      false,
    );
    if (own.success) return own.value;
    const step: number = line.end / SEARCH_STEPS;
    for (let k: number = 1; k <= SEARCH_STEPS; k++)
      for (const s of [station - k * step, station + k * step]) {
        if (s < 0 || s > line.end) continue;
        const near: IAutoMovieResult<IAutoMovieHumanFootBody.ISection, IAutoMovieGeometryError, null> = attempt(
          s,
          false,
        );
        if (near.success) {
          record(
            "the five guide points stand in the section's order",
            `${humanResultReason(own)}; read at station ${s.toFixed(3)}`,
          );
          return near.value;
        }
      }
    record(
      "the five guide points stand in the section's order",
      `${humanResultReason(own)}; no station in order`,
    );
    // A forced attempt draws the pieces on the points as they stand.
    const forced: IAutoMovieResult<IAutoMovieHumanFootBody.ISection, IAutoMovieGeometryError, null> =
      attempt(station, true);
    if (!forced.success) throw new Error(humanResultReason(forced));
    return forced.value;
  }
  const stations: number[] = [
    ...Array.from(
      { length: YAW_LAYERS },
      (_: unknown, i: number): number =>
        line.square * (i / YAW_LAYERS) ** YAW_GRADE,
    ),
    ...Array.from(
      { length: TURN_LAYERS },
      (_: unknown, i: number): number =>
        line.square + (line.end - line.square) * (i / (TURN_LAYERS - 1)),
    ),
  ];

  return {
    stations,
    fan: line,
    section,
    guide: (
      name: "crest" | "lateral" | "medial",
      station: number,
    ): AutoMovieVector3Tuple =>
      humanFootGuideAt(guides[name], line, station),
    sample: (station: number): IAutoMovieHumanLimbFrame.ISample => {
      const s: IAutoMovieHumanFootBody.ISection = section(
        Math.min(line.end, Math.max(0, station)),
      );

      return { station, frame: s.frame, ring: s.ring };
    },
  };
}

interface IOfPinchesResult {
  dorsal: number;
  plantar: number;
}

type Vec2 = AutoMovieVector2Tuple;

/**
 * Control points of each of the body's five pieces: dorsal-lateral,
 * lateral-plantar, the contact, the medial arch, dorsal-medial. Fixed, so every
 * guide stands at a fixed phase on every section.
 */
const SHARES: readonly number[] = [51, 46, 56, 52, 51];

/**
 * The body's construction level, the base envelope's (`construction-levels.md`).
 */
const BASE_LEVEL: number = 2;

/**
 * Steps over the stations' whole range a degraded section searches for its nearest valid station.
 */
const SEARCH_STEPS: number = 256;

/**
 * Layers of the yaw fan and the turn fan, and the grading toward the web ring. Convention.
 */
const YAW_LAYERS: number = 10;

const YAW_GRADE: number = 1.5;

const TURN_LAYERS: number = 28;

/**
 * Points of each piece before arclength resampling.
 */
const POINTS: number = 192;
