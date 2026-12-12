import type { IContext } from "../human-arm-trajectory-model/IContext";
import { prepareHumanLinkCertificateCertify } from "../../limb-chain-placement/prepareHumanLinkCertificateCertify";
import type { HumanArmTrajectoryBox } from "../clearance/HumanArmTrajectoryBox";

/**
 * What a waypoint fixes of one cluster's part: its audit offset, whether it is
 * left unread against each of the arm's shapes, and its own shapes.
 */
export interface IClusterPart {
  part: number;
  offset: number;
  bounds: HumanArmTrajectoryBox;
  certify: ReturnType<typeof prepareHumanLinkCertificateCertify>;
  related: readonly boolean[];
  shapes: readonly ReturnType<IContext["fixedSolid"]>[];
}
