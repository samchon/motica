import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";

/** Units shared by the car's catalogue figures and bands. */
export const CAR_RECIPE_UNITS: Readonly<
  Record<AutoMovieArchetypeCar.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  length: "m",
  width: "m",
  height: "m",
  wheelbase: "m",
  wheelDiameter: "m",
  seatHeight: "m",
  steeringDiameter: "m",
  steeringAngle: "degrees",
  steeringRatio: "",
  lockTurns: "",
  doorSwing: "degrees",
  pedalTravel: "m",
  bonnetSwing: "degrees",
  recline: "degrees",
  bumpTravel: "m",
  droopTravel: "m",
  bootSwing: "degrees",
  sideDoorWidth: "m",
  sideDoorHeight: "m",
  sideStep: "m",
  cargoFloor: "m",
  loadLength: "m",
  bedLength: "m",
  bedWidth: "m",
  bedDepth: "m",
  bedFloor: "m",
  frontOverhang: "m",
  mass: "kg",
};
