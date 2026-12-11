import { AutoMovieEngineSeamStation } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanShoulderRing,
  IAutoMovieHumanTrunkChains,
  IAutoMovieHumanTrunkLandmarks,
  IAutoMovieHumanTrunkSolution,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanShoulderRingPrepareControls } from "../../arm/shoulder-ring/humanShoulderRingPrepareControls";
import { humanShoulderRingWall } from "../../arm/shoulder-ring/humanShoulderRingWall";
import { humanTrunkNeckSeatLayer } from "../trunk-neck-seat/humanTrunkNeckSeatLayer";
import { HUMAN_TRUNK_QUADRANT_ORDER } from "../trunk-quadrant/HUMAN_TRUNK_QUADRANT_ORDER";
import { humanTrunkRingControls } from "../trunk-ring/humanTrunkRingControls";
import { HUMAN_TRUNK_ROWS_MAX_GAP } from "../trunk-rows/HUMAN_TRUNK_ROWS_MAX_GAP";
import { humanTrunkRowsStations } from "../trunk-rows/humanTrunkRowsStations";

/**
 * The chains.
 *
 * @param solution The solved trunk.
 * @param sampling The chains' ring sampling.
 * @returns `trunk` and `upper`, bottom first.
 */
export function humanTrunkChainsBuild(
  solution: IAutoMovieHumanTrunkSolution,
  sampling: IAutoMovieHumanTrunkChains.ISampling,
): IAutoMovieResult<IAutoMovieHumanTrunkChains.IChains, IAutoMovieGeometryError, null> {
  const l: IAutoMovieHumanTrunkLandmarks = solution.landmarks;
  const original: IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> | undefined =
    solution.neck === null ? solution.rawNeck?.() : { success: true, value: solution.neck };
  if (original === undefined)
    throw new Error(
      "The explicit legacy trunk loft has no actual neck supplier",
    );
  if (!original.success) return original;
  const neck: IAutoMovieLoftChain = original.value;
  if (
    neck.basis !== "spline" ||
    neck.order !== HUMAN_TRUNK_QUADRANT_ORDER
  )
    throw new Error(
      "The old trunk boundary requires the same periodic spline basis and control order as its actual neck",
    );
  const seat: ReturnType<typeof humanTrunkNeckSeatLayer> = humanTrunkNeckSeatLayer(neck);
  const warnings: IAutoMovieGeometryError[] = [...(original.warnings ?? []), ...(seat.warnings ?? [])];
  if (!seat.success) return { ...seat, warnings };
  const top: IAutoMovieLoftChain.ILayer = seat.value;
  function spacing(): number {
    return HUMAN_TRUNK_ROWS_MAX_GAP;
  }

  // Rows of each chain between its ends, the landmarks kept; the vault is
  // both chains' end and one row.
  const lower: number[] = humanTrunkRowsStations(
    l.crotch,
    l.axilla,
    [l.buttock, l.iliocristale, l.omphalion, l.waist, l.fold, l.bust],
    spacing,
  );
  const higher: number[] = humanTrunkRowsStations(
    l.axilla,
    top.y,
    [l.glenohumeral[1], solution.line.from],
    spacing,
  );
  const rows: number[] = [...lower, ...higher.slice(1)];
  const vault: number = lower.length - 1;
  const shoulder: IAutoMovieHumanShoulderRing.IInput = {
    column: solution.column,
    line: solution.line,
    oval: solution.oval,
    axilla: l.axilla,
  };

  // The torso's rings to the vault, shared by both families.
  const torso: number[][] = lower.map((y: number): number[] =>
    humanTrunkRingControls(solution.column.at(y)),
  );

  // A family: its rings at the vault and above it, the neck's layer on top,
  // under the station rule with the neck's copied layer kept.
  function family(
    name: string,
    ring: (y: number) => number[],
  ): IAutoMovieLoftChain {
    const layers: IAutoMovieLoftChain.ILayer[] = rows.map(
      (y: number, k: number): IAutoMovieLoftChain.ILayer => {
        if (k === rows.length - 1) return top;
        const coefficients: number[] = k < vault ? torso[k]! : ring(y);

        // Old coefficients are already world X/Z. Their explicit identity
        // frame puts them in the same product-rule representation as the
        // kept neck's local coefficients and actual translated level frame.
        return {
          y,
          coefficients,
          slopes: new Array<number>(coefficients.length).fill(0),
          frame: { origin: [0, y, 0], u: [1, 0, 0], v: [0, 0, 1] },
        };
      },
    );

    return AutoMovieEngineSeamStation.continuous(
      {
        name,
        basis: "spline",
        order: HUMAN_TRUNK_QUADRANT_ORDER,
        samples: sampling.samples,
        rule: sampling.rule,
        layers,
        reliefs: solution.reliefs,
      },
      [rows.length - 1],
    );
  }

  // The trunk's family reads the torso at the vault and the shoulders' wall
  // without the arm above it; the shoulders' family its own ring from the vault up.
  const trunk: IAutoMovieLoftChain = family("trunk", (y: number): number[] =>
    y <= l.axilla ? torso[vault]! : humanShoulderRingWall(shoulder, y),
  );
  const upper: IAutoMovieLoftChain = family(
    "upper",
    humanShoulderRingPrepareControls(shoulder),
  );

  return {
    success: true,
    warnings,
    value: {
      trunk: { ...trunk, layers: trunk.layers.slice(0, vault + 1) },
      upper: { ...upper, layers: upper.layers.slice(vault) },
    },
  };
}
