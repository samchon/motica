import {
  AutoMovieArchetypeBroom,
  AutoMovieArchetypeChopsticks,
  AutoMovieArchetypeFork,
  AutoMovieArchetypeMop,
  AutoMovieArchetypeScissors,
  AutoMovieArchetypeSpoon,
  AutoMovieArchetypeTableKnife,
} from "@automovie/archetypes";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanFace } from "../../everyday/AutoMovieMotionHumanFace";
import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { toolCaseContact } from "./internal/toolCaseContact";

/*
 * The utensil rows of the tool family (`AutoMovieMotionHumanUtensilTasks`),
 * each from quiet standing with its tools first taken up, the right hand's
 * from a bench beside it and the left hand's from one beside the left:
 *
 * - `tool-snip`: scissors opened and snipped shut;
 * - `tool-chopsticks`: chopsticks pinched and opened;
 * - `tool-cutlery`: a knife drawn 40 mm through food on a plate while the
 *   fork holds it;
 * - `tool-scoop`: a spoon goes through a short course and on to the mouth;
 * - `tool-jar` and `tool-bottle`: a lid and a cap turned and lifted off the
 *   vessel the left hand steadies;
 * - `tool-wrench`: a wrench thrown 40 degrees about a bolt at bench height;
 * - `tool-drill`: a drill fed 12 mm into a wall at chest height;
 * - `tool-sweep`, `tool-mop` and `tool-vacuum`: one 0.3 m floor stroke and its
 *   recovery, the vacuum with the right hand alone.
 *
 * Every case reports the standard everyday verdicts (foot slip and range of
 * motion). Each prop's path is drawn as a trail (green).
 * Parameter who: The body.
 * Parameter suffix: The case names' suffix.
 * Parameter only: Whether to build a case with this name.
 * Returns: The cases.
 */
