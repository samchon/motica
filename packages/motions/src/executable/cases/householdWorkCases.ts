import {
  AutoMovieArchetypeCraftTool,
  AutoMovieArchetypeInfant,
} from "@automovie/archetypes";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanStandingTransitions } from "../../everyday/AutoMovieMotionHumanStandingTransitions";
import { AutoMovieMotionHumanFloor } from "../../floor/AutoMovieMotionHumanFloor";
import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { toolCaseContact } from "./internal/toolCaseContact";

/*
 * The work and care rows of the household family (`AutoMovieMotionHumanTasks`),
 * each from quiet standing with its tools first taken up from a bench beside
 * the right hand (the left hand's beside the left), or from lying or kneeling:
 *
 * - `household-infant`: an infant taken up by its seat and cradled, rocked;
 * - `household-paint`: a brush drawn 15 cm along a wall at chest height;
 * - `household-hoe`: a hoe lowered into a bed ahead, pulled 20 cm and lifted;
 * - `household-brick`: a brick bedded on a course at waist height and let go;
 * - `household-bandage`: a roll passed 12 cm round a post ahead;
 * - `household-sew`: a needle passed through cloth on the counter;
 * - `household-knit`: the right needle's stitch worked off the left needle;
 * - `household-plank`: a plank carried 0.6 m between two people;
 * - `household-under-car`: lying on the back, a hand raised 0.37 m to the
 *   underside of a car;
 * - `household-cpr`: kneeling, both palms set on a chest ahead and below;
 * - `household-chest`: lying on the back, the sternum pressed 25 mm by
 *   another's hands.
 *
 * Every case reports the standard everyday verdicts (foot slip and range of
 * motion). Each held prop's path is drawn as a trail (green).
 * Parameter who: The body.
 * Parameter suffix: The case names' suffix.
 * Returns: The cases.
 */
