import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import type { IHumanBoardSites } from "./IHumanBoardSites";
import { prepareHumanBoardSites } from "./prepareHumanBoardSites";
import { readHumanFrameProp } from "./readHumanFrameProp";

/** Read the board edge lower than its opposite within the authored snow tolerance. */
export function prepareReferenceBoardEdge(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "prop">,
  props: IAutoMovieMotionHumanFrame.IBoardEdgeProps,
): (query: IAutoMovieMotionHumanFrame.IBoardEdgeQuery) => boolean {
  const bind: () => ReturnType<typeof prepareHumanBoardSites> = prepareFirstHumanBinding((): ReturnType<typeof prepareHumanBoardSites> => {
    const board: IAutoMovieMotionHumanPropReader | undefined =
      readHumanFrameProp(context, props.board);
    const other: IAutoMovieMotionHumanFrame.IBoardEdgeProps["edge"] =
      props.edge === "leftEdge" ? "rightEdge" : "leftEdge";
    return board === undefined
      ? undefined
      : prepareHumanBoardSites(board, props.edge, other);
  });
  return (query: IAutoMovieMotionHumanFrame.IBoardEdgeQuery): boolean => {
    const edges: ReturnType<NonNullable<ReturnType<typeof bind>>> | undefined = bind()?.(context.offset + query.time);
    if (!edges?.success) return false;
    const { first: biting, second: free }: IHumanBoardSites = edges.value;
    return biting.position.y < free.position.y &&
      Math.abs(biting.position.y - query.snow) <= 0.02;
  };
}
