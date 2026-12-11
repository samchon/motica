import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareSwungArms } from "../../carrier-support/prepareSwungArms";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { admitBoardContacts } from "../../surface-board/admitBoardContacts";
import { prepareSurfaceBoardRide } from "../../surface-board/prepareSurfaceBoardRide";

/** Carry an admitted stance on the moving deck, swinging only the free arms. */
export function humanSurfaceBoardRide(
  context: Parameters<typeof prepareSurfaceBoardRide>[0],
  board: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
  const contacts: ReturnType<typeof admitBoardContacts> = admitBoardContacts(context, board, sides);
  if (!contacts.success) return contacts;
  return readHumanValidation(context, (): IAutoMovieMotionHumanActionPlan =>
    prepareSwungArms(prepareSurfaceBoardRide(context, board, sides), context.body),
  );
}
