import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineCurveMath64,
  AutoMovieEngineLoftChain,
  AutoMovieEngineLoftContract,
  AutoMovieEngineSeamStation,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanLegAxis,
  IAutoMovieHumanLegConstruction,
  IAutoMovieHumanLegCrotchRoot,
  IAutoMovieHumanLegMassPrior,
  IAutoMovieHumanLegSection,
  IAutoMovieHumanLegSectionLaw,
  IAutoMovieHumanLegStations,
  IAutoMovieHumanLimbRootStrip,
  IAutoMovieLoftChain,
  IAutoMovieLoftContract,
} from "@automovie/interface";

import { humanLimbRootStrip } from "../../body-anatomy/limb-root-strip/humanLimbRootStrip";
import { humanLimbRootStripEdge } from "../../body-anatomy/limb-root-strip/humanLimbRootStripEdge";
import { humanLimbRootStripJet } from "../../body-anatomy/limb-root-strip/humanLimbRootStripJet";
import { humanLimbRootStripUnder } from "../../body-anatomy/limb-root-strip/humanLimbRootStripUnder";
import { humanLegAxisFrameAt } from "../leg-axis/humanLegAxisFrameAt";
import { humanLegAxisFrameRate } from "../leg-axis/humanLegAxisFrameRate";
import { humanLegAxisOf } from "../leg-axis/humanLegAxisOf";
import { humanLegCentreLineOf } from "../leg-centre-line/humanLegCentreLineOf";
import { humanLegCrotchRootStart } from "../leg-crotch-root/humanLegCrotchRootStart";
import { HUMAN_LEG_MASS_PRIOR_SHANK } from "../leg-mass-prior/HUMAN_LEG_MASS_PRIOR_SHANK";
import { HUMAN_LEG_MASS_PRIOR_THIGH } from "../leg-mass-prior/HUMAN_LEG_MASS_PRIOR_THIGH";
import { humanLegMassPriorOffset } from "../leg-mass-prior/humanLegMassPriorOffset";
import { humanLegReflectionPlaced } from "../leg-reflection/humanLegReflectionPlaced";
import { humanLegReflectionSided } from "../leg-reflection/humanLegReflectionSided";
import { HUMAN_LEG_SAMPLING_ORDER } from "../leg-sampling/HUMAN_LEG_SAMPLING_ORDER";
import { HUMAN_LEG_SAMPLING_PHASES } from "../leg-sampling/HUMAN_LEG_SAMPLING_PHASES";
import { HUMAN_LEG_SAMPLING_SAMPLES } from "../leg-sampling/HUMAN_LEG_SAMPLING_SAMPLES";
import { humanLegSectionLawOf } from "../leg-section-law/humanLegSectionLawOf";
import { humanLegSectionLawPoints } from "../leg-section-law/humanLegSectionLawPoints";
import { humanLegSectionLawRadii } from "../leg-section-law/humanLegSectionLawRadii";
import { humanLegSectionOf } from "../leg-section/humanLegSectionOf";
import { HUMAN_LEG_STATIONS_BEND } from "../leg-stations/HUMAN_LEG_STATIONS_BEND";
import { HUMAN_LEG_STATIONS_COARSEST } from "../leg-stations/HUMAN_LEG_STATIONS_COARSEST";
import { humanLegStationsLayers } from "../leg-stations/humanLegStationsLayers";
import { humanLegStationsRange } from "../leg-stations/humanLegStationsRange";
import { HUMAN_LEG_CHAIN_ANKLE_STEP } from "./HUMAN_LEG_CHAIN_ANKLE_STEP";
import { HUMAN_LEG_CHAIN_CURVE_STEP } from "./HUMAN_LEG_CHAIN_CURVE_STEP";
import { HUMAN_LEG_CHAIN_STEP } from "./HUMAN_LEG_CHAIN_STEP";
import { humanLegChainJoints } from "./humanLegChainJoints";
import { humanLegChainKept } from "./humanLegChainKept";
import { humanLegChainNeighboured } from "./humanLegChainNeighboured";

