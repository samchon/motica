import type { IScene } from "../structures/IScene";
import { SceneBuild } from "./SceneBuild";
import { SceneTakes } from "./SceneTakes";

const { at }: typeof SceneBuild = SceneBuild;

const SPARRING: SceneBuild.Composition = {
  version: 1,
  seed: "sparring",
  performers: [
    {
      subject: "red",
      body: "m1",
      x: 0,
      z: 0,
      yaw: 0,
      proficiency: "trained",
      actions: [
        {
          name: "strikeGuard",
          params: { duration: 0.8, facing: at("blue", "face") },
        },
        { name: "step", params: { direction: "forward", steps: 1 } },
        {
          name: "punch",
          params: {
            technique: "straight",
            hand: "lead",
            at: at("blue", "face"),
          },
          anchor: "jab",
        },
        {
          name: "punch",
          params: {
            technique: "straight",
            hand: "rear",
            at: at("blue", "chin"),
          },
          anchor: "cross",
        },
        {
          name: "kick",
          params: {
            technique: "round",
            leg: "rear",
            at: at("blue", "ribsLeft"),
          },
          anchor: "body",
        },
        {
          name: "strikeGuard",
          params: { duration: 1.4, facing: at("blue", "face") },
          anchor: "shell",
        },
        { name: "step", params: { direction: "left", steps: 1 } },
        {
          name: "punch",
          params: {
            technique: "straight",
            hand: "lead",
            at: at("blue", "face"),
            feint: 0.5,
          },
        },
        {
          name: "kick",
          params: {
            technique: "round",
            leg: "rear",
            at: at("blue", "thighOuterLeft"),
          },
          anchor: "low",
        },
        {
          name: "punch",
          params: {
            technique: "hook",
            hand: "lead",
            at: at("blue", "jawRight"),
          },
          anchor: "hook",
        },
        {
          name: "punch",
          params: {
            technique: "uppercut",
            hand: "rear",
            at: at("blue", "chin"),
          },
          anchor: "upper",
        },
        { name: "clinch", params: { partner: "blue", hold: 0.3 } },
        {
          name: "knee",
          params: { at: at("blue", "abdomen") },
          anchor: "knee",
        },
        { name: "strikeGuard", params: { duration: 1, facing: at("blue", "face") } },
        {
          name: "pushed",
          params: { target: at("blue", "soleRight") },
          anchor: "teeped",
        },
        { name: "step", params: { direction: "back", steps: 1 } },
        { name: "step", params: { direction: "right", steps: 2 } },
        { name: "strikeGuard", params: { duration: 1, facing: at("blue", "face") } },
      ],
    },
    // Blue stands a jab's range and one guard step-in ahead of red, so red's
    // one advance brings blue's face into the jab: the striking captures'
    // range is 1.3 of the bare arm (`strikingScenarios.JAB_RANGE`, 0.78 m for
    // red's 0.597 m arm), and a step-in covers half a trained stance's 1.1 to
    // 1.2 shoulder widths (`step.stanceShare`, `HUMAN_GUARD_RANGES`), about
    // 0.22 m.
    {
      subject: "blue",
      body: "m2",
      x: 0,
      z: 1,
      yaw: 180,
      proficiency: "trained",
      actions: [
        { name: "strikeGuard", params: { duration: 1.2, facing: at("red", "face") } },
        // A defence that follows Blue's own defence opens as its strike is
        // launched, so the combination is met in time rather than late.
        { name: "defend", params: { kind: "parry", against: "jab" } },
        {
          name: "defend",
          params: { kind: "slip", against: "cross" },
          sync: { of: "cross", event: "launch" },
        },
        {
          name: "defend",
          params: { kind: "elbowBlock", against: "body" },
          sync: { of: "body", event: "launch" },
        },
        {
          name: "punch",
          params: {
            technique: "straight",
            hand: "rear",
            at: at("red", "face"),
          },
          sync: { of: "shell", event: "set", offset: 0.2, align: "impact" },
        },
        {
          name: "punch",
          params: {
            technique: "hook",
            hand: "lead",
            at: at("red", "jawRight"),
          },
          sync: { of: "shell", event: "set", offset: 0.75, align: "impact" },
        },
        { name: "step", params: { direction: "right", steps: 1 } },
        { name: "defend", params: { kind: "check", against: "low" } },
        {
          name: "defend",
          params: { kind: "roll", against: "hook" },
          sync: { of: "hook", event: "launch" },
        },
        {
          name: "defend",
          params: { kind: "cover", against: "upper" },
          sync: { of: "upper", event: "launch" },
        },
        {
          name: "defend",
          params: { kind: "check", against: "knee" },
          sync: { of: "knee", event: "launch" },
        },
        { name: "step", params: { direction: "back", steps: 1 } },
        {
          name: "kick",
          params: {
            technique: "push",
            leg: "lead",
            at: at("red", "abdomen"),
          },
          sync: { of: "teeped", event: "start", align: "impact" },
        },
        { name: "step", params: { direction: "left", steps: 2 } },
        { name: "strikeGuard", params: { duration: 1, facing: at("red", "face") } },
      ],
    },
  ],
  mutuals: [],
};

const DOJO: SceneBuild.Composition = {
  version: 1,
  seed: "dojo",
  performers: [
    {
      subject: "sensei",
      body: "m2",
      x: 0,
      z: 2.2,
      yaw: 180,
      proficiency: "elite",
      actions: lesson(),
    },
    {
      subject: "student",
      body: "f1",
      x: -0.9,
      z: 0,
      yaw: 0,
      proficiency: "amateur",
      actions: lesson(),
    },
    {
      subject: "beginner",
      body: "m1",
      x: 0.9,
      z: 0,
      yaw: 0,
      proficiency: "novice",
      actions: lesson(),
    },
  ],
  mutuals: [],
};

/**
 * One class as the teacher and each student run it together: the bow in,
 * the horse stance, three straight punches, the tai chi push and the bow
 * out. The push runs at 2.1 times its natural rate, which keeps it slow
 * (about six seconds) and lets the class end with the bow.
 */
function lesson(): SceneBuild.Action[] {
  return [
    { name: "gesture", params: { kind: "bow" } },
    { name: "martialArt", params: { kind: "horseStance", hold: 1 } },
    { name: "martialArt", params: { kind: "chokuZuki", count: 3 } },
    {
      name: "martialArt",
      params: { kind: "taiChiPush", manner: { pace: 2.1 } },
    },
    { name: "gesture", params: { kind: "bow" } },
  ];
}

/** The combat scenes master's vocabulary plays. */
export const SCENES_COMBAT: readonly IScene[] = [
  {
    id: "sparring",
    title: "Sparring",
    summary:
      "Two kickboxers trade punches and kicks with parries, checks and counters, then circle off.",
    setting: "combat",
    cast: [
      { subject: "red", role: "kickboxer" },
      { subject: "blue", role: "kickboxer" },
    ],
    composition: SPARRING,
    takes: SceneTakes.of(SPARRING),
    camera: { view: "side" },
    needs: [],
    featured: 2,
  },
  {
    id: "dojo",
    title: "Dojo",
    summary:
      "A teacher and two students bow in, hold a horse stance, punch, push and bow out.",
    setting: "combat",
    cast: [
      { subject: "sensei", role: "teacher" },
      { subject: "student", role: "student" },
      { subject: "beginner", role: "beginner" },
    ],
    composition: DOJO,
    takes: SceneTakes.of(DOJO, "elite"),
    camera: { view: "three-quarter" },
    needs: [],
  },
];
