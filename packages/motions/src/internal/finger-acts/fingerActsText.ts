import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanFingerActs } from "../../handling/AutoMovieMotionHumanFingerActs";
import { SIDES } from "../reference-frames/SIDES";
import type { IStroke } from "./IStroke";
import { prepareHeldText } from "./prepareHeldText";
import { recoveredCuts } from "./recoveredCuts";
import { thumbKeys } from "./thumbKeys";

/**
 * Text with both thumbs on a stationary touchscreen.
 */
export function fingerActsText(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IText>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { taps, settle, held }: AutoMovieMotionHumanFingerActs.IText =
    context.params;
  const strokes: readonly IStroke[] = taps.map(
    (tap: AutoMovieMotionHumanFingerActs.IThumbTap, i: number): IStroke => ({
      ...tap,
      landed: `tap${i + 1}`,
      released: `tap${i + 1}Released`,
      lifted: `tap${i + 1}Lifted`,
      approaching: `tap${i + 1}Approach`,
    }),
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: strokes.flatMap(
        (stroke: IStroke, i: number): IAutoMovieMotionHumanPhases.IPhase[] => [
          {
            name: stroke.approaching,
            length: stroke.approach,
            fixed: true,
            event: false,
          },
          { name: stroke.landed, length: stroke.dwell, fixed: true },
          { name: stroke.released, length: stroke.lift, fixed: true },
          {
            name: stroke.lifted,
            length: i === strokes.length - 1 ? settle : 0,
            fixed: true,
          },
        ],
      ),
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const last: IStroke = strokes.at(-1)!;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: held === undefined
      ? SIDES.map((side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome =>
          AutoMovieMotionHumanHand.sequence(context, {
            phases,
            side,
            keys: thumbKeys(strokes, side),
            back: "end",
          }),
        )
      : prepareHeldText(context, held, phases, strokes),
    family: "text",
    decisive: last.landed,
    interrupts: recoveredCuts(last.lifted),
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared, warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
