import type { IAutoMovieMotionTarget } from "@automovie/interface";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, at, counter, object, person, scene, sheathed }: typeof SceneBuild =
  SceneBuild;

/** A fencing advance and retreat, metres: under the stage footwork's cap of 0.23 of the stature, as the sabre bout plays it. */
const STEP: number = 0.35;

/** The combat scenes of the lexicon's blade, stage-fight and firearm families. */
export const SCENES_FIGHT: readonly IScene[] = [
  scene(
    {
      id: "longsword-duel",
      title: "Longsword duel",
      summary:
        "Two fencers draw their longswords from the hip and fight in the German school: guards from the roof and in plough, an advance and a lunge met by a parry at its instant, a wind met in a bind, a feint and a riposte, the guard in ox and a retreat, a void step back and the fool.",
      setting: "combat",
      roles: { red: "fencer", blu: "fencer" },
      needs: [],
      view: "side",
      skill: "novice",
      featured: 7,
    },
    "duel",
    [
      person("red", "m1", 0, 0, 0, [
        act("pickUp", {
          prop: "swordR",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "swordR" }),
        act("fencingGuard", { blade: "swordR", guard: "shoulder" }),
        act("stageBladeFootwork", { style: "fencing", direction: "forward", distance: STEP }),
        act(
          "lunge",
          {
            blade: "swordR",
            target: at("blu", "chestLeft"),
            outcome: "parried",
          },
          { anchor: "lunge" },
        ),
        act(
          "wind",
          {
            blade: "swordR",
            target: at("blu", "chestRight"),
            outcome: "parried",
          },
          { anchor: "wind" },
        ),
        act("fencingGuard", { blade: "swordR", guard: "ox", duration: 1 }),
        act("stageBladeFootwork", { style: "fencing", direction: "back", distance: STEP }),
      ]),
      person("blu", "m2", 0, 2.2, 180, [
        act("pickUp", {
          prop: "swordB",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "swordB" }),
        act("fencingGuard", { blade: "swordB", guard: "middle" }),
        act(
          "parry",
          { blade: "swordB", against: "lunge" },
          { sync: { of: "lunge", align: "stroke" } },
        ),
        act(
          "bind",
          { blade: "swordB", against: "wind" },
          { sync: { of: "wind", align: "stroke" } },
        ),
        act("fencingCut", {
          blade: "swordB",
          target: at("red", "shoulderLeft"),
          advance: "lunge",
          feint: 0.5,
        }),
        act("riposte", {
          blade: "swordB",
          target: at("red", "chestRight"),
          advance: "lunge",
        }),
        act("stageBladeFootwork", { style: "fencing", direction: "back", distance: 0.3 }),
        act("fencingGuard", { blade: "swordB", guard: "low" }),
      ]),
    ],
    [
      sheathed("swordR", "longsword", "red", "left"),
      sheathed("swordB", "longsword", "blu", "left"),
    ],
  ),
  scene(
    {
      id: "bar-fight",
      title: "Bar fight",
      summary:
        "A stage fight between two brawlers: a grab and a headlock, a shove and the stumble back, a slap and the head turned by it, each reaction at its blow's contact, a mimed bat swing ducked and dodged at its instant, and a bystander who startles and dives for cover.",
      setting: "combat",
      roles: { joe: "brawler", mac: "brawler", ned: "bystander" },
      needs: [],
    },
    "bar-fight",
    [
      person("joe", "m2", 0, 0, 0, [
        act("grab", { target: at("mac", "upperArmRight") }, { anchor: "grab" }),
        act("headlock", { partner: "mac" }),
        act("shove", { target: at("mac", "sternum") }, { anchor: "shove" }),
        act("slap", { target: at("mac", "jawLeft") }, { anchor: "slap" }),
        act(
          "clubSwing",
          { target: at("mac", "shoulderLeft") },
          { anchor: "swing" },
        ),
      ]),
      person("mac", "m1", 0, 0.52, 180, [
        act(
          "grabbed",
          { target: at("joe", "palmRight") },
          { sync: { of: "grab" } },
        ),
        act(
          "shoved",
          { target: at("joe", "palmRight") },
          { sync: { of: "shove" } },
        ),
        act(
          "slapped",
          { target: at("joe", "palmRight") },
          { sync: { of: "slap" } },
        ),
        act("duck", {}, { sync: { of: "swing", offset: -0.2 } }),
        act("dodge", { length: 0.3 }),
      ]),
      person("ned", "f1", 2, 1, 270, [act("startle"), act("diveForCover")]),
    ],
  ),
  scene(
    {
      id: "standoff",
      title: "Standoff",
      summary:
        "Two gunmen face each other across a saloon: one takes a handgun off the bar, brings it to high ready, takes aim and fires one shot; the other takes his own off the far bar, holds at high ready, lays it down and surrenders.",
      setting: "combat",
      roles: { gun: "gunman", ace: "gunman" },
      needs: [],
      view: "side",
    },
    "standoff",
    [
      person("gun", "m1", 0, 0, 0, [
        act("draw", { prop: "pistol" }),
        act("present", {
          gun: "pistol",
          carriage: "highReady",
          target: at("ace", "sternum"),
        }),
        act("present", { gun: "pistol", target: at("ace", "sternum") }),
        act("fire", { gun: "pistol", target: at("ace", "sternum") }),
      ]),
      person("ace", "m2", 0, 6, 180, [
        act("draw", { prop: "pistolB" }),
        act("present", {
          gun: "pistolB",
          carriage: "highReady",
          target: at("gun", "sternum"),
          hold: 1.5,
        }),
        act("holster", {
          prop: "pistolB",
          to: { x: 0.18, y: SceneBuild.COUNTER_TOP, z: 5.7 },
        }),
        act("surrender"),
      ]),
    ],
    [
      ...counter("bar", "pistol", "createHandgun", "fullSize", 0, 0),
      object("farBar", "createTable", "counter", 0, 5.47),
      object(
        "pistolB",
        "createHandgun",
        "fullSize",
        0.18,
        5.7,
        180,
        SceneBuild.COUNTER_TOP,
      ),
    ],
  ),
  scene(
    {
      id: "firing-range",
      title: "Firing range",
      summary:
        "Three shooters each take a handgun off their bench: low ready, an aim, a shot, the support palm pressed once to the magazine well, and high ready.",
      setting: "combat",
      roles: { f1: "shooter", f2: "shooter", f3: "shooter" },
      needs: [],
      skill: "novice",
    },
    "range",
    [-2.2, 0, 2.2].map(
      (x: number, i: number): SceneBuild.Performer => {
        const gun: string = `gun${i + 1}`;
        const mark: IAutoMovieMotionTarget = {
          kind: "point",
          at: { x, y: 1.4, z: 10 },
          frame: "world",
        };
        return person(`f${i + 1}`, ["m1", "f1", "m2"][i]!, x, 0, 0, [
          act("draw", { prop: gun }),
          act("present", { gun, carriage: "lowReady", target: mark }),
          act("present", { gun, target: mark }),
          act("fire", { gun, target: mark }),
          act("touch", {
            target: { kind: "prop", subject: gun, point: "magazine" },
            kind: "press",
            hand: "left",
          }),
          act("present", { gun, carriage: "highReady", target: mark, hold: 1 }),
        ]);
      },
    ),
    [-2.2, 0, 2.2].flatMap(
      (x: number, i: number): IPlaygroundComposition.IObject[] =>
        counter(
          `bench${i + 1}`,
          `gun${i + 1}`,
          "createHandgun",
          "compact",
          x,
          0,
        ),
    ),
  ),
];
