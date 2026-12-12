import type { IWheelServiceDimensions } from "./IWheelServiceDimensions";

/** Matched stock geometry for staging a wheel change, in metres. */
export const WHEEL_SERVICE_SIZE: IWheelServiceDimensions = {
  radius: 0.32,
  width: 0.19,
  shoulder: 0.018,
  rimRadius: 0.205,
  boreRadius: 0.07,
  pilotRadius: 0.065,
  pilotLength: 0.045,
  carrierBack: -0.2,
  carrierFront: -0.055,
  carrierDrop: 0.1,
  fastenerRadius: 0.024,
  fastenerStem: 0.011,
  fastenerHead: 0.023,
  socketClearance: 0.001,
  socketOuterRadius: 0.033,
  jackRise: 0.08,
};
