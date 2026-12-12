import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionSlot,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import type { Links } from "./Links";
import { prepareStation } from "./prepareStation";
import type { SiteRead } from "./SiteRead";
import type { StationRead } from "./StationRead";

const STATION: IAutoMovieMotionHumanAquaticCrew.IStationIdentity = {
  performer: "a",
  seat: "seat",
  leftFoot: "footL",
  rightFoot: "footR",
  leftGrip: "gripL",
  rightGrip: "gripR",
  leftBlade: "bladeL",
  rightBlade: "bladeR",
};

const at = (y: number): IAutoMovieRigidTransform => ({
  position: { x: 0, y, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
});

/** A bind that records each request and reads each site's frame from a table. */
function recorder(frames: Record<string, IAutoMovieRigidTransform>) {
  const calls: [string, IAutoMovieAffordance["kind"], IAutoMovieMotionSlot.Role | undefined][] = [];
  const bind = (site: string, kind: IAutoMovieAffordance["kind"], role?: IAutoMovieMotionSlot.Role): SiteRead => {
    calls.push([site, kind, role]);
    return { depth: 0.2, frame: (): IAutoMovieRigidTransform => frames[site]! };
  };
  return { calls, bind };
}

describe("prepareStation", () => {
  const frames: Record<string, IAutoMovieRigidTransform> = {
    seat: at(0.3),
    footL: at(0.1),
    footR: at(0.12),
    gripL: at(0.6),
    gripR: at(0.62),
    bladeL: at(-0.05),
    bladeR: at(0.2),
  };

  test("binds each of the seven sites once, as its affordance and role, before any read", () => {
    const { calls, bind } = recorder(frames);
    const read: StationRead | null = prepareStation(STATION, bind, 0);
    assert.ok(read !== null);
    assert.deepEqual(
      [...calls].sort(([a], [b]) => a.localeCompare(b)),
      [
        ["bladeL", "surface", undefined],
        ["bladeR", "surface", undefined],
        ["footL", "surface", undefined],
        ["footR", "surface", undefined],
        ["gripL", "handle", "grip"],
        ["gripR", "handle", "grip"],
        ["seat", "seat", "seat"],
      ],
    );
    const links: Links = [];
    read(links);
    read(links);
    assert.equal(calls.length, 7);
  });

  test("passes the bound frames through and marks a blade wet only below the waterline", () => {
    const { bind } = recorder(frames);
    function atWaterline(waterline: number): IAutoMovieMotionHumanAquaticCrew.IStationFrame {
      const read: StationRead | null = prepareStation(STATION, bind, waterline);
      assert.ok(read !== null);
      return read([]);
    }
    const frame: IAutoMovieMotionHumanAquaticCrew.IStationFrame = atWaterline(0);
    assert.equal(frame.seat, frames.seat);
    assert.equal(frame.leftFoot, frames.footL);
    assert.equal(frame.rightGrip, frames.gripR);
    assert.equal(frame.leftBlade.frame, frames.bladeL);
    assert.equal(frame.leftBlade.inWater, true);
    assert.equal(frame.rightBlade.inWater, false);
    // A blade exactly on the plane is not yet in the water.
    assert.equal(atWaterline(0.2).rightBlade.inWater, false);
    assert.equal(atWaterline(0.2 + 1e-9).rightBlade.inWater, true);
  });
});
