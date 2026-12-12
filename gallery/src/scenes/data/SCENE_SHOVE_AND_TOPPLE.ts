import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import { SceneArchetype } from "../package/SceneArchetype";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, object, person, scene } = SceneBuild;

/** The authored run between city-stop marks, in metres and seconds. */
const RUN = {
  at: 1.4,
  cruise: 2,
  acceleration: 1.5,
  deceleration: 1.6,
  legs: [{ kind: "straight", length: 8 }],
} as const satisfies NonNullable<IPlaygroundComposition.IObject["trajectory"]>;
const BUS: IPlaygroundComposition.IObject = {
  ...object("bus", "createTransitBus", undefined, 4, -4), trajectory: RUN,
};

/** The existing stock aisle's floor, on which the take opens. */
const DECK: number = SceneArchetype.model(BUS).affordance("aisle").frame.translation.y;
const TRANSFER = { approach: 0.42, transfer: 0.4, settle: 0.28 };
// One straight that reaches cruise: accelerate, traverse the remaining cruise
// distance and brake. The reaction still syncs to the actual trajectory cue.
const RIDE: number = RUN.at + RUN.cruise / RUN.acceleration +
  (RUN.legs[0].length - RUN.cruise ** 2 / (2 * RUN.acceleration) -
    RUN.cruise ** 2 / (2 * RUN.deceleration)) / RUN.cruise
  - TRANSFER.approach - TRANSFER.transfer - TRANSFER.settle;
const ROTATION = { x: 0, y: 0, z: 0, w: 1 };

/** A planted passenger merely takes a small step along the bus aisle. */
function passenger(subject: string, body: string, along: number): SceneBuild.Performer {
  const foot = (x: number): IAutoMovieMotionFrameTarget => ({
    type: "offset",
    of: { type: "site", entity: "bus", site: "aisle" },
    transform: { position: { x, y: 0, z: along + 0.08 }, rotation: ROTATION },
  });
  return {
    ...person(subject, body, BUS.x, BUS.z + along, 0, [
      act("movingSupportSupportTransfer", {
        ...TRANSFER,
        onto: { left: foot(0.13), right: foot(-0.13) },
      }),
      act("ride", { carrier: "bus", duration: RIDE, sway: 0 }),
      act("perturb", {}, { sync: { of: "bus:trajectory", event: "brake", offset: 0.01 } }),
    ]),
    y: DECK,
  };
}

/** The three outdoor impulses share one stance reference and film axis. */
const PUSHES = [[1.5, 3], [4, -30], [7, 110]] as const;
const SAMPLE: number = 1 / 60;

export const SCENE_SHOVE_AND_TOPPLE: IScene = scene(
  {
    id: "shove-and-topple",
    title: "A shove that topples",
    summary: "A shove that sends a man stepping or falling by its impulse, a slip on ice, and standing passengers in a braking bus.",
    setting: "everyday",
    roles: { walker: "walker on ice", near: "front passenger", far: "rear passenger" },
    needs: [],
  },
  "shove-and-topple",
  [
    person("walker", "m1", -1, 0, 0, [
      act("stand", { hold: 0.15 }, { anchor: "ice-stance" }),
      // Cham and Redfern's level-surface recovery group: heel response opens
      // during the first third of a second. Film travel and lean are authored.
      act("slipOnIce", { side: "left", travel: 0.12, slip: 0.31, recover: 0.6, lean: 9 }),
      ...PUSHES.map(([time]) => act("perturb", {}, {
        sync: { of: "ice-stance", event: "start", offset: time + SAMPLE },
      })),
    ]),
    passenger("near", "f1", 1),
    passenger("far", "m2", -1),
  ],
  [BUS, object("ice", "createIcePatch", undefined, -1, 0, 0, 0, { width: 2.4, length: 4 })],
  [],
  PUSHES.map(([time, z]) => ({ kind: "impulse", subject: "walker", time,
    at: { type: "region", region: "sternum" }, impulse: { x: 0, y: 0, z } })),
);