export function toolUtensilCases(
  who: FamilyCaseKit.IBody,
  suffix: string,
  only?: (name: string) => boolean,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  const m = who.body.measure;
  const bench: number = m.shoulderHeight - m.upperArm - 0.15;
  const right: IAutoMovieVector3 = { x: -0.25, y: bench, z: 0.3 };
  const left: IAutoMovieVector3 = { x: 0.25, y: bench, z: 0.3 };
  const ahead: (x: number, y: number, z: number) => IAutoMovieMotionFrameTargetWorld = (x, y, z) => ({
    type: "world",
    transform: { position: { x, y, z }, rotation: IDENTITY },
  });
  const plate: IAutoMovieMotionFrameTargetWorld = ahead(0, bench + 0.02, 0.32);
  // The top over the steadied vessel's mouth, turned a quarter open and lifted.
  const closure: AutoMovieMotionHumanUtensilTasks.IClosureCourse = {
    side: "right",
    steady: "left",
    frame: ahead(0.02, bench + 0.12, 0.3),
    loosened: pose(0, 0, 0, yawed(-90)),
    lifted: pose(0, 0.04, 0, yawed(-90)),
    turnSeconds: 0.6,
    liftSeconds: 0.35,
  };
  const floor = (tool: string, leftGrip: string, rightGrip: string) => ({
    tool,
    frame: ahead(0, 0, 0.55),
    ready: pose(0, 0, 0, tilted(-35)),
    far: pose(0, 0, 0.3, tilted(-25)),
    recovered: pose(0, 0, 0, tilted(-35)),
    strokeSeconds: 0.7,
    recoverSeconds: 0.5,
    leftGrip,
    rightGrip,
  });
  const rows: IUtensilRow[] = [
    {
      row: "snip",
      props: [object("tool", AutoMovieArchetypeScissors.create(), right)],
      takes: [["tool", "thumbRing", "right"]],
      act: (c) =>
        c.play({
          name: "snip",
          template: AutoMovieMotionHumanUtensilTasks.snip,
          params: {
            scissors: "tool",
            side: "right",
            thumbRing: "thumbRing",
            openSeconds: 0.3,
            dwellSeconds: 0.15,
            closeSeconds: 0.35,
          },
        }),
    },
    {
      row: "chopsticks",
      props: [object("tool", AutoMovieArchetypeChopsticks.create(), right)],
      takes: [["tool", "grip", "right"]],
      act: (c) =>
        c.play({
          name: "pinchChopsticks",
          template: AutoMovieMotionHumanUtensilTasks.pinchChopsticks,
          params: {
            chopsticks: "tool",
            side: "right",
            indexSite: "pinch",
            pinchSeconds: 0.3,
            dwellSeconds: 0.3,
            openSeconds: 0.4,
          },
        }),
    },
    {
      row: "cutlery",
      props: [
        object("tool", requireArchetypeFixture(AutoMovieArchetypeTableKnife.create()), right),
        object("steady", requireArchetypeFixture(AutoMovieArchetypeFork.create()), left),
      ],
      takes: [
        ["steady", "grip", "left"],
        ["tool", "grip", "right"],
      ],
      act: (c) =>
        c.play({
          name: "cutWithKnifeAndFork",
          template: AutoMovieMotionHumanUtensilTasks.cutWithKnifeAndFork,
          params: {
            knife: "tool",
            knifeSide: "right",
            blade: "face",
            fork: "steady",
            forkSide: "left",
            course: plate,
            path: {
              type: "polyline",
              points: [
                { x: -0.03, y: 0, z: 0 },
                { x: -0.03, y: -0.01, z: 0.04 },
              ],
            },
            seconds: 0.8,
          },
        }),
    },
    {
      row: "scoop",
      props: [object("tool", requireArchetypeFixture(AutoMovieArchetypeSpoon.create()), right)],
      takes: [],
      act: (c) =>
        c.play({
          name: "pickUp",
          template: AutoMovieMotionHumanHandling.pickUp,
          params: { prop: "tool", handle: "grip", hand: "right", lift: 0 },
        }).play({
          name: "scoop",
          template: AutoMovieMotionHumanUtensilTasks.scoop,
          params: {
            spoon: "tool",
            side: "right",
            frame: ahead(right.x, right.y, right.z),
            ready: pose(0, 0, 0, IDENTITY),
            loaded: pose(0, 0, 0.03, tilted(12)),
            lifted: pose(0, 0.08, 0.03, tilted(12)),
            scoopSeconds: 0.5,
            liftSeconds: 0.4,
          },
        }).play({
          name: "handToFace",
          template: AutoMovieMotionHumanFace.handToFace,
          params: { kind: "eat", hand: "right", prop: "tool" },
        }),
    },
    {
      row: "jar",
      props: [
        vessel("steady", 0.11, 0.045, left),
        vessel("tool", 0.02, 0.05, right),
      ],
      takes: [
        ["steady", "grip", "left"],
        ["tool", "grip", "right"],
      ],
      act: (c) =>
        c.play({
          name: "openJar",
          template: AutoMovieMotionHumanUtensilTasks.openJar,
          params: { ...closure, jar: "steady", lid: "tool" },
        }),
    },
    {
      row: "bottle",
      props: [
        vessel("steady", 0.22, 0.035, left),
        vessel("tool", 0.02, 0.015, right),
      ],
      takes: [
        ["steady", "grip", "left"],
        ["tool", "grip", "right"],
      ],
      act: (c) =>
        c.play({
          name: "openBottle",
          template: AutoMovieMotionHumanUtensilTasks.openBottle,
          params: { ...closure, bottle: "steady", cap: "tool" },
        }),
    },
    {
      row: "wrench",
      props: [vessel("tool", 0.2, 0.012, right)],
      takes: [["tool", "grip", "right"]],
      act: (c) =>
        c.play({
          name: "wrenchTurn",
          template: AutoMovieMotionHumanUtensilTasks.wrenchTurn,
          params: {
            wrench: "tool",
            side: "right",
            frame: ahead(-0.15, bench, 0.4),
            via: pose(0, 0, 0, yawed(20)),
            turned: pose(0, 0, 0, yawed(40)),
            firstSeconds: 0.4,
            finishSeconds: 0.35,
          },
        }),
    },
    {
      row: "drill",
      props: [drill("tool", right)],
      takes: [["tool", "grip", "right"]],
      act: (c) =>
        c.play({
          name: "drill",
          template: AutoMovieMotionHumanUtensilTasks.drill,
          params: {
            drill: "tool",
            side: "right",
            trigger: "triggerPad",
            bit: "tip",
            work: ahead(-0.2, m.chestHeight, 0.55),
            ready: { x: 0, y: 0, z: -0.01 },
            depth: { x: 0, y: 0, z: 0.012 },
            squeezeSeconds: 0.3,
            feedSeconds: 0.6,
            withdrawSeconds: 0.4,
            releaseSeconds: 0.2,
          },
        }),
    },
    {
      row: "sweep",
      props: [
        object("tool", requireArchetypeFixture(AutoMovieArchetypeBroom.create()), { x: 0, y: 0, z: 0.4 }),
      ],
      takes: [
        ["tool", "shaft", "left"],
        ["tool", "shaft", "right"],
      ],
      act: (c) =>
        c.play({
          name: "sweep",
          template: AutoMovieMotionHumanUtensilTasks.sweep,
          params: floor("tool", "shaft", "shaft"),
        }),
    },
    {
      row: "mop",
      props: [
        object("tool", requireArchetypeFixture(AutoMovieArchetypeMop.create()), { x: 0, y: 0, z: 0.4 }),
      ],
      takes: [
        ["tool", "upperGrip", "left"],
        ["tool", "lowerGrip", "right"],
      ],
      act: (c) =>
        c.play({
          name: "mop",
          template: AutoMovieMotionHumanUtensilTasks.mop,
          params: floor("tool", "upperGrip", "lowerGrip"),
        }),
    },
    {
      row: "vacuum",
      props: [
        object("tool", requireArchetypeFixture(AutoMovieArchetypeMop.create()), { x: 0, y: 0, z: 0.4 }),
      ],
      takes: [["tool", "upperGrip", "right"]],
      act: (c) =>
        c.play({
          name: "vacuum",
          template: AutoMovieMotionHumanUtensilTasks.vacuum,
          params: {
            ...floor("tool", "upperGrip", "upperGrip"),
            side: "right",
            grip: "upperGrip",
          },
        }),
    },
  ];
  for (const { row, props, takes, act } of rows) {
    const name: string = `tool-${row}${suffix}`;
    if (only?.(name) === false) continue;
    const performance: IAutoMovieMotionHumanPerformance.IView | null = FamilyCaseKit.attempt(out, name, () => {
      let chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a").play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.3 },
      });
      for (const [prop, handle, hand] of takes)
        chain = chain.play({
          name: "pickUp",
          template: AutoMovieMotionHumanHandling.pickUp,
          params: { prop, handle, hand },
        });
      return FamilyCaseKit.perform("tool", [{ subject: "a", body: who.body }], act(chain).node, props);
    });
    if (performance === null) continue;
    const trails: IMotionCaptureCase["trails"] = props.map((p: IAutoMovieMotionHumanProp) => {
      const frameOf = performance.prop(p.subject);
      const points: IAutoMovieVector3[] = [];
      for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 24) points.push(frameOf(t).position);
      return { color: 0x40a040, points };
    });
    out.push({
      name,
      times: FamilyCaseKit.times(performance, 0.25, []),
      performers: [FamilyCaseKit.figure(performance, who.man)],
      trails,
      verdicts: everydayVerdicts.standard(performance, "a", who.body),
    });
  }
  return out;
}

