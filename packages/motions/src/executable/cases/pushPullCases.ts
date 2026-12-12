import { AutoMovieArchetypeFrame, AutoMovieArchetypeSled } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPushPull,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanPropActs } from "../../handling/AutoMovieMotionHumanPropActs";
import { prepareHumanTouchEffectorPoint } from "../../internal/touch-placement/prepareHumanTouchEffectorPoint";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

const subject = "a";
const sled = "sled";
const sides = ["left", "right"] as const;
const radius = AutoMovieArchetypeSled.POLE / 2;
const identity = AutoMovieEngineQuaternion.identity();
const duration = 1.5;
const travel = 1.4;

/** Load transport and open-palm pressure on the same two-post apparatus. */
export function* pushPullCases(
  bodies: readonly string[] = ["m-average"],
  only?: (name: string) => boolean,
): Iterable<IMotionCaptureCase> {
  for (const id of bodies) {
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    for (const row of ["push", "pull", "drag", "press"] as const) {
      const name = `push-pull-${row}${bodies.length === 1 ? "" : `-${id}`}`;
      if (only?.(name) === false) continue;
      try {
        yield capture(name, who, row);
      } catch (error) {
        yield FamilyCaseKit.refused(name, error);
      }
    }
  }
}

type Row = IAutoMovieMotionHumanPushPull.Way | "press";

function capture(
  name: string,
  who: FamilyCaseKit.IBody,
  row: Row,
): IMotionCaptureCase {
  const prop: IAutoMovieMotionHumanProp = apparatus(who, row);
  const params: IAutoMovieMotionHumanPushPull.IParams =
    row === "press"
      ? { prop: sled, way: "push", load: "light", moves: false, duration }
      : { prop: sled, way: row, load: "light", to: { x: 0, y: 0, z: row === "pull" ? -travel : travel } };
  const performance: IAutoMovieMotionHumanPerformance.IView = FamilyCaseKit.perform(
    "push-pull",
    [{ subject, body: who.body }],
    AutoMovieMotionHumanChain.subject(subject).play({
      name: "pushPull",
      template: AutoMovieMotionHumanPropActs.pushPull,
      params,
    }).node,
    [prop],
  );
  const press: boolean = row === "press";
  const cue: string = press ? "press" : "roll";
  const start: number = FamilyCaseKit.event(performance, cue);
  const release: number = FamilyCaseKit.event(performance, "release");
  const count: number = Math.max(1, Math.ceil((release - start) * 24));
  const hold: number[] = Array.from(
    { length: count },
    (_, i): number => start + (i * (release - start)) / count,
  );
  const bones = performance.bones(subject);
  const readProp = performance.prop(sled);
  const posture = performance.posture(subject);
  const checks: IMotionCaptureCase.IVerdict[] =
    everydayVerdicts.standard(performance, subject, who.body);
  const siteTolerance: number = AutoMovieEngineFilmTolerance.SITE;
  const slipTolerance: number = AutoMovieEngineFilmTolerance.SLIP;
  const diagnostics: IAutoMovieMotionError[] = [];

  for (const side of sides) {
    const hand = prepareHumanTouchEffectorPoint(who.body, side, {
      surface: press ? "palm" : "grip",
      shape: press ? "flat" : "relaxed",
    });
    const site: ReturnType<NonNullable<IAutoMovieMotionHumanPerformance.IView["site"]>> | undefined =
      performance.site?.(sled, side);
    if (site === undefined)
      throw new Error(`The prepared performance provides no reader for ${sled}.${side}.`);
    const points: Map<number, IAutoMovieVector3> = new Map();
    for (const t of hold) {
      const sample: ReturnType<typeof site> = site(t);
      diagnostics.push(...(sample.warnings ?? []));
      if (!sample.success) diagnostics.push(...sample.errors);
      if (sample.value === null)
          return {
            name, diagnostics,
            times: FamilyCaseKit.times(performance, 0.3, [[start, cue], [release, "release"]]),
            performers: [FamilyCaseKit.figure(performance, who.man)],
            solids: [FamilyCaseKit.solid(performance, prop, 0x59646e)],
          };
      const centre: IAutoMovieVector3 = sample.value.position;
      points.set(t, press ? { ...centre, z: centre.z - radius } : centre);
    }
    function point(t: number): IAutoMovieVector3 {
      return points.get(t)!;
    }
    checks.push(TouchVerdicts.within(
      `${side} ${press ? "palm on material" : "grip on handle"}`,
      (t): number => AutoMovieEngineVector3.distance(hand(bones(t)), point(t)),
      hold,
      siteTolerance,
    ));
    if (row === "drag") {
      const handIndex: number = AutoMovieEngineBoneIndex[`${side}Hand`];
      const shoulderIndex: number = AutoMovieEngineBoneIndex[`${side}UpperArm`];
      checks.push({
        name: `${side} arm trails the shoulder and hips`,
        passed: hold.every((t): boolean => {
          const posed = bones(t);
          const wrist = posed[handIndex]!.worldPosition;
          const shoulder = posed[shoulderIndex]!.worldPosition;
          const hip = posed[AutoMovieEngineBoneIndex.hips]!.worldPosition;
          return wrist.y < shoulder.y && wrist.z < shoulder.z && point(t).z < hip.z;
        }),
        detail: "wrist below and behind the shoulder, with the handle behind the hip",
      });
    }
  }

  const steady: readonly number[] = hold.slice(
    Math.floor(count / 4),
    Math.ceil((3 * count) / 4),
  );
  const initial = bones(0);
  const chest = (posed: ReturnType<typeof bones>): IAutoMovieVector3 =>
    AutoMovieEngineVector3.subtract(
      (posed[AutoMovieEngineBoneIndex.upperChest] ??
        posed[AutoMovieEngineBoneIndex.chest])!.worldPosition,
      posed[AutoMovieEngineBoneIndex.hips]!.worldPosition,
    );
  const neutral: number = chest(initial).z;
  const lean: number =
    steady.reduce((sum, t) => sum + chest(bones(t)).z - neutral, 0) / steady.length;
  checks.push({
    name: "the trunk leans against the declared light resistance",
    passed: row === "pull" ? lean < 0 : lean > 0,
    detail: `${(lean * 1000).toFixed(1)} mm mean chest shift above the hips`,
  });
  if (press) {
    const entry: IAutoMovieRigidTransform = readProp(0);
    checks.push(
      TouchVerdicts.within(
        "the pressed prop stays where it stands",
        (t): number => AutoMovieEngineVector3.distance(readProp(t).position, entry.position),
        [0, ...hold, release, performance.end],
        AutoMovieEngineFilmTolerance.REFINEMENT,
      ),
      {
        name: "the authored stationary dwell",
        passed: Math.abs(release - start - duration) <= 1e-12,
        detail: `${(release - start).toFixed(6)} s (authored ${duration} s)`,
      },
      everydayVerdicts.within(
        "the pressed prop keeps its entry rotation",
        Math.max(...hold.map((t) =>
          (AutoMovieEngineQuaternion.angle(readProp(t).rotation, entry.rotation) * 180) / Math.PI)),
        AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE,
        "deg",
      ),
    );
  } else {
    const direction: number = row === "pull" ? -1 : 1;
    const atStart = posture(start);
    const atStop = posture(release);
    checks.push(everydayVerdicts.within(
      "the travelling body reaches the authored destination",
      Math.abs(atStop.root.z - atStart.root.z - direction * travel),
      slipTolerance,
      "mm",
    ));
    checks.push(TouchVerdicts.within(
      "the sled retains its fore-aft offset to the body",
      (t): number => Math.abs(readProp(t).position.z - posture(t).root.z -
        (readProp(start).position.z - atStart.root.z)),
      hold,
      slipTolerance,
    ));
  }
  return {
    name,
    times: FamilyCaseKit.times(performance, 0.3, [[start, cue], [release, "release"]]),
    performers: [FamilyCaseKit.figure(performance, who.man)],
    solids: [FamilyCaseKit.solid(performance, prop, 0x59646e)],
    verdicts: checks,
    ...(diagnostics.length === 0 ? {} : { diagnostics }),
  };
}

