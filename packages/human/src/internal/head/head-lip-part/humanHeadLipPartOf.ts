import {
  AutoMovieEngineNaturalSpline,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadLipContact,
  IAutoMovieLoftSectionFrame,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieViewAxis,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadLipContactCreate } from "../head-lip-contact/humanHeadLipContactCreate";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Draw one lip; its planes remain parallel while their centres follow the
 * contact and border. The tree must preserve these actual planes, rather than
 * reinterpret this axis as a rotation-minimizing path.
 *
 * @param plan Common border datums and public distances, calibration mm.
 * @param upper Whether to author the upper lip.
 * @param mass The identical original material parent.
 * @param attachment One native contact field borrowed by both lips.
 * @returns The original lip source, retaining its actual parent callback.
 * @evidence contracts/common.md#principled-implementation Both resting guides evaluate the same native parent curve; each other border reads that same parent's actual height, with the supplied Euclidean midline distance and the declared lateral bow.
 * @evidence contracts/common.md#clear-and-simple-design Original source functions own all four outlines and the axis; the engine performs the loft.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Keeps hidden roots separate from visible borders and uses no emitted mesh, parent-foot translation or person branch.
 * @evidence contracts/common.md#meaningful-documentation Explains border fairing, parallel lateral planes, native incidence and Euclidean distances; true corners retain a finite frame value while physical frame2 is unavailable.
 * @evidence contracts/performance.md#efficient-algorithms Border preparation is linear in named sites. A default contact admits the parent once; each uncached section uses one outline reading and the contact owner's at-most-48-step chord inverse, original section inverses and world2 queries. Selected-coordinate jets add constant vector arithmetic.
 * @evidence contracts/performance.md#reuse-equivalent-work The prepared border supplies both frames and supporting outlines; one last-section record shares repeated at/jet and polar queries without retaining a growing station cache.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns one call-owned view, with no global generated data.
 */