/*
 * One utensil row: its name, its props, the take-ups before it as prop,
 * handle and hand, and its action appended to the chain.
 */
interface IUtensilRow {
  row: string;
  props: IAutoMovieMotionHumanProp[];
  takes: [string, string, "left" | "right"][];
  act: (chain: AutoMovieMotionHumanChain) => AutoMovieMotionHumanChain;
}

const IDENTITY: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();

/* A turn about +Y, degrees. */
function yawed(degrees: number): IAutoMovieQuaternion {
  return AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
    degrees,
  );
}

/* A turn about +X, degrees: negative tips an upright tool's top back. */
function tilted(degrees: number): IAutoMovieQuaternion {
  return AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
    degrees,
  );
}

/* A rigid pose at authored coordinates, metres. */
function pose(x: number, y: number, z: number, rotation: IAutoMovieQuaternion): IAutoMovieRigidTransform {
  return { position: { x, y, z }, rotation };
}

/* An archetype placed where it lies. */
function object(
  subject: string,
  model: Parameters<typeof AutoMovieMotionHumanObject.prop>[1],
  at: IAutoMovieVector3,
): IAutoMovieMotionHumanProp {
  return AutoMovieMotionHumanObject.prop(subject, model, { at, yaw: 0 });
}

/*
 * An upright cylinder-like prop, `height` tall and `radius` round, gripped
 * round its middle from its right side (-X), its `base` at its root and its
 * `top` at its top.
 */
