import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";
import type { SceneBuildTypes } from "./SceneBuildTypes";

const { act, at, mutual, person, scene, sheathed }: typeof SceneBuild =
  SceneBuild;

/** A fencing step's length, metres: within what an advance and a retreat accept for every site body (the smallest takes up to 0.366). */
const STEP: number = 0.35;

/**
 * A defence that follows the defender's own defence or strike, opened as its
 * strike is launched so the combination is met in time rather than late.
 *
 * @param kind The defence.
 * @param against The strike's anchor.
 * @returns The defence.
 */
function answer(
  kind: SceneBuildTypes.ActionParams<"defend">["kind"],
  against: string,
): SceneBuild.Action {
  return act(
    "defend",
    { kind, against },
    { sync: { of: against, event: "launch" } },
  );
}

/**
 * The long combat bouts: two performers trading strikes, defences and
 * footwork in one exchange after another.
 *
 * An answer names only an action composed before it, and the first
 * performer's chain is composed before the second's. So the first performer
 * leads: the second's defences answer the leader's strikes by their anchors,
 * and the second's counters are synced onto the leader's own reactions (a
 * held guard, a flinch, a step away, a fall), so each blow arrives as the
 * leader blocks or sells it. The wrestlers' exchange is the grappling
 * mutual's, whose two roles share one clock.
 */
