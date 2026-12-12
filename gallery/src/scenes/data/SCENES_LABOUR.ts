import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";

const { act, at, object, person, scene, to }: typeof SceneBuild = SceneBuild;

/**
 * A work point the hands go to, world metres.
 *
 * @param x To the left of a person facing +Z.
 * @param y Height.
 * @param z Forward.
 * @returns The target.
 */
function point(x: number, y: number, z: number): SceneBuild.PointTarget {
  return {
    kind: "point",
    at: { x, y, z },
    frame: "world",
  };
}

/** Inside the stove counter's saucepan, where the cook's spoon stirs. */
const PAN: SceneBuild.PropTarget = {
  kind: "prop",
  subject: "pan",
  point: "inside",
};

/** The work scenes of the labour templates: a kitchen and a yard. */
export const SCENES_LABOUR: readonly IScene[] = [
  scene(
    {
      id: "kitchen-and-yard",
      title: "Kitchen and yard",
      summary:
        "At an inn a cook stirs, a server wipes the bar, a porter carries a guest's two cases up the yard, and a stable hand throws him an apple.",
      setting: "work",
      roles: { kat: "cook", lev: "server", mak: "porter", nel: "stable hand" },
      needs: [],
    },
    "kitchen-and-yard",
    [
      person("kat", "f1", -2, 0, 0, [
        act("pickUp", {
          prop: "spoon",
          handle: "grip",
          use: { tip: "face", line: "square" },
        }),
        act("useTool", { tool: "stir", prop: "spoon", on: PAN }),
        act("look", { target: at("lev", "face"), cue: "seen" }),
        act("gesture", { kind: "nod" }),
        act("useTool", { tool: "stir", prop: "spoon", on: PAN, count: 6 }),
        act("look", { target: at("mak", "face"), cue: "seen" }),
        act("useTool", { tool: "stir", prop: "spoon", on: PAN, count: 6 }),
      ]),
      person("lev", "m2", 0, 0.12, 0, [
        act("wipe", { on: point(0, SceneBuild.COUNTER_TOP, 0.45), count: 6 }),
        act("gesture", { kind: "touchFace" }),
        act("wipe", {
          on: point(-0.1, SceneBuild.COUNTER_TOP, 0.42),
          count: 3,
        }),
        act("gesture", { kind: "squareShoulders" }),
        act("wipe", {
          on: point(-0.2, SceneBuild.COUNTER_TOP, 0.4),
          count: 1,
        }),
      ]),
      // The porter carries the cases up the yard hanging at his sides, the
      // carry's 4 s outlasting the 3.4 m walk at a comfortable pace so they
      // hang still until he stands, and sets them down before his feet.
      person("mak", "m2", 2, -1, 0, [
        act("pickUp", { prop: "caseR", handle: "handle", hand: "right" }),
        act("pickUp", { prop: "caseL", handle: "handle", hand: "left" }),
        act(
          "walk",
          { to: to(2, 2.4) },
          {
            over: [
              act("carryHang", { left: "caseL", right: "caseR", duration: 4 }),
            ],
          },
        ),
        act("putDown", { prop: "caseR", to: { x: 1.7, y: 0, z: 2.75 } }),
        act("putDown", { prop: "caseL", to: { x: 2.3, y: 0, z: 2.75 } }),
        act("gesture", { kind: "touchFace" }),
        act("gesture", { kind: "raiseHand" }, { anchor: "ky-ready" }),
        // The right hand takes the apple 0.5 s after its release, a little
        // short of his chest: the scene's choice, which the bake checks.
        act("stageCatch", {
          partner: "ky-throw",
          ball: "apple",
          hand: "right",
          intercept: 0.5,
        }),
        act("thumbsUp", { hand: "left" }),
        act("gesture", { kind: "nod" }),
      ]),
      person("nel", "f2", 2, 6, 180, [
        act("checkWatch"),
        act("gesture", { kind: "rubHands" }),
        act("gesture", { kind: "raiseHand" }),
        act("pickUp", { prop: "apple", handle: "grip" }),
        act("stand", { hold: 1.5 }),
        // She answers the porter's raised hand once it is down, so his hand
        // is free to take the apple.
        act(
          "throwObject",
          { style: "overarm", target: at("mak", "sternum"), prop: "apple" },
          {
            anchor: "ky-throw",
            sync: { of: "ky-ready", event: "end", latency: "reaction" },
          },
        ),
        act("gesture", { kind: "wave" }),
        act("gesture", { kind: "nod" }),
      ]),
    ],
    [
      object("stove", "createTable", "counter", -2, 0.6, 180),
      object(
        "pan",
        "createCookingPot",
        "saucepan",
        -1.95,
        0.5,
        0,
        SceneBuild.COUNTER_TOP,
      ),
      // The spoon lies level on the counter by the pan, its bowl toward the
      // far side: `createSpoon` stands the spoon along +Y from the butt of its
      // handle, so it is turned a quarter turn about +X.
      {
        ...object(
          "spoon",
          "createSpoon",
          undefined,
          -2.2,
          0.34,
          0,
          SceneBuild.COUNTER_TOP,
        ),
        rotation: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
      object("bar", "createTable", "counter", 0, 0.65, 180),
      // The guest's two cases stand on end beside the porter's feet, clear
      // of them, their handles along his heading as a hanging hand holds one.
      object("caseL", "createBag", "briefcase", 2.3, -0.65, 90),
      object("caseR", "createBag", "briefcase", 1.7, -0.65, 90),
      // The stable hand's counter stands before her as `SceneBuild.counter`
      // lays one out, turned to face her, the apple near its front edge in
      // line with her right shoulder.
      object("yard-counter", "createTable", "counter", 2, 5.47, 0),
      object(
        "apple",
        "createFood",
        "apple",
        2.18,
        5.7,
        0,
        SceneBuild.COUNTER_TOP,
      ),
    ],
  ),
];
