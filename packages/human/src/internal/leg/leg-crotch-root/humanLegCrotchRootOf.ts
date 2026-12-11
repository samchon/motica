import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanLegCrotchRoot,
  IAutoMovieHumanLimbRootStrip,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLimbRootStripEdge } from "../../body-anatomy/limb-root-strip/humanLimbRootStripEdge";
import { humanLegCrotchFilletOf } from "../leg-crotch-fillet/humanLegCrotchFilletOf";
import { HUMAN_LEG_SAMPLING_ORDER } from "../leg-sampling/HUMAN_LEG_SAMPLING_ORDER";
import { HUMAN_LEG_CROTCH_ROOT_CORNER } from "./HUMAN_LEG_CROTCH_ROOT_CORNER";
import { HUMAN_LEG_CROTCH_ROOT_TRUNK_STEP } from "./HUMAN_LEG_CROTCH_ROOT_TRUNK_STEP";
import { humanLegCrotchRootArcs } from "./humanLegCrotchRootArcs";
import { humanLegCrotchRootPhases } from "./humanLegCrotchRootPhases";

/**
 * The crotch ring a leg takes, with the trunk's own jet along it.
 *
 * @param calibration Calibration holding `trunk` and the event.
 * @param side The leg's side.
 * @param sign 1 for the left leg, -1 for the right's reflection.
 * @param centre Centre the ring's phases are read about, `[x, z]`: the law's
 *   own last centre.
 */
export function humanLegCrotchRootOf(
  calibration: IAutoMovieHumanBodyCalibration,
  side: "left" | "right",
  sign: 1 | -1,
  centre: IAutoMovieHumanLegCrotchRoot.OfCentre,
): IAutoMovieHumanLegCrotchRoot.IRoot {
  const taken: IAutoMovieHumanLegCrotchRoot.IArcs = humanLegCrotchRootArcs(
    calibration,
    side,
  );
  const trunk: IAutoMovieLoftChain = taken.trunk;
  const y: number = trunk.layers[0]!.y;
  const ringPhases: number[] = taken.arcs.flatMap(
    ([from, to]: [number, number]): number[] =>
      humanLegCrotchRootPhases(from, to),
  );

  // The trunk's rings a run down from its bottom ring: a negative run reads
  // the trunk above it, where it exists.
  const rows: Map<number, AutoMovieVector3Tuple[]> = new Map<
    number,
    AutoMovieVector3Tuple[]
  >();
  function row(run: number): AutoMovieVector3Tuple[] {
    let found: AutoMovieVector3Tuple[] | undefined = rows.get(run);
    if (found === undefined)
      rows.set(
        run,
        (found = humanCalibratedValue(AutoMovieEngineLoftChain.ring(
          trunk,
          y - run,
          ringPhases,
        )).map(
          (p: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [
            p[0],
            p[1],
            sign * p[2],
          ],
        )),
      );
    return found;
  }
  const jets: IAutoMovieHumanLimbRootStrip.IJet[] = ringPhases.map(
    (_: number, i: number): IAutoMovieHumanLimbRootStrip.IJet =>
      humanLimbRootStripEdge(
        (run: number): AutoMovieVector3Tuple => row(run)[i]!,
        0,
        -HUMAN_LEG_CROTCH_ROOT_TRUNK_STEP,
      ),
  );
  const here: AutoMovieVector3Tuple[] = jets.map(
    (j: IAutoMovieHumanLimbRootStrip.IJet): AutoMovieVector3Tuple => j.point,
  );
  const rates: AutoMovieVector3Tuple[] = jets.map(
    (j: IAutoMovieHumanLimbRootStrip.IJet): AutoMovieVector3Tuple => [
      -j.first[0],
      -j.first[1],
      -j.first[2],
    ],
  );
  const seconds: AutoMovieVector3Tuple[] = jets.map(
    (j: IAutoMovieHumanLimbRootStrip.IJet): AutoMovieVector3Tuple => j.second,
  );

  // Front pinch first: the front pinch stands ahead of the rear one.
  const forward: boolean = here[0]![0] >= here[here.length - 1]![0];
  function order<T>(list: T[]): T[] {
    return forward ? list : [...list].reverse();
  }
  const arc: AutoMovieVector3Tuple[] = order(here);
  let perimeter: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.sub(arc[0]!, arc[arc.length - 1]!),
  );
  for (let i: number = 1; i < arc.length; i++)
    perimeter += AutoMovieEngineSolidVector.norm(
      AutoMovieEngineSolidVector.sub(arc[i]!, arc[i - 1]!),
    );
  const root: IAutoMovieHumanLegCrotchRoot.IRoot = {
    arc,
    rates: order(rates),
    seconds: order(seconds),
    y,
    centre,
    ring: { points: [], normals: [], rates: [], seconds: [], edges: [] },
    corner: (HUMAN_LEG_CROTCH_ROOT_CORNER * perimeter) / HUMAN_LEG_SAMPLING_ORDER,
  };
  root.ring = humanLegCrotchFilletOf(root);
  return root;
}