export const SCENES_BOUTS: readonly IScene[] = [
  scene(
    {
      id: "kickboxing-round",
      title: "Kickboxing round",
      summary:
        "Two kickboxers trade combinations and counters until a head kick knocks one down.",
      setting: "combat",
      roles: { red: "kickboxer", blu: "kickboxer" },
      needs: [],
      view: "side",
    },
    "kickboxing-round",
    [
      // Both elite, opening at kicking range: Ren presses behind a feint and
      // a Dutch combination that ends in a low kick; Kai sways from the feint,
      // parries the jab, covers the cross, checks the low kick and counters;
      // Ren answers, then feints, digs the liver and ends it with a head kick.
      person(
        "red",
        "m1",
        0,
        0,
        0,
        [
          act("strikeGuard", {
            duration: 0.6,
            style: "kickboxing",
            facing: at("blu", "face"),
          }),
          act("step", { direction: "right", steps: 2 }),
          act(
            "flinch",
            { target: at("blu", "handBackLeft"), intensity: 0.3 },
            { anchor: "kr-lean" },
          ),
          act("step", { direction: "forward", steps: 3 }),
          act(
            "jab",
            { at: at("blu", "face"), feint: 0.4 },
            { anchor: "kr-feint" },
          ),
          act("jab", { at: at("blu", "face") }, { anchor: "kr-jab" }),
          act("cross", { at: at("blu", "chin") }, { anchor: "kr-cross" }),
          act("leadHook", { at: at("blu", "jawRight") }, { anchor: "kr-hook" }),
          act(
            "roundKick",
            { at: at("blu", "thighOuterLeft") },
            { anchor: "kr-low" },
          ),
          // Kai's counters land on Ren's guard and braced guard: Ren is
          // composed first, so Kai's strikes are timed to these instants.
          act(
            "strikeGuard",
            { duration: 0.6, style: "kickboxing" },
            { anchor: "kr-shell" },
          ),
          act(
            "strikeGuard",
            { duration: 1.8, style: "kickboxing" },
            { anchor: "kr-brace" },
          ),
          act(
            "rearHook",
            { at: at("blu", "jawLeft") },
            { anchor: "kr-counter" },
          ),
          act("strikeGuard", { duration: 0.8, style: "kickboxing" }),
          act(
            "flinch",
            { target: at("blu", "soleRight"), intensity: 0.9 },
            { anchor: "kr-teeped" },
          ),
          act("step", { direction: "forward", steps: 1 }),
          act(
            "jab",
            { at: at("blu", "face"), feint: 0.5 },
            { anchor: "kr-feint2" },
          ),
          act("leadHook", { at: at("blu", "liver") }, { anchor: "kr-body" }),
          act(
            "roundKick",
            { at: at("blu", "templeLeft") },
            { anchor: "kr-ko" },
          ),
          act("gestureCheer"),
        ],
        "elite",
      ),
      person(
        "blu",
        "m2",
        0,
        2.5,
        180,
        [
          act("strikeGuard", {
            duration: 0.6,
            style: "kickboxing",
            facing: at("red", "face"),
          }),
          act("step", { direction: "left", steps: 2 }),
          act(
            "jab",
            { at: at("red", "face"), accuracy: "miss" },
            { sync: { of: "kr-lean", event: "stroke", align: "impact" } },
          ),
          answer("sway", "kr-feint"),
          answer("parry", "kr-jab"),
          answer("cover", "kr-cross"),
          answer("check", "kr-low"),
          act(
            "cross",
            { at: at("red", "chin") },
            { sync: { of: "kr-shell", event: "set", align: "impact" } },
          ),
          act(
            "switchKick",
            { at: at("red", "thighOuterRight") },
            {
              sync: {
                of: "kr-brace",
                event: "start",
                offset: 1.3,
                align: "impact",
              },
            },
          ),
          answer("roll", "kr-counter"),
          act(
            "teep",
            { at: at("red", "abdomen") },
            { sync: { of: "kr-teeped", event: "start", align: "impact" } },
          ),
          answer("highBlock", "kr-feint2"),
          act(
            "flinch",
            { target: at("red", "handBackLeft"), intensity: 0.8 },
            { sync: { of: "kr-body", event: "impact" } },
          ),
          act(
            "knockdown",
            { target: at("red", "footTopRight"), hold: 2 },
            { sync: { of: "kr-ko", event: "impact" } },
          ),
        ],
        "elite",
      ),
    ],
  ),
  scene(
    {
      id: "boxing-counters",
      title: "Boxing counters",
      summary:
        "Two boxers trade combinations; most are slipped, blocked or rolled, and one cross lands.",
      setting: "combat",
      roles: { ana: "boxer", bea: "boxer" },
      needs: [],
      view: "side",
    },
    "boxing-counters",
    [
      person("ana", "f1", 0, 0, 0, [
        act("strikeGuard", {
          duration: 1,
          style: "boxing",
          facing: at("bea", "face"),
        }),
        act("step", { direction: "forward", steps: 1, guard: "boxing" }),
        act("jab", { at: at("bea", "face") }, { anchor: "ba-jab1" }),
        act("jab", { at: at("bea", "face") }, { anchor: "ba-jab2" }),
        act("cross", { at: at("bea", "chin") }, { anchor: "ba-cross" }),
        act("leadHook", { at: at("bea", "liver") }, { anchor: "ba-body" }),
        act("leadHook", { at: at("bea", "jawRight") }, { anchor: "ba-hook" }),
        act(
          "strikeGuard",
          { duration: 1.2, style: "boxing" },
          { anchor: "ba-shell" },
        ),
        act(
          "flinch",
          { target: at("bea", "handBackRight"), intensity: 0.4 },
          { anchor: "ba-lean" },
        ),
        act("cross", { at: at("bea", "chin") }, { anchor: "ba-counter" }),
        act("step", { direction: "left", steps: 1, guard: "boxing" }),
        act("jab", { at: at("bea", "abdomen") }, { anchor: "ba-jab3" }),
        act("leadUppercut", { at: at("bea", "chin") }, { anchor: "ba-up" }),
        act("rearHook", { at: at("bea", "jawLeft") }, { anchor: "ba-rhook" }),
        act(
          "strikeGuard",
          { duration: 1.4, style: "boxing" },
          { anchor: "ba-shell2" },
        ),
        act(
          "flinch",
          { target: at("bea", "handBackLeft"), intensity: 0.4 },
          { anchor: "ba-lean2" },
        ),
        act("cross", { at: at("bea", "chin") }, { anchor: "ba-fin1" }),
        act("leadHook", { at: at("bea", "jawRight") }, { anchor: "ba-fin2" }),
        act("step", { direction: "back", steps: 1, guard: "boxing" }),
        act("strikeGuard", { duration: 1.5, style: "boxing" }),
      ]),
      person("bea", "f2", 0, 1.45, 180, [
        act("strikeGuard", {
          duration: 1.4,
          style: "boxing",
          facing: at("ana", "face"),
        }),
        act("defend", { kind: "parry", against: "ba-jab1" }),
        answer("slip", "ba-jab2"),
        answer("sway", "ba-cross"),
        answer("elbowBlock", "ba-body"),
        answer("roll", "ba-hook"),
        act(
          "jab",
          { at: at("ana", "face") },
          {
            sync: {
              of: "ba-shell",
              event: "set",
              offset: 0.2,
              align: "impact",
            },
          },
        ),
        act(
          "rearHook",
          { at: at("ana", "jawLeft"), accuracy: "miss" },
          { sync: { of: "ba-lean", event: "stroke", align: "impact" } },
        ),
        act(
          "flinch",
          { target: at("ana", "handBackRight"), intensity: 0.6 },
          { sync: { of: "ba-counter", event: "impact" } },
        ),
        act("defend", { kind: "elbowBlock", against: "ba-jab3" }),
        answer("cover", "ba-up"),
        answer("roll", "ba-rhook"),
        act(
          "jab",
          { at: at("ana", "face") },
          {
            sync: {
              of: "ba-shell2",
              event: "set",
              offset: 0.1,
              align: "impact",
            },
          },
        ),
        act(
          "cross",
          { at: at("ana", "chin") },
          {
            sync: {
              of: "ba-shell2",
              event: "set",
              offset: 0.55,
              align: "impact",
            },
          },
        ),
        act(
          "leadHook",
          { at: at("ana", "jawRight"), accuracy: "miss" },
          { sync: { of: "ba-lean2", event: "stroke", align: "impact" } },
        ),
        answer("cover", "ba-fin1"),
        answer("cover", "ba-fin2"),
        act("step", { direction: "back", steps: 1, guard: "boxing" }),
        act("strikeGuard", { duration: 1.5, style: "boxing" }),
      ]),
    ],
  ),
  scene(
    {
      id: "wrestling-scramble",
      title: "Wrestling scramble",
      summary:
        "Two screen wrestlers circle and rehearse two signals, ending with a separately timed floor reaction.",
      setting: "combat",
      roles: { red: "wrestler", blue: "wrestler" },
      needs: [],
      skill: "novice",
    },
    "wrestling-scramble",
    [
      person("red", "m1", 0, -0.21, 0, [
        act("stand", { hold: 0.4, sway: 0 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("crouch", { depth: "partial", hold: 0.8 }),
        act("step", { direction: "forward", steps: 1, length: 0.2 }),
        act("step", { direction: "back", steps: 1, length: 0.2 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("step", { direction: "forward", steps: 1, length: 0.2 }),
        act("step", { direction: "back", steps: 1, length: 0.2 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("stand", { hold: 0.3, sway: 0 }),
      ]),
      person("blue", "m2", -0.46, 0.9, 165, [
        act("stand", { hold: 0.4, sway: 0 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("crouch", { depth: "partial", hold: 0.8 }),
        act("step", { direction: "back", steps: 1, length: 0.2 }),
        act("step", { direction: "forward", steps: 1, length: 0.2 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("step", { direction: "back", steps: 1, length: 0.2 }),
        act("step", { direction: "forward", steps: 1, length: 0.2 }),
        act("step", { direction: "right", steps: 1, length: 0.25 }),
        act("step", { direction: "left", steps: 1, length: 0.25 }),
        act("stand", { hold: 0.3, sway: 0 }),
      ]),
    ],
    [],
    [
      mutual({
        name: "grappling",
        cast: { initiator: "red", receiver: "blue" },
        params: { kind: "singleLeg", outcome: "denied" },
      }),
      mutual({
        name: "grappling",
        cast: { initiator: "red", receiver: "blue" },
        params: { kind: "singleLeg", outcome: "complete" },
      }),
    ],
  ),
  scene(
    {
      id: "sabre-bout",
      title: "Sabre bout",
      summary:
        "Two fencers draw sabres; one lands a counter-riposte, then void-steps away from a riposte.",
      setting: "combat",
      roles: { red: "fencer", blu: "fencer" },
      needs: [],
      view: "side",

      // The alternate cast cannot hold the flank parry at these marks.
      bodySwap: false,
    },
    "sabre-bout",
    [
      person("red", "m1", 0, 0, 0, [
        act("pickUp", {
          prop: "sabreR",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "sabreR", duration: 0.8 }),
        act("stageBladeFootwork", {
          style: "sabre",
          direction: "forward",
          distance: STEP,
        }),
        act(
          "strikeCut",
          {
            blade: "sabreR",
            target: at("blu", "crown"),
            outcome: "parried",
            advance: "step",
          },
          { anchor: "sb-head" },
        ),
        act(
          "strikeCut",
          {
            blade: "sabreR",
            target: at("blu", "ribsLeft"),
            outcome: "parried",
            advance: "step",
          },
          { anchor: "sb-flank" },
        ),
        act("enGarde", { blade: "sabreR", duration: 0.6 }),
        act(
          "parry",
          { blade: "sabreR", line: "highOutside" },
          { anchor: "sb-close" },
        ),
        act(
          "riposte",
          { blade: "sabreR", target: at("blu", "chestRight") },
          { anchor: "sb-touch" },
        ),
        act("stageBladeFootwork", {
          style: "sabre",
          direction: "back",
          distance: STEP,
        }),
        act("fencingGuard", { blade: "sabreR", guard: "ox", duration: 1 }),
        act("stageBladeFootwork", {
          style: "sabre",
          direction: "forward",
          distance: STEP,
        }),
        act("strikeCut", {
          blade: "sabreR",
          target: at("blu", "shoulderLeft"),
          feint: 0.5,
        }),
        act(
          "lunge",
          {
            blade: "sabreR",
            target: at("blu", "chestLeft"),
            outcome: "parried",
          },
          { anchor: "sb-lunge" },
        ),
        act("enGarde", { blade: "sabreR", duration: 2.4 }),
        act(
          "stageBladeFootwork",
          { style: "sabre", direction: "back", distance: 0.3 },
          { anchor: "sb-hit" },
        ),
        act("fencingGuard", { blade: "sabreR", guard: "low", duration: 1.6 }),
      ]),
      person("blu", "m2", 0, 1.55, 180, [
        act("pickUp", {
          prop: "sabreB",
          handle: "grip",
          use: SceneBuild.BLADE_USE,
        }),
        act("enGarde", { blade: "sabreB", duration: 0.8 }),
        act(
          "parry",
          { blade: "sabreB", against: "sb-head" },
          { sync: { of: "sb-head", align: "stroke" } },
        ),
        act(
          "parry",
          { blade: "sabreB", against: "sb-flank" },
          { sync: { of: "sb-flank", align: "stroke" } },
        ),
        act(
          "riposte",
          {
            blade: "sabreB",
            target: at("red", "chestRight"),
            outcome: "parried",
          },
          { sync: { of: "sb-close", event: "stroke", align: "stroke" } },
        ),
        act(
          "flinch",
          { target: at("red", "palmRight"), intensity: 0.5 },
          { sync: { of: "sb-touch" } },
        ),
        act("fencingGuard", { blade: "sabreB", guard: "high", duration: 1 }),
        act("fencingGuard", { blade: "sabreB", guard: "middle", duration: 1.2 }),
        act(
          "parry",
          { blade: "sabreB", against: "sb-lunge", hold: 0 },
          { sync: { of: "sb-lunge", align: "stroke" } },
        ),
        act(
          "riposte",
          {
            blade: "sabreB",
            target: at("red", "chestLeft"),
            advance: "step",
          },
          { sync: { of: "sb-hit", event: "start", align: "stroke" } },
        ),
        act("stageBladeFootwork", {
          style: "sabre",
          direction: "back",
          distance: STEP,
        }),
        act("enGarde", { blade: "sabreB", duration: 1.4 }),
      ]),
    ],
    [
      sheathed("sabreR", "sabre", "red", "left"),
      sheathed("sabreB", "sabre", "blu", "left"),
    ],
  ),
  scene(
    {
      id: "stage-brawl",
      title: "Stage brawl",
      summary:
        "Two brawlers trade a grab, slaps, a shove and a push kick until a hook drops one.",
      setting: "combat",
      roles: { rex: "brawler", ned: "brawler" },
      needs: [],
      view: "side",
    },
    "stage-brawl",
    [
      // Rex leads and sells: Ned's strikes are synced onto Rex's reactions.
      person("rex", "m2", 0, 0, 0, [
        act(
          "touch",
          { target: at("ned", "upperArmRight"), kind: "hold", hold: 0.4 },
          { anchor: "br-grab" },
        ),
        act(
          "touch",
          {
            target: at("ned", "cheekLeft"),
            kind: "tap",
            hand: "right",
            clear: 0.5,
          },
          { anchor: "br-slap" },
        ),
        act("stand", { hold: 0.7 }),
        act(
          "give",
          { target: at("ned", "handBackRight"), part: "trunk" },
          { anchor: "br-sold" },
        ),
        act(
          "touch",
          {
            target: at("ned", "chestLeft"),
            other: at("ned", "chestRight"),
            kind: "press",
            arms: "straight",
          },
          { anchor: "br-shove" },
        ),
        act("stand", { hold: 0.1 }),
        act(
          "rearHook",
          { at: at("ned", "jawLeft"), accuracy: "miss" },
          { anchor: "br-swing" },
        ),
        act("step", { direction: "back", steps: 1, length: 0.3 }),
        act("strikeGuard", { duration: 1, facing: at("ned", "face") }),
        act(
          "flinch",
          { target: at("ned", "soleRight"), intensity: 0.9 },
          { anchor: "br-pushed" },
        ),
        act("step", { direction: "back", steps: 1, length: 0.3 }),
        act("step", { direction: "forward", steps: 1, length: 0.3 }),
        act(
          "knockdown",
          { target: at("ned", "handBackRight") },
          { anchor: "br-drop" },
        ),
      ]),
      person("ned", "m1", 0, 0.6, 180, [
        act(
          "give",
          { target: at("rex", "palmRight"), part: "trunk", way: "toward" },
          { sync: { of: "br-grab" } },
        ),
        act("flinch", { target: at("rex", "palmRight") }),
        act(
          "give",
          { target: at("rex", "palmRight") },
          { sync: { of: "br-slap", event: "strokeStart" } },
        ),
        act(
          "touch",
          {
            target: at("rex", "cheekRight"),
            kind: "tap",
            hand: "right",
            effector: "handBack",
            clear: 0.5,
          },
          { sync: { of: "br-sold", event: "start", align: "strokeStart" } },
        ),
        act(
          "give",
          { target: at("rex", "palmRight"), part: "trunk" },
          { sync: { of: "br-shove", event: "strokeStart" } },
        ),
        act(
          "crouch",
          { depth: "partial", hold: 0.2 },
          { sync: { of: "br-swing", align: "lowest", offset: -0.1 } },
        ),
        act(
          "teep",
          { at: at("rex", "abdomen") },
          { sync: { of: "br-pushed", event: "start", align: "impact" } },
        ),
        act(
          "rearHook",
          { at: at("rex", "jawLeft") },
          { sync: { of: "br-drop", event: "start", align: "impact" } },
        ),
        act("step", { direction: "back", steps: 1, length: 0.3 }),
        act("strikeGuard", { duration: 1, facing: at("rex", "face") }),
      ]),
    ],
  ),
];
