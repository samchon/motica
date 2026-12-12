import { AutoMovieArchetypeGolfClub } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanRacketPosition,
  AutoMovieMotionHumanRacketStroke,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieMotionHumanRacket,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanCollidersLowest } from "../../internal/collider-placement/bounds/prepareHumanCollidersLowest";
import { prepareHumanFootSockets } from "../../internal/foot-support/prepareHumanFootSockets";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the racket and golf positions and the court strokes from
 * quiet standing. The golf address holds a fitted stock putter.
 *
 * Every case reports foot slip at most 5 mm within each plant (the issue's
 * planted-foot bound, pivot allowed) and no range-of-motion overshoot. Beyond
 * that:
 *
 * - `racket-readyPosition`: the two fists within one and a half hand lengths of
 *   each other on the implied handle and the feet at least three half shoulder
 *   widths apart, mid-hold;
 * - `racket-splitStep`: both soles off the floor by more than 5 mm at the hop's
 *   peak, no collider deeper than 10 mm below the floor (decision 11's
 *   penetration bound), and the stance wider after the landing by at least 0.8
 *   half shoulder widths;
 * - `racket-golfAddress`: the trunk (hips to neck) inclined 25 to 45 degrees from
 *   the vertical (provisional band around the law's 35), the hands within 10 cm
 *   horizontally of the shoulders' midpoint (hanging arms), and two waggles
 *   counted as forward extremes of the hands;
 * - `racket-<stroke>` for each `AutoMovieMotionHumanRacketStroke`: no collider
 *   deeper than 10 mm below the floor through the stroke and its flight, and
 *   the racket wrist's fastest instant inside the swing, from `strokeStart` to
 *   `strokeEnd` (the proximal-to-distal chain peaks the distal segment about
 *   contact, Putnam 1993).
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* racketCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const kinds = [
    "readyPosition",
    "splitStep",
    "golfAddress",
    ...STROKES,
  ] as const satisfies readonly (
    | AutoMovieMotionHumanRacketPosition
    | AutoMovieMotionHumanRacketStroke
  )[];
  for (const id of bodies) {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const m = body.measure;
    for (const kind of kinds) {
      const name: string = `racket-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;
      let props: IAutoMovieMotionHumanProp[];

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        const setup = racketCaseSetup(body, kind);
        if (!setup.success) {
          out.push(FamilyCaseKit.declined(name, setup));
          continue;
        }
        props = setup.value.props;
        const planned = AutoMovieMotionHumanPerformance.prepare({
          seed: "racket",
          props,
          performers: [
            {
              subject: "a",
              body,
              at: { x: 0, y: 0, z: 0 },
              yaw: 0,
              proficiency: { type: "level", level: "trained" as const },
            },
          ],
          composition: AutoMovieMotionHumanChain.subject("a").play({
            name: "racket",
            template: AutoMovieMotionHumanSport.racket,
            params: setup.value.params,
          }).node,
        });
        if (!planned.success) {
          out.push(FamilyCaseKit.partial(name, planned, man));
          continue;
        }
        performance = planned.value;
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const times = POSITION_CUES[kind as AutoMovieMotionHumanRacketPosition] ?? STROKE_CUES;
      const event = (cue: string): number => TouchVerdicts.event(performance, "a", cue);
      const ready = event(times.ready);
      const strokeStart = event(times.from);
      const stroke = event(times.contact);
      const strokeEnd = event(times.through);
      const relax: number = kind === "splitStep" ? performance.end : TouchVerdicts.event(performance, "a", "relax");
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function at(t: number, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bonesOf(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      function width(t: number): number {
        return Math.abs(at(t, "leftFoot").x - at(t, "rightFoot").x);
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      switch (kind) {
        case "tennisServe":
        case "tennisForehand":
        case "tennisBackhand":
        case "tennisVolley":
        case "badmintonLunge":
        case "badmintonClear":
        case "tableTennisTopspin":
        case "squashDrive":
        case "padelGlassReturn": {
          let deepest: number = Infinity;
          const lowestOf: ReturnType<typeof prepareHumanCollidersLowest> =
            prepareHumanCollidersLowest(body);
          for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 96)
            deepest = Math.min(deepest, lowestOf(bonesOf(t)));
          verdicts.push(
            everydayVerdicts.within(
              "deepest point below the floor",
              Math.max(0, -deepest),
              0.01,
              "mm",
            ),
          );
          let fastest: number = 0;
          let fastestAt: number = 0;
          const h: number = 1 / 240;
          for (let t: number = h; t <= performance.end + 1e-9; t += h) {
            const speed: number =
              AutoMovieEngineVector3.distance(
                at(t, "rightHand"),
                at(t - h, "rightHand"),
              ) / h;
            if (speed > fastest) {
              fastest = speed;
              fastestAt = t - h / 2;
            }
          }
          verdicts.push({
            name: "racket wrist fastest inside the swing (strokeStart to strokeEnd)",
            passed: fastestAt >= strokeStart && fastestAt <= strokeEnd,
            detail: `${fastest.toFixed(2)} m/s at ${fastestAt.toFixed(3)} s, swing ${strokeStart.toFixed(3)} to ${strokeEnd.toFixed(3)} s, contact ${stroke.toFixed(3)} s`,
          });
          break;
        }
        case "readyPosition": {
          const mid: number = (ready + relax) / 2;
          verdicts.push(
            everydayVerdicts.within(
              "fists apart on the handle",
              AutoMovieEngineVector3.length(
                AutoMovieEngineVector3.subtract(
                  at(mid, "leftHand"),
                  at(mid, "rightHand"),
                ),
              ),
              1.5 * m.hand,
              "mm",
            ),
          );
          verdicts.push({
            name: "feet three half shoulder widths apart",
            passed: width(mid) >= 3 * m.shoulderHalfWidth,
            detail: `${(width(mid) * 1000).toFixed(1)} mm`,
          });
          break;
        }
        case "splitStep": {
          const peak: number = (strokeStart + stroke) / 2;
          const bones = bonesOf(peak);
          let low: number = Infinity;
          for (const side of ["left", "right"] as const)
            for (const s of prepareHumanFootSockets(body, side)(bones))
              low = Math.min(low, s.point.y);
          verdicts.push({
            name: "both soles off the floor at the hop's peak",
            passed: low > 0.005,
            detail: `${(low * 1000).toFixed(1)} mm`,
          });
          let deepest: number = Infinity;
          const lowestOf: ReturnType<typeof prepareHumanCollidersLowest> =
            prepareHumanCollidersLowest(body);
          for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 96)
            deepest = Math.min(deepest, lowestOf(bonesOf(t)));
          verdicts.push(
            everydayVerdicts.within(
              "deepest point below the floor",
              Math.max(0, -deepest),
              0.01,
              "mm",
            ),
          );
          const gained: number = width(strokeEnd) - width(strokeStart);
          verdicts.push({
            name: "stance wider after the landing",
            passed: gained >= 0.8 * m.shoulderHalfWidth,
            detail: `${(gained * 1000).toFixed(1)} mm`,
          });
          break;
        }
        case "golfAddress": {
          const mid: number = ready;
          const trunk: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            at(mid, "neck"),
            at(mid, "hips"),
          );
          const lean: number =
            (Math.acos(trunk.y / AutoMovieEngineVector3.length(trunk)) * 180) /
            Math.PI;
          verdicts.push({
            name: "trunk 25 to 45 deg from the vertical",
            passed: lean >= 25 && lean <= 45,
            detail: `${lean.toFixed(1)} deg`,
          });
          const shoulders: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(
              at(mid, "leftUpperArm"),
              at(mid, "rightUpperArm"),
            ),
            0.5,
          );
          const hands: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(
              at(mid, "leftHand"),
              at(mid, "rightHand"),
            ),
            0.5,
          );
          verdicts.push(
            everydayVerdicts.within(
              "hands off the line under the shoulders",
              Math.hypot(hands.x - shoulders.x, hands.z - shoulders.z),
              0.1,
              "mm",
            ),
          );
          let waggles: number = 0;
          let prev: number = at(strokeStart, "rightHand").z;
          let rising: boolean = false;
          for (
            let t: number = strokeStart + 1 / 96;
            t <= strokeEnd + 1e-9;
            t += 1 / 96
          ) {
            const z: number = at(t, "rightHand").z;
            if (z > prev) rising = true;
            else if (rising && z < prev) {
              waggles++;
              rising = false;
            }
            prev = z;
          }
          verdicts.push({
            name: "two waggles",
            passed: waggles === 2,
            detail: `${waggles} forward extremes`,
          });
          break;
        }
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, ready === stroke
          ? [[ready, times.ready]]
          : [[ready, times.ready], [stroke, times.contact]]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        solids: props.map((prop) => ({
          id: prop.subject, color: 0x394341,
          shapes: prop.shapes!, frame: performance.prop(prop.subject),
        })),
        verdicts,
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

const STROKE_CUES = { ready: "ready", from: "strokeStart", contact: "stroke", through: "strokeEnd" };

const POSITION_CUES: Record<AutoMovieMotionHumanRacketPosition, typeof STROKE_CUES> = {
  readyPosition: { ready: "ready", from: "ready", contact: "ready", through: "relax" },
  splitStep: { ready: "takeoff", from: "takeoff", contact: "touchdown", through: "touchdown" },
  golfAddress: { ready: "ready", from: "ready", contact: "ready", through: "waggleBack2" },
};

/** Authored sole and grip targets for each capture's displayed body. */
function racketCaseSetup(
  body: IAutoMovieMotionHumanBody,
  kind: IAutoMovieMotionHumanRacket.Kind,
): IAutoMovieResult<IRacketCaseSetup, IAutoMovieArchetypeError, null> {
  const m = body.measure;
  const rotation = AutoMovieEngineQuaternion.identity();
  const position = (x: number, y: number, z: number): IAutoMovieMotionFrameTarget => ({
    type: "world",
    transform: { position: { x, y, z }, rotation },
  });
  if (kind === "splitStep") {
    const left = body.rest[AutoMovieEngineBoneIndex.leftFoot]!;
    const right = body.rest[AutoMovieEngineBoneIndex.rightFoot]!;
    const stance = 0.55 * m.shoulderHalfWidth;
    const standing: IAutoMovieMotionHumanExerciseKey.IKey = { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} };
    const yieldPose: IAutoMovieMotionHumanExerciseKey.IKey = {
      ...standing, pitch: 20,
      joints: {
        leftUpperLeg: [60, 0, 0], rightUpperLeg: [60, 0, 0],
        leftLowerLeg: [90, 0, 0], rightLowerLeg: [90, 0, 0],
        leftFoot: [30, 0, 0], rightFoot: [30, 0, 0],
      },
    };
    return { success: true, value: { props: [], params: { kind, split: {
      feet: { left: position(left.x + stance, 0, left.z), right: position(right.x - stance, 0, right.z) },
      dip: { seconds: 0.3, posture: yieldPose },
      takeoff: { seconds: 0.2, posture: standing },
      flight: { seconds: 0.18, posture: standing },
      absorb: { seconds: 0.2, posture: yieldPose },
      settle: { seconds: 0.3, posture: standing },
    } } } };
  }
  if (kind !== "readyPosition" && kind !== "golfAddress")
    return { success: true, value: { params: { kind }, props: [] } };
  const half = m.shoulderHalfWidth * (kind === "readyPosition" ? 1.55 : 1.05);
  const stance: IAutoMovieMotionHumanRacket.IStance = {
    feet: { left: position(half, 0, 0), right: position(-half, 0, 0) },
    step: [0.32, 0.68],
    recovery: 0.35,
  };
  if (kind === "readyPosition") {
    const reach = m.upperArm + m.forearm;
    return { success: true, value: { props: [], params: { kind, hold: 0.5, address: {
      ...stance,
      hands: {
        left: position(0.4 * m.hand, m.stature * 0.59, reach * 0.68),
        right: position(-0.4 * m.hand, m.stature * 0.59, reach * 0.68),
      },
    } } } };
  }
  const putter = AutoMovieArchetypeGolfClub.create({ kind: "putter" });
  if (!putter.success) return { ...putter, value: null };
  const model = putter.value;
  const tilt = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-22);
  const localGrip = model.affordance("primaryGrip").frame.translation;
  const root = AutoMovieEngineQuaternion.rotateVector(tilt, localGrip);
  const address: IAutoMovieRigidTransform = {
    position: { x: -root.x, y: 0.015, z: 0.21 * m.stature - root.z }, rotation: tilt,
  };
  const prop: IAutoMovieMotionHumanProp = {
    ...AutoMovieMotionHumanObject.prop("club", model, address),
    held: { subject: "a", side: "right", site: "primaryGrip" },
  };
  const value: IRacketCaseSetup = { props: [prop], params: { kind, implement: "club", hold: 0.5, address: {
    ...stance,
    lean: 35,
    tool: {
      frame: position(0, 0, 0), pose: address, support: "supportGrip",
      freedom: { type: "cylinder", axis: { x: 1, y: 0, z: 0 } },
      waggle: { pose: { ...address, position: { ...address.position, z: address.position.z + 0.03 } }, seconds: 0.15 },
    },
  } } };
  return { ...putter, value };
}

interface IRacketCaseSetup {
  params: IAutoMovieMotionHumanRacket.IParams;
  props: IAutoMovieMotionHumanProp[];
}

/*
 * The court strokes, each its own case.
 */
const STROKES = [
  "tennisServe",
  "tennisForehand",
  "tennisBackhand",
  "tennisVolley",
  "badmintonLunge",
  "badmintonClear",
  "tableTennisTopspin",
  "squashDrive",
  "padelGlassReturn",
] as const satisfies readonly AutoMovieMotionHumanRacketStroke[];
