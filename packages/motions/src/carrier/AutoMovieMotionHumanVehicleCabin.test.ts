import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionFrameTargetSite } from "@automovie/interface";
import {
  AutoMovieMotionHumanVehicleCabin,
} from "../index";

import { vehicleAdmissionContext } from "../internal/test/motions/fixtures/vehicleAdmissionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

const base: AutoMovieMotionHumanVehicleCabin.ICabin = {
  seat: { site: site("seat") },
  feet: { left: site("left-pedal"), right: site("right-pedal") },
  primaryHand: "right",
  approach: 0.75,
  scan: 0.75,
  stroke: 0.5,
  recover: 0.75,
};
const drive: AutoMovieMotionHumanVehicleCabin.IDrive = {
  ...base,
  wheel: site("wheel"),
  mirror: site("mirror"),
  selector: { target: site("selector"), angle: 4 },
};
const pilot: AutoMovieMotionHumanVehicleCabin.IPilot = {
  ...base,
  yoke: site("yoke"),
  instrument: site("instrument"),
  throttle: { target: site("throttle"), angle: 4 },
};

function site(name: string): IAutoMovieMotionFrameTargetSite {
  return { type: "site", entity: "cabin", site: name };
}

test("names the occupied primary or operating hand according to its role", () => {
  const primary = readMotionFinding(
    AutoMovieMotionHumanVehicleCabin.drive(
      vehicleAdmissionContext(drive, { right: "map" }),
    ),
  );
  assert.deepEqual([primary?.kind, primary?.axis, primary?.value], ["affordance", "primaryHand", "map"]);
  const lever = readMotionFinding(
    AutoMovieMotionHumanVehicleCabin.pilot(
      vehicleAdmissionContext({ ...pilot, primaryHand: "left" }, { right: "clipboard" }),
    ),
  );
  assert.deepEqual([lever?.kind, lever?.axis, lever?.value], ["affordance", "lever", "clipboard"]);
});

test("checks each named cabin phase duration before looking up the controls", () => {
  for (const phase of ["approach", "scan", "stroke", "recover"] as const) {
    const refused = AutoMovieMotionHumanVehicleCabin.drive(
        vehicleAdmissionContext({ ...drive, [phase]: 0 }),
    );
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    const finding = refused.errors[0];
    assert.deepEqual([finding?.kind, finding?.axis, finding?.value], ["parameter", phase, 0]);
  }
});
