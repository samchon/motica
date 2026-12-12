import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareSwungArms } from "../../carrier-support/prepareSwungArms";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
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
  const ride: ReturnType<typeof prepareSurfaceBoardRide> = prepareSurfaceBoardRide(context, board, sides);
  if (!ride.success) return withContactWarnings(ride, contacts);
  return withContactWarnings({ ...ride, value: prepareSwungArms(ride.value, context.body) }, contacts);
}
