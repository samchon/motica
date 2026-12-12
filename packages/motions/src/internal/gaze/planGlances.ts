import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IGlancesPlanned } from "./IGlancesPlanned";
import { admitGlanceAnchors } from "./admitGlanceAnchors";
import { planTurnGlances } from "./planTurnGlances";
import { prepareGlanceDraws } from "./prepareGlanceDraws";

/**
 * Where a person in a conversation looks: at the partner's face for seeded
 * glances, away between them, more while listening than while speaking.
 *
 * Acarturk et al. (2021, J Eye Mov Res 14(1):1, mobile eye tracking of mock job
 * interviews) measured both parties (Tables 3 and 5). Both durations are drawn
 * from exponential distributions of the study's means, its standard deviations
 * being about their means. Each aversion turns the gaze by the eyes' own share
 * of a gaze shift (`gaze.eyeShare`, under which the head stays put, Freedman
 * 2008), split evenly between aside and down on a diagonal. A turn boundary
 * starts a new glance at the partner, as speakers look up at the end of their
 * turn (Kendon 1967).
 */
export function planGlances(
  props: IAutoMovieMotionHumanLook.IGlances,
  order: "independent" | "consecutive",
): IAutoMovieResult<
  IAutoMovieMotionHumanGaze.ILayer[],
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGaze.ILayer[] | null
> {
  const anchors: ReturnType<typeof admitGlanceAnchors> =
    admitGlanceAnchors(props.turns);
  if (!anchors.success) return anchors;
  const layers: IAutoMovieMotionHumanGaze.ILayer[] = [];
  let drawn: number = 0;
  let startFloor: number = 0;
  for (const turn of props.turns) {
    const glances: ReturnType<typeof planTurnGlances> = planTurnGlances(
      props,
      turn,
      prepareGlanceDraws(props.random, props.subject, turn),
      drawn,
      startFloor,
    );
    if (!glances.success)
      return { ...glances, value: layers.length === 0 ? null : layers };
    const planned: IGlancesPlanned = glances.value;
    for (const layer of planned.layers) layers.push(layer);
    drawn = planned.drawn;
    if (order === "consecutive") startFloor = turn.end;
  }
  return { success: true, value: layers };
}
