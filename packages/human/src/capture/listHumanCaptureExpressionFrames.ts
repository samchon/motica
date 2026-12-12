import { HUMAN_CAPTURE_EXPRESSION_PRESETS } from "./HUMAN_CAPTURE_EXPRESSION_PRESETS";
import { HUMAN_CAPTURE_EXPRESSION_VIEWS } from "./HUMAN_CAPTURE_EXPRESSION_VIEWS";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import type { IHumanCaptureExpressionFrame } from "./IHumanCaptureExpressionFrame";

/**
 * The frames of the face's expression matrix (#5089) in the neutral pose: the
 * neutral face, then each undriven morph target alone at weight one, then each
 * expression preset at intensity one, each from every camera of
 * {@link HUMAN_CAPTURE_EXPRESSION_VIEWS} before the next entry.
 *
 * @param targets The model's undriven morph targets, by name.
 * @returns The frames, entry by entry, view by view.
 */
export function listHumanCaptureExpressionFrames(
  targets: readonly string[],
): IHumanCaptureExpressionFrame[] {
  const entries: Pick<IHumanCaptureExpressionFrame, "target" | "preset">[] = [
    { target: null, preset: null },
    ...targets.map((target: string) => ({ target, preset: null })),
    ...HUMAN_CAPTURE_EXPRESSION_PRESETS.map((preset) => ({
      target: null,
      preset,
    })),
  ];
  return entries.flatMap((entry) =>
    HUMAN_CAPTURE_EXPRESSION_VIEWS.map(
      (view: IHumanCaptureBodyView): IHumanCaptureExpressionFrame => ({
        ...entry,
        view,
      }),
    ),
  );
}