export function householdWorkCases(
  who: FamilyCaseKit.IBody,
  suffix: string,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  const m = who.body.measure;
  const bench: number = m.shoulderHeight - m.upperArm - 0.15;
  const right: IAutoMovieVector3 = { x: -0.25, y: bench, z: 0.3 };
  const left: IAutoMovieVector3 = { x: 0.25, y: bench, z: 0.3 };
  const stand = (c: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    c.play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.3 },
    });
  const take = (c: AutoMovieMotionHumanChain, prop: string, handle: string, hand: "left" | "right") =>
    c.play({
      name: "pickUp",
      template: AutoMovieMotionHumanHandling.pickUp,
      params: { prop, handle, hand },
    });
  const resting: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "resting",
    requireArchetypeFixture(AutoMovieArchetypeCraftTool.create({ kind: "knittingNeedle" })),
    { at: left, yaw: 0 },
  );
  const brick: IAutoMovieMotionHumanProp = slim(
    "tool",
    right,
    0.2,
    0.02,
    "base",
  );
  const lie = (c: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    c.play({
      name: "lieDown",
      template: AutoMovieMotionHumanFloor.lieDown,
      params: { kind: "supine", hold: 0.5 },
    });
  const rows: IWorkRow[] = [
    {
      row: "infant",
      props: [
        AutoMovieMotionHumanObject.prop(
          "infant",
          requireArchetypeFixture(AutoMovieArchetypeInfant.create()),
          { at: right, yaw: 0 },
        ),
      ],
      chain: (c) =>
        take(stand(c), "infant", "seat", "right").play({
          name: "holdInfant",
          template: AutoMovieMotionHumanTasks.holdInfant,
          params: { prop: "infant", approachSeconds: 0.9, holdSeconds: 2, sway: { amplitude: 0.03, period: 1.2 } },
        }),
    },
    {
      row: "paint",
      props: [
        AutoMovieMotionHumanObject.prop(
          "tool",
          requireArchetypeFixture(AutoMovieArchetypeCraftTool.create({ kind: "paintbrush" })),
          { at: right, yaw: 0 },
        ),
      ],
      chain: (c) =>
        take(stand(c), "tool", "grip", "right").play({
          name: "paintStroke",
          template: AutoMovieMotionHumanTasks.paintStroke,
          params: {
            brush: "tool",
            tip: "tip",
            surface: wall(-0.15, m.chestHeight, 0.55),
            path: { type: "polyline", points: [{ x: 0.05, y: 0, z: 0 }, { x: -0.1, y: 0, z: 0.02 }] },
            seconds: 0.9,
          },
        }),
    },
    {
      row: "hoe",
      // The hoe rests on a rack sloping 50 degrees down ahead, so the hand
      // that takes it keeps its blade toward the bed.
      props: [slim("tool", right, 1.1, 0.016, "tip", AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(140))],
      chain: (c) =>
        take(stand(c), "tool", "grip", "right").play({
          name: "hoeBed",
          template: AutoMovieMotionHumanTasks.hoeBed,
          params: {
            hoe: "tool",
            blade: "tip",
            bed: level(-0.15, 0, 0.9),
            raised: { x: 0, y: 0.15, z: 0.1 },
            bite: { x: 0, y: 0, z: 0.1 },
            pullEnd: { x: 0, y: 0, z: -0.1 },
            lifted: { x: 0, y: 0.1, z: -0.12 },
            lowerSeconds: 0.4,
            pullSeconds: 0.6,
            liftSeconds: 0.4,
          },
        }),
    },
    {
      row: "brick",
      props: [brick],
      chain: (c) =>
        take(stand(c), "tool", "grip", "right").play({
          name: "setBrick",
          template: AutoMovieMotionHumanTasks.setBrick,
          params: {
            brick: "tool",
            side: "right",
            beddingSite: "base",
            // The course seats the brick as it lay on the bench: its bedding
            // face's frame, level, at waist height ahead.
            course: {
              type: "world",
              transform: {
                position: { x: -0.15, y: m.waistHeight - 0.1, z: 0.45 },
                rotation: AutoMovieEngineQuaternion.multiply(brick.frame.rotation, siteRotation(brick, "base")),
              },
            },
            approachSeconds: 0.8,
            bedSeconds: 0.3,
            withdrawSeconds: 0.5,
          },
        }),
    },
    {
      row: "bandage",
      props: [slim("tool", right, 0.08, 0.018, "tip")],
      chain: (c) =>
        take(stand(c), "tool", "grip", "right").play({
          name: "wrapBandage",
          template: AutoMovieMotionHumanTasks.wrapBandage,
          params: {
            roll: "tool",
            site: "tip",
            limb: level(-0.05, m.waistHeight + 0.05, 0.4),
            path: { type: "polyline", points: [{ x: 0.05, y: 0, z: -0.04 }, { x: -0.03, y: 0, z: -0.04 }, { x: -0.05, y: 0, z: 0.02 }] },
            seconds: 1.2,
          },
        }),
    },
    {
      row: "sew",
      // A needle in a holder thick enough for a grip, its tip 0.12 m ahead.
      props: [slim("tool", right, 0.12, 0.008, "tip")],
      chain: (c) =>
        take(stand(c), "tool", "grip", "right").play({
          name: "sewStitch",
          template: AutoMovieMotionHumanTasks.sewStitch,
          params: {
            needle: "tool",
            tip: "tip",
            fabric: level(-0.1, bench + 0.05, 0.35),
            ready: { x: 0, y: 0.02, z: 0 },
            pierced: { x: 0, y: -0.003, z: 0.005 },
            underFabric: { x: 0, y: -0.006, z: 0.012 },
            emerged: { x: 0, y: 0, z: 0.02 },
            drawn: { x: 0, y: 0.06, z: 0.05 },
            insertSeconds: 0.3,
            passSeconds: 0.3,
            emergeSeconds: 0.3,
            drawSeconds: 0.4,
            side: "right",
            digits: [{ time: "pierced", digits: [{ type: "pose", digit: "middle", flexion: [8, 4, 2] }], event: "pinchAdjusted" }],
          },
        }),
    },
    {
      row: "knit",
      props: [
        resting,
        AutoMovieMotionHumanObject.prop(
          "tool",
          requireArchetypeFixture(AutoMovieArchetypeCraftTool.create({ kind: "knittingNeedle" })),
          { at: right, yaw: 0 },
        ),
      ],
      chain: (c) =>
        take(take(stand(c), "resting", "grip", "left"), "tool", "grip", "right").play({
          name: "knitStitch",
          template: AutoMovieMotionHumanTasks.knitStitch,
          params: {
            needle: "tool",
            tip: "tip",
            restingNeedle: { type: "held", prop: "resting" },
            // About the resting needle's tip, in its frame (its shaft runs
            // along +Z): in behind the front stitch, wrapped, drawn back
            // through and slipped off past the tip.
            ready: near(resting, { x: 0.02, y: 0.03, z: -0.04 }),
            inserted: near(resting, { x: 0, y: 0.005, z: -0.02 }),
            wrapped: near(resting, { x: 0.008, y: 0.01, z: -0.018 }),
            drawn: near(resting, { x: 0, y: 0.02, z: -0.03 }),
            slipped: near(resting, { x: 0, y: 0.04, z: 0.01 }),
            insertSeconds: 0.3,
            wrapSeconds: 0.3,
            drawSeconds: 0.3,
            slipSeconds: 0.3,
            side: "right",
            digits: [{ time: "wrapped", digits: [{ type: "pose", digit: "index", flexion: [10, 5, 2] }], event: "yarnGuided" }],
          },
        }),
    },
    {
      row: "under-car",
      props: [],
      chain: (c) =>
        lie(c).play({
          name: "workUnderCar",
          template: AutoMovieMotionHumanTasks.workUnderCar,
          params: {
            side: "right",
            // The car's underside above the right shoulder, a forearm and a
            // half over the lying chest.
            target: aboveSternum({ x: -m.shoulderHalfWidth, y: 1.5 * m.forearm, z: 0 }),
            approachSeconds: 0.8,
            holdSeconds: 0.6,
            withdrawSeconds: 0.8,
          },
        }),
    },
    {
      row: "cpr",
      props: [],
      chain: (c) =>
        stand(c)
          .play({ name: "kneelSit", template: AutoMovieMotionHumanStandingTransitions.kneelSit, params: {} })
          .play({
            name: "cprReach",
            template: AutoMovieMotionHumanTasks.cprReach,
            params: {
              // A chest on the floor ahead of the knees, below the shoulders.
              leftPalm: aboveSternum({ x: 0.02, y: -0.35, z: 0.4 }),
              rightPalm: aboveSternum({ x: -0.02, y: -0.34, z: 0.4 }),
              reachSeconds: 0.7,
              holdSeconds: 0.5,
            },
          }),
    },
    {
      row: "chest",
      props: [
        {
          subject: "press",
          frame: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
          points: {},
          motion: (t: number): IAutoMovieRigidTransform => ({
            position: { x: 0, y: -0.0125 * (1 - Math.cos(2 * Math.PI * 1.8 * t)), z: 0 },
            rotation: IDENTITY,
          }),
        },
      ],
      chain: (c) =>
        lie(c).play({
          name: "cprChestResponse",
          template: AutoMovieMotionHumanTasks.cprChestResponse,
          params: { by: { type: "root", entity: "press" }, depth: 0.025, seconds: 2 },
        }),
    },
  ];
  for (const { row, props, chain } of rows) {
    const name: string = `household-${row}${suffix}`;
    const performance: IAutoMovieMotionHumanPerformance.IView | null = FamilyCaseKit.attempt(
      out,
      name,
      () =>
        FamilyCaseKit.perform(
          "household",
          [{ subject: "a", body: who.body }],
          chain(AutoMovieMotionHumanChain.subject("a")).node,
          props,
        ),
    );
    if (performance === null) continue;
    out.push({
      name,
      times: FamilyCaseKit.times(performance, 0.25, []),
      performers: [FamilyCaseKit.figure(performance, who.man)],
      trails: props
        .filter((p) => p.motion === undefined)
        .map((p) => {
          const frameOf = performance.prop(p.subject);
          const points: IAutoMovieVector3[] = [];
          for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 24) points.push(frameOf(t).position);
          return { color: 0x40a040, points };
        }),
      verdicts: everydayVerdicts.standard(performance, "a", who.body),
    });
  }
  // Two people carry a plank by its ends.
  {
    const name: string = `household-plank${suffix}`;
    const ahead: number = 1.3;
    const height: number = m.shoulderHeight - m.upperArm - m.forearm + 0.05;
    const plank: IAutoMovieMotionHumanProp = slim(
      "plank",
      { x: 0, y: height, z: ahead / 2 },
      ahead - 0.3,
      0.03,
      "base",
      ALONG,
    );
    const ends: IAutoMovieMotionHumanProp = {
      ...plank,
      affordances: [
        ...(plank.affordances ?? []),
        toolCaseContact(
          "front",
          "handle",
          { x: 0, y: ahead / 2 - 0.2, z: 0 },
          { x: 0, y: 0, z: -1 },
          { x: 0, y: 1, z: 0 },
          { grip: "power", aperture: 0.06, length: 0.1 },
        ),
        toolCaseContact(
          "rear",
          "handle",
          { x: 0, y: -(ahead / 2 - 0.2), z: 0 },
          { x: 0, y: 0, z: -1 },
          { x: 0, y: 1, z: 0 },
          { grip: "power", aperture: 0.06, length: 0.1 },
        ),
      ],
    };
    const departure: IAutoMovieRigidTransform = ends.frame;
    const params = {
      load: "plank",
      frame: { type: "world", transform: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY } } satisfies IAutoMovieMotionFrameTargetWorld,
      departure,
      arrival: {
        ...departure,
        position: { ...departure.position, z: departure.position.z + 0.6 },
      },
      holders: [
        { subject: "a", side: "right", site: "rear", start: "start" },
        { subject: "b", side: "right", site: "front", start: "start" },
      ],
      travelSeconds: 1.6,
      settleSeconds: 0.4,
    } satisfies AutoMovieMotionHumanTasks.ICarryWorkLoad;
    const performance: IAutoMovieMotionHumanPerformance.IView | null = FamilyCaseKit.attempt(out, name, () =>
      FamilyCaseKit.perform(
        "household",
        [
          { subject: "a", body: who.body },
          { subject: "b", body: who.body, at: { x: 0, y: 0, z: ahead }, yaw: 180 },
        ],
        {
          type: "parallel",
          parts: ["a", "b"].map(
            (subject: string) =>
              AutoMovieMotionHumanChain.subject(subject).play({
                name: "carryWorkLoad",
                template: AutoMovieMotionHumanTasks.carryWorkLoad,
                params,
              }).node,
          ),
        },
        [ends],
      ),
    );
    if (performance !== null)
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.25, []),
        performers: ["a", "b"].map((id) => FamilyCaseKit.figure(performance, who.man, id)),
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", who.body),
          ...everydayVerdicts.standard(performance, "b", who.body),
        ],
      });
  }
  return out;
}

