import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanCustody,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { preparePutDownPlan } from "../put-down/preparePutDownPlan";
import { custodyPutDownPlan } from "./custodyPutDownPlan";

/**
 * Prepare a held prop's placement through a receptacle's opening into its
 * seat: the put-down planner's passage through the opening and the authored
 * stops, each read as its offset from the seat at the action's start.
 */
export function custodyPreparePutDownAperture(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCustody.IPutDownAperture>,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepare, IAutoMovieMotionError, null> {
  const { prop, hand = "right", onto }: IAutoMovieMotionHumanCustody.IPutDownAperture = context.params;
  const positions: Map<string, IAutoMovieVector3> = new Map();
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const site of new Set([onto.point, onto.aperture, ...(onto.approach ?? []), ...(onto.insertion ?? [])])) {
    const read: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, {
        target: { type: "site", entity: onto.prop, site },
      })(0);
    warnings.push(...(read.warnings ?? []));
    if (read.success) positions.set(site, read.value.position);
    else errors.push(...read.errors);
  }
  if (errors.length > 0) return { success: false, value: null, errors, warnings };
  const seat: IAutoMovieVector3 = positions.get(onto.point)!;
  function offset(site: string): IAutoMovieVector3 {
    return AutoMovieEngineVector3.subtract(positions.get(site)!, seat);
  }
  const staged: ReturnType<typeof preparePutDownPlan> = withContactWarnings(preparePutDownPlan(
      {
        ...context,
        params: {
          type: "socket",
          prop,
          hand,
          onto: {
            prop: onto.prop,
            point: onto.point,
            ...(onto.via === undefined ? {} : { via: onto.via }),
          },
        },
      },
      offset(onto.aperture),
      {
        approach: (onto.approach ?? []).map(offset),
        insertion: (onto.insertion ?? []).map(offset),
      },
    ), { warnings });
  if (!staged.success) return staged;
  const prepared: ReturnType<typeof custodyPutDownPlan> = custodyPutDownPlan(
    context, staged.value, hand,
  );
  return withContactWarnings(prepared, staged);
}