export function humanHeadLipPartOf(
  plan: IAutoMovieHumanHeadLayout,
  upper: boolean,
  mass: IAutoMovieViewPart,
  attachment: IAutoMovieHumanHeadLipContact.IContact = humanHeadLipContactCreate(
    mass,
    plan.stomion,
  ),
): IAutoMovieViewPart {
  const half: number = plan.mouthWidth;
  const height: number = upper ? plan.upperLip : plan.lowerLip;
  const relief: number = upper ? plan.lips.upper : plan.lips.lower;
  const ratio: number = plan.sex === 1 ? 11.8 / 48.1 : 13.3 / 50.9;
  const peak: number = ratio * half;
  function theta(s: number): number {
    return Math.acos(Math.max(-1, Math.min(1, -s / half)));
  }
  const xs: number[] = [0, theta(-peak), Math.PI / 2, theta(peak), Math.PI];
  const base: IAutoMovieNaturalCubicSpline = AutoMovieEngineNaturalSpline.create(
    xs,
    [0, 0, height, 0, 0],
  );
  const unit: IAutoMovieNaturalCubicSpline = AutoMovieEngineNaturalSpline.create(
    xs,
    [0, 1, 0, 1, 0],
  );
  const bowHeight: number =
    -AutoMovieEngineNaturalSpline.derivative(base, xs[3]!)[0] /
    AutoMovieEngineNaturalSpline.derivative(unit, xs[3]!)[0];
  const bow: IAutoMovieNaturalCubicSpline = AutoMovieEngineNaturalSpline.create(
    xs,
    [0, bowHeight, height, bowHeight, 0],
  );
  const angles: number[] = Array.from(
    { length: INTERVALS + 1 },
    (_: unknown, i: number): number => (Math.PI * i) / INTERVALS,
  );
  const lower: IAutoMovieNaturalCubicSpline = AutoMovieEngineNaturalSpline.create(
    angles,
    angles.map((angle: number, i: number): number =>
      i === 0 || i === INTERVALS ? 0 : height * Math.sin(angle),
    ),
  );
  /**
   * The border height in the engine's two-pole parameter; endpoints are exact
   * shared corners.
   */
  function border(s: number): number {
    return Math.abs(s) >= half
      ? 0
      : AutoMovieEngineNaturalSpline.evaluate(upper ? bow : lower, theta(s));
  }
  if (attachment.parent !== mass)
    throw new Error("Lip contact belongs to a different material parent");
  const sites: Map<number, string> = new Map();
  for (let i: number = 0; i <= INTERVALS; i++)
    sites.set(
      i === INTERVALS / 2 ? 0 : -half * Math.cos((Math.PI * i) / INTERVALS),
      `lip.${upper ? "upper" : "lower"}.${i}`,
    );
  sites.set(-half, "cheilion.right");
  sites.set(half, "cheilion.left");
  sites.set(0, upper ? "labrale.superius" : "labrale.inferius");
  // Border sites do not resample or redefine the borrowed contact field.
  sites.set(
    -peak,
    upper ? "crista.philtri.right" : "lip.lower.philtral-alignment.right",
  );
  sites.set(
    peak,
    upper ? "crista.philtri.left" : "lip.lower.philtral-alignment.left",
  );
  const stations: number[] = [...sites.keys()].sort(
    (a: number, b: number): number => a - b,
  );
  /**
   * Supporting curve at every named section, handed unchanged to the engine.
   */
  function outline(read: (s: number) => number): IAutoMovieViewPart.IOutline {
    return {
      knots: stations.map(
        (station: number): IAutoMovieViewPart.IKnot => ({
          site: sites.get(station)!,
          station,
          value: station === -half || station === half ? 0 : read(station),
        }),
      ),
    };
  }
  const positive: IAutoMovieViewPart.IOutline = outline(
    (s: number): number => border(s) / 2,
  );
  const preparedResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(positive, {
      bottom: -half,
      top: half,
    });
  if (!preparedResult.success)
    throw new Error(`Lip border source: ${humanResultReason(preparedResult)}`);
  const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
  const sign: number = upper ? 1 : -1;
  let cachedStation: number | undefined;
  let cachedSection: IAutoMovieHumanHeadLipContact.ISection | undefined;

  /**
   * Retain just the last actual section for paired value/jet and polar reads.
   */
  function section(
    s: number,
  ): IAutoMovieHumanHeadLipContact.ISection {
    if (s === cachedStation && cachedSection !== undefined)
      return cachedSection;
    const ownResult = AutoMovieEngineViewOutlineRead.at(prepared, s);
    if (!ownResult.success) throw new Error(`Lip border: ${humanResultReason(ownResult)}`);
    const own = ownResult.value;
    cachedSection = attachment.section(
      s,
      2 * own.value,
      sign,
      own.stationJet === null
        ? null
        : [2 * own.stationJet[0], 2 * own.stationJet[1]],
    );
    cachedStation = s;
    return cachedSection;
  }
  function frame(s: number): IAutoMovieLoftSectionFrame {
    return section(s).frame;
  }
  const axis: IAutoMovieViewAxis.IAxis = {
    at: frame,
    jet: (
      s: number,
      parameter?: IAutoMovieConstructionOutlineParameter,
    ): ReturnType<NonNullable<IAutoMovieViewAxis.IAxis["jet"]>> => {
      const physical: ReturnType<
        NonNullable<IAutoMovieViewAxis.IAxis["jet"]>
      > = section(s).jet;
      if (physical === null) return null;
      const inverse: [number, number] | null =
        parameter === undefined
          ? [1, 0]
          : AutoMovieEngineViewParameter.inverseJet(parameter, s);
      if (inverse === null) return null;
      const first: IAutoMovieLoftSectionFrame = {
        origin: [0, 0, 0],
        u: [0, 0, 0],
        v: [0, 0, 0],
      };
      const second: IAutoMovieLoftSectionFrame = {
        origin: [0, 0, 0],
        u: [0, 0, 0],
        v: [0, 0, 0],
      };
      for (const key of ["origin", "u", "v"] as const)
        for (let i: number = 0; i < 3; i++) {
          first[key][i] = physical.first[key][i]! * inverse[0];
          second[key][i] =
            physical.second[key][i]! * inverse[0] ** 2 +
            physical.first[key][i]! * inverse[1];
        }
      return { value: physical.value, first, second };
    },
  };
  return {
    name: upper ? "lip.upper" : "lip.lower",
    axis,
    stations,
    front: {
      positive,
      negative: outline((s: number): number => -border(s) / 2),
    },
    side: {
      positive: outline((s: number): number => relief * Math.sin(theta(s))),
      negative: outline((s: number): number => -INSET * Math.sin(theta(s))),
    },
    fullness: {
      kind: "shoulder",
      shoulder: {
        knots: [-half, half].map(
          (station: number): IAutoMovieViewPart.IKnot => ({
            site: "lip.section",
            station,
            value: AutoMovieEngineViewSection.ELLIPSE,
          }),
        ),
      },
    },
    pole: "both",
    order: 32,
    samples: 128,
  };
}

/**
 * Hidden depth inside the face, mm; the existing lip-root construction
 * allowance.
 */
const INSET: number = 3;

/**
 * Angular intervals in the pole parameter; the named peaks and centre are
 * included independently.
 */
const INTERVALS: number = 24;