/**
 * One leg's chain.
 *
 * @param calibration Calibration holding `trunk` and the feet.
 * @param side The leg's side.
 * @param inputs Tape measures in calibration millimetres.
 * @param skeleton The bind skeleton the leg is lofted on.
 * @param diagnostics The list a broken contract is recorded in; the chain is
 *   still made, its broken rows replaced by their valid neighbours and a
 *   broken relief left out.
 */
export function humanLegChainOf(
  calibration: IAutoMovieHumanBodyCalibration,
  side: "left" | "right",
  inputs: IAutoMovieHumanLegConstruction.IInputs,
  skeleton: readonly IAutoMovieHumanCalibrationBone[],
  diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [],
): IAutoMovieLoftChain {
  const sign: 1 | -1 = side === "left" ? 1 : -1;
  const bones: IAutoMovieHumanLegAxis.IJoints = humanLegChainJoints(
    skeleton,
    side,
    sign,
  );
  const heights: IAutoMovieHumanLegStations.IBones = {
    hip: bones.hip[1],
    knee: bones.knee[1],
    ankle: bones.ankle[1],
  };
  const law: IAutoMovieHumanLegSectionLaw.ILaw =
    humanLegSectionLawOf(calibration, side, sign, inputs, heights, diagnostics);
  const root: IAutoMovieHumanLegCrotchRoot.IRoot = law.root;
  const s0: number = law.bottom;
  const s1: number = law.top;

  // Skin depths at the joints: the distance from each joint to the skin
  // nearest it there. The centre line crosses the knee on its joint, so the
  // tube's chart origin there is the knee centre.
  const kneeDepth: number = Math.min(
    ...humanLegSectionLawRadii(law.tube(bones.knee[1])),
  );
  const ankleDepth: number = Math.min(
    ...law.ankleWorld.map((p: AutoMovieVector3Tuple): number =>
      AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.sub(p, bones.ankle),
      ),
    ),
  );
  const hipDepth: number = Math.min(
    ...root.arc.map((p: AutoMovieVector3Tuple): number =>
      AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.sub(p, bones.hip),
      ),
    ),
    ...[0, 0.25, 0.5, 0.75, 1].map((f: number): number =>
      AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.sub(
          AutoMovieEngineCurveMath64.mix(
            root.arc[root.arc.length - 1]!,
            root.arc[0]!,
            f,
          ),
          bones.hip,
        ),
      ),
    ),
  );
  const frames: IAutoMovieHumanLegAxis.IFrames = humanLegAxisOf(
    bones,
    s0,
    s1,
    HUMAN_LEG_STATIONS_BEND * kneeDepth,
    law.ankleReach,
    law.crotchReach,
  );

  // The sections' centres ahead of the bone by the limb's mass prior, at
  // its rows where the law's own sections stand (between the two rings'
  // reaches): the tube's reach ahead of and behind its centre at phases 0
  // and pi places the bone at the prior's front share of the depth.
  const half: number = HUMAN_LEG_SAMPLING_ORDER / 2;
  function rows(
    prior: readonly IAutoMovieHumanLegMassPrior.IRow[],
    top: number,
    bottom: number,
  ): IOfRowsResultItem[] {
    return prior
      .map(
        (
          r: IAutoMovieHumanLegMassPrior.IRow,
        ): { at: number; front: number } => ({
          at: top - r.share * (top - bottom),
          front: r.front,
        }),
      )
      .filter(
        (r: { at: number; front: number }): boolean =>
          r.at > s0 + law.ankleReach && r.at < s1 - law.crotchReach,
      )
      .map(
        (r: {
          at: number;
          front: number;
        }): { at: number; offset: number } => {
          const radii: number[] = humanLegSectionLawRadii(
            law.tube(r.at),
          );
          return {
            at: r.at,
            offset: humanLegMassPriorOffset(
              r.front,
              radii[0]!,
              radii[half]!,
            ),
          };
        },
      );
  }
  const centre: (s: number) => [number, number] =
    humanLegCentreLineOf({
      frames,
      ankle: { at: s0, point: law.ankleCentre },
      crotch: { at: s1, point: law.crotchCentre },
      knee: bones.knee[1],
      mass: [
        ...rows(
          HUMAN_LEG_MASS_PRIOR_THIGH,
          bones.hip[1],
          bones.knee[1],
        ),
        ...rows(
          HUMAN_LEG_MASS_PRIOR_SHANK,
          bones.knee[1],
          bones.ankle[1],
        ),
      ],
    });
  const trunk: IAutoMovieLoftChain = calibration.chains.find(
    (c: IAutoMovieLoftChain): boolean => c.name === "trunk",
  )!;
  const placed: number[] = humanLegStationsLayers({
    bottom: s0,
    top: s1,
    bends: [
      {
        at: bones.ankle[1],
        half: HUMAN_LEG_STATIONS_BEND * ankleDepth,
        range: humanLegStationsRange("ankle.dorsiflexion"),
      },
      {
        at: bones.knee[1],
        half: HUMAN_LEG_STATIONS_BEND * kneeDepth,
        range: humanLegStationsRange("knee.flexion"),
      },
      {
        at: bones.hip[1],
        half: HUMAN_LEG_STATIONS_BEND * hipDepth,
        range: humanLegStationsRange("hip.flexion"),
      },
    ],
    first: trunk.layers[1]!.y - trunk.layers[0]!.y,
    coarsest: HUMAN_LEG_STATIONS_COARSEST * inputs.scale,
  });

  // The leg's rows meet the layer contract every chain hands its
  // neighbours: rising by at least the least layer gap, so a
  // spline over them never divides by a vanishing gap. A row that breaks it
  // is left out and recorded; its neighbours carry the leg there.
  const stations: number[] = humanLegChainKept(
    `leg.${side}`,
    placed,
    diagnostics,
  );

  // The root strip from the trunk's crotch ring, with the trunk's jet, to the
  // law's own section at the crotch reach, with the law's own jet there.
  const reach: number = law.crotchReach;
  const own: Map<number, AutoMovieVector3Tuple[]> = new Map<number, AutoMovieVector3Tuple[]>();
  function ownAt(run: number): AutoMovieVector3Tuple[] {
    let found: AutoMovieVector3Tuple[] | undefined = own.get(run);
    if (found === undefined) {
      const s: number = law.top - run;
      own.set(
        run,
        (found = humanLegSectionLawPoints(
          law,
          s,
          humanLegAxisFrameAt(frames, s),
          centre(s),
        )),
      );
    }
    return found;
  }
  const strip: IAutoMovieHumanLimbRootStrip.IStrip =
    humanLimbRootStrip({
      start: humanLegCrotchRootStart(root),
      end: ownAt(reach).map(
        (_: AutoMovieVector3Tuple, m: number): IAutoMovieHumanLimbRootStrip.IJet =>
          humanLimbRootStripJet(
            (run: number): AutoMovieVector3Tuple => ownAt(run)[m]!,
            reach,
            HUMAN_LEG_CHAIN_CURVE_STEP,
          ),
      ),
    });

  // The root strip from the foot's ankle ring, which the foot owns, with the
  // foot's jet up across the ring (its chain read at the leg's phases a run
  // under its top layer), to the law's own section at the ankle reach.
  const foot: IAutoMovieLoftChain = calibration.chains.find(
    (c: IAutoMovieLoftChain): boolean => c.name === `foot.${side}`,
  )!;
  const footTop: number = foot.layers[foot.layers.length - 1]!.y;
  const footRows: Map<number, AutoMovieVector3Tuple[]> = new Map<number, AutoMovieVector3Tuple[]>();
  function footAt(run: number): AutoMovieVector3Tuple[] {
    let found: AutoMovieVector3Tuple[] | undefined = footRows.get(run);
    if (found === undefined)
      footRows.set(
        run,
        (found = humanCalibratedValue(AutoMovieEngineLoftChain.ring(
          foot,
          footTop + run,
          HUMAN_LEG_SAMPLING_PHASES,
        )).map((p: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [p[0], p[1], sign * p[2]])),
      );
    return found;
  }
  const ankleReach: number = law.ankleReach;
  function upAt(run: number): AutoMovieVector3Tuple[] {
    return ownAt(law.top - law.bottom - run);
  }
  const footJets: IAutoMovieHumanLimbRootStrip.IJet[] =
    HUMAN_LEG_SAMPLING_PHASES.map(
      (_: number, m: number): IAutoMovieHumanLimbRootStrip.IJet =>
        humanLimbRootStripEdge(
          (run: number): AutoMovieVector3Tuple => footAt(run)[m]!,
          0,
          -HUMAN_LEG_CHAIN_ANKLE_STEP,
        ),
    );
  const ankleEnds: IAutoMovieHumanLimbRootStrip.IJet[] = upAt(ankleReach).map(
    (_: AutoMovieVector3Tuple, m: number): IAutoMovieHumanLimbRootStrip.IJet =>
      humanLimbRootStripJet(
        (run: number): AutoMovieVector3Tuple => upAt(run)[m]!,
        ankleReach,
        HUMAN_LEG_CHAIN_CURVE_STEP,
      ),
  );

  // Each column starts where the ray from the ankle ring's centre through the
  // leg's own point crosses the ring: the foot's own phases need not run in
  // the leg's order.
  const ankleCentre: AutoMovieVector3Tuple = [
    law.ankleCentre[0],
    law.bottom,
    law.ankleCentre[1],
  ];
  const ankle: IAutoMovieHumanLimbRootStrip.IStrip =
    humanLimbRootStrip({
      start: ankleEnds.map(
        (
          e: IAutoMovieHumanLimbRootStrip.IJet,
        ): IAutoMovieHumanLimbRootStrip.IJet =>
          humanLimbRootStripUnder(ankleCentre, footJets, e.point),
      ),
      end: ankleEnds,
    });
  function section(s: number): IAutoMovieHumanLegSection.ISection {
    return humanLegSectionOf(law, frames, centre, strip.ring, ankle.ring, s);
  }
  const last: number = stations.length - 1;
  const built: (IAutoMovieLoftChain.ILayer | null)[] = stations.map(
    (s: number, k: number): IAutoMovieLoftChain.ILayer | null => {
      const here: IAutoMovieHumanLegSection.ISection = section(s);

      // The station derivative of every point.
      const rate: AutoMovieVector3Tuple[] =
        k === 0 || k === last
          ? ((): AutoMovieVector3Tuple[] => {
              const d: number = k === 0 ? HUMAN_LEG_CHAIN_STEP : -HUMAN_LEG_CHAIN_STEP;
              const a: IAutoMovieHumanLegSection.ISection = section(s + d);
              const b: IAutoMovieHumanLegSection.ISection = section(
                s + 2 * d,
              );
              return here.local.map(
                (p: AutoMovieVector3Tuple, m: number): AutoMovieVector3Tuple =>
                  [0, 1, 2].map(
                    (c: number): number =>
                      (-3 * p[c]! + 4 * a.local[m]![c]! - b.local[m]![c]!) /
                      (2 * d),
                  ) as AutoMovieVector3Tuple,
              );
            })()
          : ((): AutoMovieVector3Tuple[] => {
              const a: IAutoMovieHumanLegSection.ISection = section(s - HUMAN_LEG_CHAIN_STEP);
              const b: IAutoMovieHumanLegSection.ISection = section(s + HUMAN_LEG_CHAIN_STEP);
              return here.local.map(
                (_: AutoMovieVector3Tuple, m: number): AutoMovieVector3Tuple =>
                  [0, 1, 2].map(
                    (c: number): number =>
                      (b.local[m]![c]! - a.local[m]![c]!) / (2 * HUMAN_LEG_CHAIN_STEP),
                  ) as AutoMovieVector3Tuple,
              );
            })();
      const values: IOfValues = humanLegReflectionSided(
        here.local,
        sign,
      );
      const slopes: IOfSlopes = humanLegReflectionSided(rate, sign);

      // Every value and slope of the layer stays within the binary64 range,
      // bounded by the loft contract, so a defect in a piece
      // is named at this layer and not where the skin is charted; a broken
      // layer is recorded and takes its nearest valid neighbour's row.
      const where: string = `leg.${side} layer ${k} at ${s.toFixed(2)} mm`;
      try {
        AutoMovieEngineLoftContract.jet(
          `${where} coefficients`,
          values.coefficients,
          AutoMovieEngineLoftContract.FINITE,
        );
        AutoMovieEngineLoftContract.jet(
          `${where} lift`,
          values.lift,
          AutoMovieEngineLoftContract.FINITE,
        );
        AutoMovieEngineLoftContract.jet(
          `${where} slopes`,
          slopes.coefficients,
          AutoMovieEngineLoftContract.FINITE,
        );
        AutoMovieEngineLoftContract.jet(
          `${where} lift slopes`,
          slopes.lift,
          AutoMovieEngineLoftContract.FINITE,
        );
      } catch (error) {
        diagnostics.push({
          producer: `leg.${side}`,
          level: 2,
          contract:
            "a leg layer's values and slopes stay within the binary64 range",
          detail: error instanceof Error ? error.message : String(error),
        });
        return null;
      }
      return {
        y: s,
        frame: humanLegReflectionPlaced(here.frame, sign),
        frameSlopes: humanLegReflectionPlaced(
          humanLegAxisFrameRate(
            frames,
            s,
            k === 0 ? 1 : k === last ? -1 : 0,
          ),
          sign,
        ),
        coefficients: values.coefficients,
        slopes: slopes.coefficients,
        lift: values.lift,
        liftSlopes: slopes.lift,
      };
    },
  );
  const layers: IAutoMovieLoftChain.ILayer[] = humanLegChainNeighboured(
    built,
    stations,
  );

  // The two rings' layers carry their own second derivatives, one-sided
  // into the leg (second order over CURVE_STEP), so the chain can be made
  // C2 along its stations with its ends kept: the trunk and the foot are
  // C2 chains, and a leg joined by its layers' slopes alone steps its
  // curvature at every layer, a band of shading at each row.
  function curvature(k: 0 | 1): number[] {
    const s: number = stations[k === 0 ? 0 : last]!;
    const d: number = k === 0
      ? HUMAN_LEG_CHAIN_CURVE_STEP
      : -HUMAN_LEG_CHAIN_CURVE_STEP;
    const [p, a, b, c]: IAutoMovieHumanLegSection.ISection[] = [
      0, 1, 2, 3,
    ].map(
      (i: number): IAutoMovieHumanLegSection.ISection => section(s + i * d),
    );
    const second: AutoMovieVector3Tuple[] = p!.local.map(
      (q: AutoMovieVector3Tuple, m: number): AutoMovieVector3Tuple =>
        [0, 1, 2].map(
          (e: number): number =>
            (2 * q[e]! -
              5 * a!.local[m]![e]! +
              4 * b!.local[m]![e]! -
              c!.local[m]![e]!) /
            (d * d),
        ) as AutoMovieVector3Tuple,
    );
    return humanLegReflectionSided(second, sign).coefficients;
  }
  const loose: IAutoMovieLoftChain = {
    name: `leg.${side}`,
    basis: "spline",
    order: HUMAN_LEG_SAMPLING_ORDER,
    rule: "polar",
    samples: HUMAN_LEG_SAMPLING_SAMPLES,
    layers: layers.map(
      (
        l: IAutoMovieLoftChain.ILayer,
        k: number,
      ): IAutoMovieLoftChain.ILayer =>
        k === 0
          ? { ...l, curvatures: curvature(0) }
          : k === last
            ? { ...l, curvatures: curvature(1) }
            : l,
    ),
  };

  // A chain the station spline cannot carry stays joined by its slopes,
  // and the broken contract is recorded.
  try {
    return AutoMovieEngineSeamStation.continuous(loose, [0, last]);
  } catch (error) {
    diagnostics.push({
      producer: `leg.${side}`,
      level: 2,
      contract: "the leg chain is C2 along its stations",
      detail: error instanceof Error ? error.message : String(error),
    });
    return loose;
  }
}

interface IOfRowsResultItem {
  at: number;
  offset: number;
}

interface IOfValues {
  coefficients: number[];
  lift: number[];
}

interface IOfSlopes {
  coefficients: number[];
  lift: number[];
}