function vessel(subject: string, height: number, radius: number, at: IAutoMovieVector3): IAutoMovieMotionHumanProp {
  const x: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  return {
    subject,
    frame: { position: at, rotation: IDENTITY },
    points: {},
    shapes: [
      {
        id: "body",
        material: "wood",
        transform: pose(0, height / 2, 0, IDENTITY),
        kind: "capsule",
        radius,
        halfLength: Math.max(0, height / 2 - radius),
      },
    ],
    affordances: [
      toolCaseContact(
        "base",
        "surface",
        { x: 0, y: 0, z: 0 },
        { x: 0, y: -1, z: 0 },
        x,
      ),
      toolCaseContact("top", "surface", { x: 0, y: height, z: 0 }, y, x),
      toolCaseContact(
        "grip",
        "handle",
        { x: -radius, y: height / 2, z: 0 },
        { x: -1, y: 0, z: 0 },
        y,
        {
          grip: "power",
          aperture: 2 * radius,
          length: Math.min(0.1, height),
        },
      ),
    ],
  };
}

/*
 * A pistol drill: a 0.12 m grip up its +Y, its bit along +Z from the grip's
 * top, a trigger slider 2 mm deep under the index finger.
 */
function drill(subject: string, at: IAutoMovieVector3): IAutoMovieMotionHumanProp {
  const x: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const z: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  return {
    subject,
    frame: { position: at, rotation: IDENTITY },
    points: { tip: { point: { x: 0, y: 0.13, z: 0.2 }, normal: z } },
    shapes: [
      {
        id: "grip",
        material: "wood",
        transform: pose(0, 0.06, 0, IDENTITY),
        kind: "capsule",
        radius: 0.02,
        halfLength: 0.04,
      },
      {
        id: "body",
        material: "wood",
        transform: pose(
          0,
          0.13,
          0.06,
          AutoMovieEngineQuaternion.prepareAxisAngle(x)(90),
        ),
        kind: "capsule",
        radius: 0.03,
        halfLength: 0.08,
      },
    ],
    affordances: [
      toolCaseContact(
        "grip",
        "handle",
        { x: 0, y: 0.06, z: -0.02 },
        { x: 0, y: 0, z: -1 },
        y,
        {
          grip: "power",
          aperture: 0.04,
          length: 0.1,
        },
      ),
      toolCaseContact("tip", "socket", { x: 0, y: 0.13, z: 0.2 }, z, x),
      toolCaseContact(
        "triggerSlider",
        "slider",
        { x: 0, y: 0.1, z: 0.02 },
        z,
        y,
        { travel: 0.002 },
      ),
      toolCaseContact(
        "triggerPad",
        "button",
        { x: 0, y: 0.1, z: 0.025 },
        z,
        y,
        { rides: "triggerSlider" },
      ),
    ],
  };
}
