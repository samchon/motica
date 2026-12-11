import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanStrikingRecord,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanWeaponModifiers } from "./admitHumanWeaponModifiers";

const STRIKE_RECORD: IAutoMovieMotionHumanStrikingRecord.IRecord = {
  limb: "rightHand",
  offset: { x: 0, y: 0, z: 0 },
  planned: { x: 0, y: 1.4, z: 0.6 },
  reached: { x: 0, y: 1.4, z: 0.6 },
  status: "reached",
  stop: (_t: number): number | undefined => undefined,
};

function weapon(
  id: string,
  extra: Partial<IAutoMovieMotionHumanPreparedWeapon> = {},
): IAutoMovieMotionHumanPreparedWeapon {
  return {
    id,
    bone: "rightHand",
    tip: { x: 0, y: 0, z: 0.1 },
    tail: { x: 0, y: 0, z: 0 },
    radius: 0.04,
    start: 0.1,
    end: 0.4,
    speed: 6,
    ...extra,
  };
}

describe("admitHumanWeaponModifiers", (): void => {
  test("admits weapons whose ridden modifiers exist and at most one carries a strike record", (): void => {
    assert.equal(admitHumanWeaponModifiers(
        [
          prepareHumanPart({
            weapons: [
              weapon("jab", {
                rides: ["recoil"],
                record: (): IAutoMovieMotionHumanStrikingRecord.IRecord =>
                  STRIKE_RECORD,
              }),
            ],
          }),
          prepareHumanPart({
            weapons: [weapon("guard", { rides: ["sway", "recoil"] })],
          }),
        ],
        ["recoil", "sway"],
      ), undefined);
  });

  test("refuses a weapon riding an undeclared modifier with its part axis and declared alternatives", (): void => {
    assert.partialDeepStrictEqual(admitHumanWeaponModifiers(
          [
            prepareHumanPart({ weapons: [weapon("lead", { rides: ["recoil"] })] }),
            prepareHumanPart({
              weapons: [
                weapon("hook", { rides: ["recoil"] }),
                weapon("cross", { rides: ["recoil", "ghost"] }),
              ],
            }),
          ],
          ["recoil", "sway"],
        )?.finding, {
        kind: "parameter",
        axis: "parts[0].weapons[1].rides",
        value: "ghost",
        feasible: { kind: "alternatives", values: ["recoil", "sway"] },
      },
    );
  });

  test("refuses two weapons carrying strike records across base and parts", (): void => {
    assert.partialDeepStrictEqual(admitHumanWeaponModifiers(
          [
            prepareHumanPart({
              weapons: [
                weapon("a", {
                  record: (): IAutoMovieMotionHumanStrikingRecord.IRecord =>
                    STRIKE_RECORD,
                }),
              ],
            }),
            prepareHumanPart({
              weapons: [
                weapon("b", {
                  record: (): IAutoMovieMotionHumanStrikingRecord.IRecord =>
                    STRIKE_RECORD,
                }),
              ],
            }),
          ],
          [],
        )?.finding, {
        kind: "affordance",
        axis: "weapons",
        value: 2,
      },
    );
  });
});
