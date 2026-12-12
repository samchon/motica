import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IEntered as IHumanSegmentCutEntered } from "./IEntered";
import { find } from "./find";

/**
 * The interrupt row that legalises entering an action at a second, as `row`
 * reads it, without refusing a cut outside every window. An alignment trial
 * reads it (`HumanPerformancePlace.place`): the trial only measures the time
 * to the synced instant, and the cut is checked once, where the action is
 * placed at the start the alignment settles on. Godot's state machine
 * (7c97c297, `scene/animation/animation_node_state_machine.cpp`) checks a
 * transition's switch mode only at the switch it takes
 * (`_can_transition_to_next`), and its look-ahead reads the next state's
 * remaining length in a test-only pass that applies nothing
 * (`_transition_to_next_recursive`).
 * Parameter props: The entry.
 * Returns the matching row or null when there is no match. An unknown
 * event in a window prevents reading the candidate cut.
 */
export function provisional(
  props: IHumanSegmentCutEntered,
): IAutoMovieResult<IAutoMovieMotionHumanInterruptRow | null, IAutoMovieMotionError, null> {
  const { previous, before }: IHumanSegmentCutEntered = props;
  if (previous === undefined || before === undefined) return { success: true, value: null };
  const cut: ReturnType<typeof find> = find(previous, before, props);
  return cut.success ? { ...cut, value: cut.value?.row ?? null } : cut;
}