/*
 * One work row: its name, its props and its chain from the subject.
 */
interface IWorkRow {
  row: string;
  props: IAutoMovieMotionHumanProp[];
  chain: (chain: AutoMovieMotionHumanChain) => AutoMovieMotionHumanChain;
}

const IDENTITY: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();

/* A long prop laid level, its +Y ahead: a quarter turn about x. */
const ALONG: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
  90,
);

/* A prop site's rotation in the prop's frame. */
function siteRotation(prop: IAutoMovieMotionHumanProp, id: string): IAutoMovieQuaternion {
  const site = prop.affordances?.find((a) => a.id === id);
  if (site === undefined) throw new Error(`${prop.subject} has no ${id}`);
  return site.frame.rotation;
}

/* A point offset from a prop's `tip`, in the prop's frame. */
function near(prop: IAutoMovieMotionHumanProp, offset: IAutoMovieVector3): IAutoMovieVector3 {
  const tip = prop.affordances?.find((a) => a.id === "tip");
  if (tip === undefined) throw new Error(`${prop.subject} has no tip`);
  const at: IAutoMovieVector3 = tip.frame.translation;
  return { x: at.x + offset.x, y: at.y + offset.y, z: at.z + offset.z };
}

/* A level frame at an offset from the performer's sternum, in world axes. */
function aboveSternum(offset: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return {
    type: "offset",
    of: { type: "site", site: "sternum" },
    transform: { position: offset, rotation: IDENTITY },
    axes: "world",
  };
}

