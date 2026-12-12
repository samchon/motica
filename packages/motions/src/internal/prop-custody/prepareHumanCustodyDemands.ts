import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPutDownPlacement,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { preparePutDownRestingDemand } from "../put-down/preparePutDownRestingDemand";
import { readPutDownSocketTarget } from "../put-down/preparePutDownSocketTarget";
import { putDownTargetTrack } from "../put-down/putDownTargetTrack";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";

/**
 * Resolve the placement geometry at the earlier action's entry. The grasp
 * search then supplies only its particular hold and posture.
 */
export function prepareHumanCustodyDemands(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "prop" | "offset">,
  params: IAutoMovieMotionHumanPutDownPlacement,
): IAutoMovieMotionHumanActionContext.Demands | undefined {
  if (params.type === "world") return preparePutDownRestingDemand(context, params);
  const onto: typeof params.onto = params.onto;
  const via: string | undefined = onto?.via;
  if (onto === undefined || via === undefined) return undefined;
  // Only actual placement reports an unavailable future mount.
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, onto.prop);
  if (!bound.success) return undefined;
  const track: ReturnType<typeof putDownTargetTrack> = putDownTargetTrack(context, bound.value);
  if (!track.success || track.value !== undefined) return undefined;
  const seated: ReturnType<typeof readPutDownSocketTarget> = readPutDownSocketTarget(
    { ...context, params },
    onto,
  );
  // The future placement reports its own socket findings at entry. An
  // unavailable future socket supplies no hypothetical grip constraint now.
  if (!seated.success) return undefined;
  const destination: IAutoMovieRigidTransform = seated.value;
  return (grip) => {
    const admitted: ReturnType<typeof grip.tool> = grip.tool({
      tip: via,
    });
    if (!admitted.success) return [];
    const tool: IAutoMovieMotionHumanStrikingHeld.ITool = admitted.value;
    const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareParent(
      tool.held!.frame,
    )(destination);
    return [
      {
        posture: grip.posture,
        tool,
        frame: { point: frame.position, rotation: frame.rotation },
        back: 0,
        bound: STRIKING_ROLL_LIMITS.MISS,
      },
    ];
  };
}
