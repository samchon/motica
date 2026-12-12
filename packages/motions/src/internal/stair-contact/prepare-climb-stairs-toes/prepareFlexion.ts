import { walkLegDorsal } from "../../locomotion/walkLegDorsal";
import type { IClimbStairsRockerFoot } from "../IClimbStairsRockerFoot";
import type { RockedFlexion } from "./RockedFlexion";

export function prepareFlexion(rocker: IClimbStairsRockerFoot): RockedFlexion {
  return (foot, hip, load): number => {
    const share: number = foot.rocker ?? 1;
    if (share === 0) return 0;
    return share * (foot.print === undefined
      ? rocker.swinging(foot.placement)
      : rocker.prints[foot.print]!)(hip, walkLegDorsal(load)).flexion;
  };
}