/* A level world frame. */
function level(x: number, y: number, z: number): IAutoMovieMotionFrameTargetWorld {
  return {
    type: "world",
    transform: { position: { x, y, z }, rotation: IDENTITY },
  };
}

/* A wall's frame ahead, its +Y toward the performer, its +Z up. */
function wall(x: number, y: number, z: number): IAutoMovieMotionFrameTargetWorld {
  return {
    type: "world",
    transform: {
      position: { x, y, z },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
        -90,
      ),
    },
  };
}

/*
 * A slim held prop: a capsule `length` long along its +Y and `radius` thick,
 * its `site` at its far end (or root, for `base`) and its `grip` taken from
 * above near its root, lying level ahead on the bench at `position`, or turned
 * by `rotation`.
 */
function slim(
  subject: string,
  position: IAutoMovieVector3,
  length: number,
  radius: number,
  site: "tip" | "base",
  rotation: IAutoMovieQuaternion = ALONG,
): IAutoMovieMotionHumanProp {
  const x: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  return {
    subject,
    frame: { position, rotation },
    points: {},
    shapes: [
      {
        id: "body",
        material: "wood",
        transform: {
          position: { x: 0, y: site === "base" ? 0 : length / 2, z: 0 },
          rotation: IDENTITY,
        },
        kind: "capsule",
        radius,
        halfLength: Math.max(0, length / 2 - radius),
      },
    ],
    affordances: [
      site === "tip"
        ? toolCaseContact("tip", "socket", { x: 0, y: length, z: 0 }, y, x)
        : toolCaseContact(
            "base",
            "surface",
            { x: 0, y: 0, z: radius },
            { x: 0, y: 0, z: 1 },
            x,
          ),
      toolCaseContact(
        "grip",
        "handle",
        {
          x: 0,
          y: site === "base" ? 0 : Math.min(0.08, length / 2),
          z: -radius,
        },
        { x: 0, y: 0, z: -1 },
        y,
        { grip: "power", aperture: 2 * radius, length: Math.min(0.1, length) },
      ),
    ],
  };
}
