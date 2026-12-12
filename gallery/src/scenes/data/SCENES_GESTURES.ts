import type { IAutoMovieMotionFrameTargetSite } from "@automovie/interface";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import type { IScene } from "../structures/IScene";
import { HUSH } from "./HUSH";
import { SceneBuild } from "./SceneBuild";

const { act, at, mutual, object, person, scene, seat, to }: typeof SceneBuild =
  SceneBuild;

/** The portrait's subject at both exposure cues. */
const PORTRAIT: IAutoMovieMotionFrameTargetSite = {
  type: "site",
  entity: "gil",
  site: "face",
};

/** The actual receiving plane shared by both elbows. */
const ARM_TABLE = ArchetypeRegistry.build("createTable", { kind: "dining" }).affordance("top");

/** The everyday scenes of emblems, habits and resting poses, and of social mutual actions: hands that talk, care for the face, a photograph, sitting low without a seat, games of the hands and toasts. */
export const SCENES_GESTURES: readonly IScene[] = [
  scene(
    {
      id: "talking-hands",
      title: "Talking hands",
      summary:
        "Three friends across a room talk only in hand signs, from pleading to a wave to come over.",
      setting: "everyday",
      roles: { amy: "friend", bob: "friend", cat: "friend" },
      needs: [],
    },
    "talking-hands",
    [
      person("amy", "f1", 0, 0, 30, [
        act("palmsTogether"),
        act("crossedFingers"),
        act("blownKiss"),
        act("blownKissSend"),
        act("gesture", { kind: "raiseHand" }),
        act("thumbsUp"),
        act("okSign"),
        act("comeHere"),
      ]),
      person("bob", "m1", 1.2, 0.4, 270, [
        act("thumbsDown"),
        act("countFour"),
        act("countFive"),
        act("touch", {
          target: { kind: "self", region: "forehead" },
          effector: "palm",
          kind: "hold",
        }),
        act("dontKnow"),
        act("okSign"),
        act("victorySign"),
      ]),
      person("cat", "m2", 0.4, 1.2, 200, [
        act("shakeFist"),
        act("touch", {
          target: { kind: "self", region: "earRight" },
          other: { kind: "self", region: "earLeft" },
          effector: "palm",
          kind: "hold",
        }),
        act("touch", {
          target: { kind: "self", region: "mouth" },
          effector: "palm",
          kind: "hold",
        }),
        // Hush: a fingertip held on the lips.
        act("handToFace", HUSH),
        act("halt"),
      ]),
    ],
  ),
  scene(
    {
      id: "powder-room",
      title: "Powder room",
      summary:
        "Two guests freshen up side by side: lipstick and cream, a nose blown and eyes rubbed.",
      setting: "everyday",
      roles: { dot: "guest", eli: "guest" },
      needs: [],
    },
    "powder-room",
    [
      person("dot", "f2", -0.5, 0, 0, [
        act("applyLipstick"),
        act("gesture", { kind: "touchFace" }),
        act("look", { target: at("eli", "face"), cue: "seen" }),
        act("gesture", { kind: "shakeHead" }),
        act("applyCream"),
        act("checkWatch"),
      ]),
      person("eli", "m1", 0.5, 0, 0, [
        act("blowNose", { head: 15 }),
        act("rubEyes"),
        act("touch", {
          target: { kind: "self", region: "nape" },
          effector: "fingertips",
          kind: "scratch",
          hand: "left",
        }),
        act("look", { target: at("dot", "face"), cue: "seen" }),
        act("gesture", { kind: "shrug" }),
        act("gesture", { kind: "wave", count: 6 }),
      ]),
    ],
  ),
  scene(
    {
      id: "snapshot",
      title: "Snapshot",
      summary:
        "A tourist photographs a friend twice as she poses, then waves her over to see the shot.",
      setting: "everyday",
      roles: { fay: "photographer", gil: "subject" },
      needs: [],
    },
    "snapshot",
    [
      person("fay", "m2", 0, 0.12, 0, [
        act("pickUp", {
          prop: "camera",
          handle: "grip",
          use: { tip: "screen", line: "across", at: { region: "noseBridge" } },
        }),
        act(
          "photograph",
          { prop: "camera", target: PORTRAIT },
          { anchor: "sn-shot1" },
        ),
        // Keep the camera steady as Fay silently asks for a different pose.
        act(
          "stand",
          { hold: 2.05, sway: 0 },
          { anchor: "sn-no", over: [act("gesture", { kind: "shakeHead" })] },
        ),
        act(
          "photograph",
          { prop: "camera", target: PORTRAIT },
          { anchor: "sn-shot2" },
        ),
        act("comeHere", { hand: "left" }, { anchor: "sn-come" }),
        act("look", { target: at("gil", "face"), duration: 1 }),
      ]),
      person("gil", "f1", 0, 2.5, 180, [
        act("stand", { hold: 3 }),
        act(
          "crossedFingers",
          {},
          { sync: { of: "sn-shot1", event: "stroke", align: "strokeEnd" } },
        ),
        act("stand", { hold: 3 }),
        act(
          "gesture",
          { kind: "shrug" },
          { sync: { of: "sn-no", event: "start", offset: 0.3 } },
        ),
        act("stand", { hold: 3 }),
        act(
          "victorySign",
          {},
          { sync: { of: "sn-shot2", event: "stroke", align: "strokeEnd" } },
        ),
        act("thumbsUp"),
        act("stand", { hold: 3 }),
        act(
          "walk",
          { to: to(0.2, 1.8) },
          { sync: { of: "sn-come", event: "strokeStart" } },
        ),
        act("look", { target: at("fay", "face"), duration: 0.6 }),
      ]),
    ],
    [
      object("counter", "createTable", "counter", 0, 0.65, 180),
      object("camera", "createCamera", undefined, -0.18, 0.42, 0, 0.914),
    ],
  ),
  scene(
    {
      id: "park-rest",
      title: "Resting in the park",
      summary:
        "Three walkers stop on the grass to kneel, sit and squat; she stays and the two men walk on.",
      setting: "everyday",
      roles: { hal: "walker", ida: "walker", jon: "walker" },
      needs: [],
    },
    "park-rest",
    [
      person("hal", "m1", -1.2, -2, 0, [
        act("walk", { to: to(-1.2, 0) }),
        act("kneel", { kind: "one", hold: 2, rise: true }),
        act("selfAction", { kind: "neckRoll", count: 1 }),
        act("look", { target: at("ida", "face"), cue: "seen" }),
        act("gesture", { kind: "nod" }),
        act("walk", { to: to(-1.2, 2) }),
      ]),
      person("ida", "f1", 0, 2.6, 180, [
        act("walk", { to: to(0, 0.6) }),
        act("gesture", { kind: "wave", count: 6 }),
        act("look", { target: at("hal", "face"), cue: "seen" }),
        act("gesture", { kind: "nod" }),
        act("sitSideways"),
      ]),
      person("jon", "m2", 2.8, -1.7, 330, [
        act("walk", { to: to(1.8, 0) }),
        act("crouch", { depth: "full", heels: "up", hold: 2 }),
        act("gesture", { kind: "touchFace" }),
        act("checkWatch"),
        act("walk", { to: to(1.8, 2) }),
      ]),
    ],
  ),
  scene(
    {
      id: "schoolyard-games",
      title: "Schoolyard games",
      summary:
        "Two pairs at break, one game after the other: first one pair plays rock, paper, scissors on a shared count, then the other clasps hands for a thumb war.",
      setting: "everyday",
      roles: { kas: "player", lin: "player", mia: "player", ned: "player" },
      needs: [],
    },
    "schoolyard-games",
    [
      person("kas", "f1", -1, 0, 0, [act("stand", { hold: 0.5 })]),
      person("lin", "m1", -1, 0.8, 180, [act("stand", { hold: 0.5 })]),
      person("mia", "f2", 1, 0, 0, [act("stand", { hold: 0.5 })]),
      person("ned", "m2", 1, 0.95, 180, [act("stand", { hold: 0.5 })]),
    ],
    [],
    [
      mutual({ name: "rockPaperScissors", cast: { one: "kas", other: "lin" } }),
      mutual({ name: "thumbWrestle", cast: { one: "mia", other: "ned" } }),
    ],
  ),
  scene(
    {
      id: "toasts",
      title: "Toasts",
      summary:
        "Four friends standing in a circle raise their fists as glasses: two clink first, then all four meet at one point.",
      setting: "everyday",
      roles: { ora: "host", pia: "guest", raf: "friend", sia: "friend" },
      needs: [],
    },
    "toasts",
    [
      person("ora", "f1", 0, -0.45, 0, [act("stand", { hold: 0.5 })]),
      person("pia", "m1", 0, 0.45, 180, [act("stand", { hold: 0.5 })]),
      person("raf", "m2", -0.45, 0, 90, [act("stand", { hold: 0.5 })]),
      person("sia", "f2", 0.45, 0, 270, [act("stand", { hold: 0.5 })]),
    ],
    [],
    [
      mutual({ name: "toast", cast: { host: "ora", guest: "pia" } }),
      mutual({
        name: "toastOfFour",
        cast: { host: "ora", guest: "pia", third: "raf", fourth: "sia" },
        params: { at: { x: 0, y: 1.25, z: 0 } },
      }),
    ],
  ),
  scene(
    {
      id: "wine-toast",
      title: "Wine toast",
      summary:
        "Four friends take up wine glasses from a table; two clink first, then all four bring their glasses together over it.",
      setting: "everyday",
      roles: { val: "host", wes: "guest", xio: "friend", yeo: "friend" },
      needs: [],
    },
    "wine-toast",
    [
      // Each takes the glass by its bowl: a precision pinch on the thin stem
      // closes the thumb inside it.
      person("val", "f1", -0.35, -0.75, 0, [
        act("pickUp", { prop: "g1", handle: "body" }),
      ]),
      person("wes", "m1", 0.35, -0.75, 0, [
        act("pickUp", { prop: "g2", handle: "body" }),
      ]),
      person("xio", "m2", -0.35, 0.75, 180, [
        act("pickUp", { prop: "g3", handle: "body" }),
      ]),
      person("yeo", "f2", 0.35, 0.75, 180, [
        act("pickUp", { prop: "g4", handle: "body" }),
      ]),
    ],
    [
      object("table", "createTable", "dining", 0, 0),
      object("g1", "createDrinkware", "wineGlass", -0.45, -0.3, 0, 0.736),
      object("g2", "createDrinkware", "wineGlass", 0.25, -0.3, 0, 0.736),
      object("g3", "createDrinkware", "wineGlass", -0.25, 0.3, 180, 0.736),
      object("g4", "createDrinkware", "wineGlass", 0.45, 0.3, 180, 0.736),
    ],
    [
      mutual({
        name: "toast",
        cast: { host: "val", guest: "wes" },
        params: { glasses: { host: "g1", guest: "g2" } },
      }),
      mutual({
        name: "toastOfFour",
        cast: { host: "val", guest: "wes", third: "xio", fourth: "yeo" },
        params: {
          glasses: { host: "g1", guest: "g2", third: "g3", fourth: "g4" },
          at: { x: 0, y: 1.15, z: 0 },
        },
      }),
    ],
  ),
  scene(
    {
      id: "arm-wrestle",
      title: "Arm wrestle",
      summary:
        "A challenger and a champion size each other up, sit and arm-wrestle; the champion wins.",
      setting: "everyday",
      roles: { tad: "challenger", uri: "champion" },
      needs: [],
    },
    "arm-wrestle",
    [
      person("tad", "m1", 0, -0.45, 0, [
        act("gesture", { kind: "rubHands" }),
        act("shakeFist"),
        act("gesture", { kind: "squareShoulders" }),
        act("everydaySit", { seat: seat("chairT"), hold: 1 }),
      ]),
      person("uri", "m2", 0, 0.45, 180, [
        act("rest", { left: "crossed", right: "crossed", hold: 1.5 }),
        act("gesture", { kind: "chinLift" }),
        act("gesture", { kind: "beckon" }),
        act("everydaySit", { seat: seat("chairU"), hold: 1 }),
      ]),
    ],
    [
      object("table", "createTable", "dining", 0, 0),
      object("chairT", "createSeat", "dining", 0, -0.6, 0),
      object("chairU", "createSeat", "dining", 0, 0.6, 180),
    ],
    [
      mutual({
        name: "armWrestle",
        cast: { one: "tad", other: "uri" },
        params: {
          table: ARM_TABLE.frame.translation,
          surface: { prop: "table", point: "top" },
          winner: "other",
          pin: 30,
          sway: 6,
          timing: { approach: 1.25, ready: 0.3, struggle: 3, press: 0.6, hold: 0.5, recover: 1 },
        },
      }),
    ],
  ),
];