/** Adapt the handle height and spread for each body while keeping the sled on the floor. */
function apparatus(who: FamilyCaseKit.IBody, row: Row): IAutoMovieMotionHumanProp {
  const measure = who.body.measure;
  const direction: number = row === "drag" ? -1 : 1;
  const z: number = direction * measure.forearm * (row === "drag" ? 0.57 : 1.34);
  const y: number = measure.shoulderHeight - measure.upperArm - measure.forearm / 2;
  const poles: IAutoMovieAffordance[] = sides.map((side) => ({
    id: side,
    kind: "handle",
    symmetry: "round",
    aperture: 2 * radius,
    length: AutoMovieArchetypeSled.HAND,
    extent: null,
    frame: AutoMovieArchetypeFrame.facing(
      { x: (side === "left" ? 1 : -1) * measure.shoulderHalfWidth, y, z: 0 },
      { x: 0, y: 0, z: -direction },
      { x: 0, y: 1, z: 0 },
    ),
  }));
  const deck: number = AutoMovieArchetypeSled.BASE;
  const halfPole: number = (y + AutoMovieArchetypeSled.HAND / 2 - deck) / 2;
  return {
    subject: sled,
    frame: { position: { x: 0, y: 0, z }, rotation: identity },
    points: {},
    ...(row === "press" ? { fixed: true } : {}),
    affordances: poles,
    shapes: [
      {
        id: "deck",
        kind: "box",
        material: "steel",
        halfExtents: { x: measure.shoulderHalfWidth + radius, y: deck / 2, z: measure.forearm },
        transform: { position: { x: 0, y: deck / 2, z: direction * measure.forearm }, rotation: identity },
      },
      ...poles.map(({ id, frame }) => ({
        id,
        kind: "capsule" as const,
        material: "steel",
        radius,
        halfLength: halfPole,
        transform: { position: { x: frame.translation.x, y: deck + halfPole, z: 0 }, rotation: identity },
      })),
    ],
  };
}
