import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanWalkParams,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanFootSockets } from "../../internal/foot-support/prepareHumanFootSockets";
import { AutoMovieMotionHumanGait } from "../../locomotion/AutoMovieMotionHumanGait";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FootSlip } from "./FootSlip";
import { locomotionCaseInstants } from "./internal/locomotionCaseInstants";

/*
 * One walk or run capture case of `locomotionCases`: one body walks or runs to
 * its goal at the row's pace, with the frames, trails and verdicts that
 * builder's documentation lists.
 * Parameter input: The body, the row's law, pace, Froude number, label, goal and
 * extra walk parameters, and the prepared polygon men and bodies.
 * Returns: The case.
 */
export function locomotionCase(
  input: locomotionCase.IInput,
): IMotionCaptureCase {
  const { who, names, gait, froude: fr, label, to, extra, men, bodies } = input;
  const lanes: number[] = names.map((): number => 0);
  const goals: IAutoMovieVector3[] = names.map((): IAutoMovieVector3 => to);
  let chain: AutoMovieMotionHumanChain | undefined;
  names.forEach((_, i: number): void => {
    const one: AutoMovieMotionHumanChain =
      gait.law === "walk"
        ? AutoMovieMotionHumanChain.subject(`w${i}`).play({
            name: "walk",
            template: AutoMovieMotionHumanGait.walk,
            params: { to: goals[i]!, pace: gait.pace, ...extra },
          })
        : AutoMovieMotionHumanChain.subject(`w${i}`).play({
            name: "run",
            template: AutoMovieMotionHumanGait.run,
            params: { to: goals[i]!, pace: gait.pace, ...extra },
          });
    chain = chain === undefined ? one : chain.with(one);
  });
  const performance: IAutoMovieMotionHumanPerformance.IView =
    requireCapturePerformance({
      seed: "walk",
      performers: bodies.map((body: IAutoMovieMotionHumanBody, i: number) => ({
        subject: `w${i}`,
        body,
        at: { x: lanes[i]!, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" as const },
      })),
      composition: chain!.node,
    });
  const end: number = performance.end;
  const segments: IAutoMovieMotionHumanSegment[] = names.map(
    (_, i: number): IAutoMovieMotionHumanSegment => {
      const segment: IAutoMovieMotionHumanSegment =
        performance.segments(`w${i}`)[0]!;
      return gait.law === "walk"
        ? {
            ...segment,
            motion: { ...segment.motion, events: walkingEvents(segment.motion) },
          }
        : segment;
    },
  );
  const trails: ILocomotionCaseTrailsItem[] = [];
  const drift: ILocomotionCaseDriftItem[] = [];
  let slip: ILocomotionCasePop = {
    value: 0,
    where: "none",
  };
  let sink: ILocomotionCasePop = {
    value: 0,
    where: "none",
  };
  let reach: ILocomotionCasePop = {
    value: 0,
    where: "none",
  };
  const turn: Record<LocomotionCaseTurnEntry, ILocomotionCasePop> = {
    stance: { value: 0, where: "none" },
    swing: { value: 0, where: "none" },
  };
  let pop: ILocomotionCasePop = {
    value: 0,
    where: "none",
  };
  const misses: number[] = [];
  let via: number = Infinity;
  let facing: number = 0;
  const speeds: string[] = [];
  let speedOk: boolean = true;
  names.forEach((_, i: number): void => {
    const subject: string = `w${i}`;
    const body: IAutoMovieMotionHumanBody = bodies[i]!;
    const segment: IAutoMovieMotionHumanSegment = segments[i]!;
    function at(event: IAutoMovieMotionEvent): number {
      return segment.offset + event.time;
    }
    const stances = segment.motion.contacts.map((c) => ({
      part: c.part,
      start: segment.offset + c.start * segment.motion.end,
      end: segment.offset + c.end * segment.motion.end,
    }));
    const ankles: Record<AutoMovieHumanSide, IAutoMovieVector3[]> = {
      left: [],
      right: [],
    };
    // Where each stance's planted point first stood, by the stance's place.
    const anchored: FootSlip.Anchors[] = stances.map(
      (): FootSlip.Anchors => ({}),
    );
    const bonesOf: ReturnType<typeof performance.bones> =
      performance.bones(subject);
    const postureOf: ReturnType<typeof performance.posture> =
      performance.posture(subject);
    const poseOf: ReturnType<typeof performance.pose> =
      performance.pose(subject);
    const soles: Record<
      AutoMovieHumanSide,
      ReturnType<typeof prepareHumanFootSockets>
    > = {
      left: prepareHumanFootSockets(body, "left"),
      right: prepareHumanFootSockets(body, "right"),
    };
    for (let k: number = 0; k <= Math.ceil(end * 24); k++) {
      const t: number = Math.min(end, k / 24);
      const bones: IAutoMovieResolvedBones = bonesOf(t);
      const posture = postureOf(t);
      for (const v of extra.via ?? [])
        via = Math.min(
          via,
          Math.hypot(
            bones[AutoMovieEngineBoneIndex.hips]!.worldPosition.x - v.x,
            bones[AutoMovieEngineBoneIndex.hips]!.worldPosition.z - v.z,
          ),
        );
      for (const side of ["left", "right"] as const) {
        const ankle: IAutoMovieVector3 =
          bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition;
        ankles[side].push(ankle);
        const n: number = stances.findIndex(
          (st) => st.part === `${side}Foot` && t >= st.start && t < st.end,
        );
        const phase: LocomotionCasePhase = n < 0 ? "swing" : "stance";
        const within: string =
          n < 0
            ? ""
            : ` u=${((t - stances[n]!.start) / (stances[n]!.end - stances[n]!.start)).toFixed(2)}`;
        let error: number = 0;
        const limb = posture.limbs[side === "left" ? "leftLeg" : "rightLeg"];
        if (limb !== undefined) {
          const goal: IAutoMovieVector3 = limb.point;
          const miss: number = Math.hypot(
            ankle.x - goal.x,
            ankle.y - goal.y,
            ankle.z - goal.z,
          );
          if (miss > reach.value)
            reach = {
              value: miss,
              where: `${names[i]} ${side} ${phase} t=${t.toFixed(2)}`,
            };
          if (limb.rotation !== undefined) {
            const q =
              bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldRotation;
            const r = limb.rotation;
            // Heading, pitch and roll of a rotation, degrees.
            function parts(o: typeof q): ILocomotionCasePartsResult {
              const fw = AutoMovieEngineQuaternion.rotateVector(o, {
                x: 0,
                y: 0,
                z: 1,
              });
              const up = AutoMovieEngineQuaternion.rotateVector(o, {
                x: 0,
                y: 1,
                z: 0,
              });
              const h: number = Math.atan2(fw.x, fw.z);
              return {
                h: (h * 180) / Math.PI,
                p: (Math.asin(Math.max(-1, Math.min(1, fw.y))) * 180) / Math.PI,
                r:
                  (Math.atan2(up.x * Math.cos(h) - up.z * Math.sin(h), up.y) *
                    180) /
                  Math.PI,
              };
            }
            const full: number =
              (2 *
                Math.acos(
                  Math.min(
                    1,
                    Math.abs(q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w),
                  ),
                ) *
                180) /
              Math.PI;
            // A planted goal naming a contact declares the heel-off: the foot may
            // be more toes-down than asked; heading, roll and any toes-up miss count.
            const a = parts(r);
            const b = parts(q);
            let dh: number = b.h - a.h;
            while (dh > 180) dh -= 360;
            while (dh < -180) dh += 360;
            const angle: number =
              limb.contact === undefined
                ? full
                : Math.max(
                    Math.abs(dh),
                    Math.abs(b.r - a.r),
                    Math.max(0, b.p - a.p),
                  );
            error = angle;
            if (angle > turn[phase].value) {
              // Read both rotations as heading, pitch and roll, and the shank's lean.
              function read(o: typeof q) {
                const fw = AutoMovieEngineQuaternion.rotateVector(o, {
                  x: 0,
                  y: 0,
                  z: 1,
                });
                const up = AutoMovieEngineQuaternion.rotateVector(o, {
                  x: 0,
                  y: 1,
                  z: 0,
                });
                return `h${((Math.atan2(fw.x, fw.z) * 180) / Math.PI).toFixed(1)} p${((Math.asin(fw.y) * 180) / Math.PI).toFixed(1)} r${((Math.atan2(up.x * Math.cos(Math.atan2(fw.x, fw.z)) - up.z * Math.sin(Math.atan2(fw.x, fw.z)), up.y) * 180) / Math.PI).toFixed(1)}`;
              }
              const knee: IAutoMovieVector3 =
                bones[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!
                  .worldPosition;
              const shankLean: number =
                (Math.atan2(knee.z - ankle.z, knee.y - ankle.y) * 180) /
                Math.PI;
              turn[phase] = {
                value: angle,
                where: `${names[i]} ${side} t=${t.toFixed(2)}${within} goal ${read(r)} shown ${read(q)} shank ${shankLean.toFixed(1)}`,
              };
            }
          }
        }
        const sole: IAutoMovieMotionHumanFoot.ISocket[] = soles[side](bones);
        for (const { socket, point } of sole)
          if (-point.y > sink.value)
            sink = {
              value: -point.y,
              where: `${names[i]} ${side} ${socket} ${phase} t=${t.toFixed(2)}`,
            };
        // The planted point on the floor during a stance must not move across it.
        const planted: IAutoMovieMotionHumanFoot.ISocket =
          FootSlip.contact(sole);
        if (n >= 0 && planted.point.y <= 0.01) {
          const d: number = FootSlip.drift(anchored[n]!, planted);
          if (d > slip.value)
            slip = {
              value: d,
              where: `${names[i]} ${side} ${planted.socket} t=${t.toFixed(2)}${within}, foot rotation off ${error.toFixed(1)} deg`,
            };
          drift.push({ at: planted.point, drift: d });
        }
      }
    }
    trails.push(
      { color: 0x3070c0, points: ankles.left },
      { color: 0xc07030, points: ankles.right },
    );
    const stopped: IAutoMovieResolvedBones = bonesOf(segment.end);
    const hips: IAutoMovieVector3 =
      stopped[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    misses.push(Math.hypot(hips.x - goals[i]!.x, hips.z - goals[i]!.z));
    const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      stopped[AutoMovieEngineBoneIndex.hips]!.worldRotation,
      { x: 0, y: 0, z: 1 },
    );
    facing = (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
    // Steady speed: the pelvis between the first and the last left heel strike after it.
    const strikes: number[] = segment.motion.events
      .filter((e) => /^leftHeelStrike\d+$/.test(e.name))
      .map(at);
    const a: IAutoMovieVector3 = bonesOf(strikes[0]!)[
      AutoMovieEngineBoneIndex.hips
    ]!.worldPosition;
    const until: number = strikes[Math.max(0, strikes.length - 2)]!;
    const b: IAutoMovieVector3 = bonesOf(until)[AutoMovieEngineBoneIndex.hips]!
      .worldPosition;
    const span: number = until - strikes[0]!;
    const speed: number =
      span > 0 ? Math.hypot(b.x - a.x, b.z - a.z) / span : 0;
    const froude: number = Math.sqrt(
      fr * AutoMovieEngineGravity.STANDARD * body.measure.hipHeight,
    );
    speeds.push(`${names[i]} ${speed.toFixed(2)}/${froude.toFixed(2)} m/s`);
    if (Math.abs(speed / froude - 1) > 0.1) speedOk = false;
    // Continuity of every displayed channel at every contact event.
    function channels(t: number): IChannel[] {
      const pose: IAutoMoviePose = poseOf(t);
      const r: IAutoMovieVector3 = pose.root?.translation ?? {
        x: 0,
        y: 0,
        z: 0,
      };
      return [
        { name: "root.tx", value: r.x * 1000 },
        { name: "root.ty", value: r.y * 1000 },
        { name: "root.tz", value: r.z * 1000 },
        ...pose.joints.flatMap((j): IChannel[] => [
          { name: `${j.bone}.flexion`, value: j.flexion ?? 0 },
          { name: `${j.bone}.abduction`, value: j.abduction ?? 0 },
          { name: `${j.bone}.twist`, value: j.twist ?? 0 },
        ]),
      ];
    }
    for (const e of segment.motion.events) {
      if (!/HeelStrike|ToeOff/.test(e.name)) continue;
      const t: number = at(e);
      if (t <= 1e-3 || t >= end - 1e-3) continue;
      const before: IChannel[] = channels(t - 1e-6);
      const after: IChannel[] = channels(t + 1e-6);
      for (const [i, { name: key, value: x }] of before.entries()) {
        const d: number = Math.abs((after[i]?.value ?? 0) - x);
        if (d > pop.value)
          pop = {
            value: d,
            where: `${names[i]} ${e.name} t=${t.toFixed(3)} ${key} ${x.toFixed(2)}->${(after[i]?.value ?? 0).toFixed(2)}`,
          };
      }
    }
  });
  return {
    name: `${gait.law}-${label}-${who}`,
    times: locomotionCaseInstants({ segments: () => [segments[0]!] }, end),
    performers: names.map(
      (_, i: number): IMotionCaptureCase.IPerformer => ({
        id: `w${i}`,
        body: men[i]!.body,
        pose: performance.pose(`w${i}`),
      }),
    ),
    trails,
    drift: [{ samples: drift, limit: 0.005 }],
    targets: goals.map((at: IAutoMovieVector3) => ({
      at,
      radius: 0.04,
      color: 0xd04040,
    })),
    verdicts: [
      {
        name: "contact points on the floor slide under 5 mm",
        passed: slip.value <= 0.005,
        detail: `max ${(slip.value * 1000).toFixed(2)} mm at ${slip.where}`,
      },
      {
        name: "heel, ball and toe stay above the floor within 5 mm",
        passed: sink.value <= 0.005,
        detail: `max sink ${(sink.value * 1000).toFixed(2)} mm at ${sink.where}`,
      },
      {
        name: "stance feet meet their goal rotations, a declared heel-off allowed, within 1 degree",
        passed: turn.stance.value <= 1,
        detail: `max ${turn.stance.value.toFixed(2)} deg at ${turn.stance.where}`,
      },
      {
        name: "swing feet meet their goal rotations within 1 degree",
        passed: turn.swing.value <= 1,
        detail: `max ${turn.swing.value.toFixed(2)} deg at ${turn.swing.where}`,
      },
      {
        name: "displayed ankles meet their goals within 2 mm",
        passed: reach.value <= 0.002,
        detail: `max ${(reach.value * 1000).toFixed(2)} mm at ${reach.where}`,
      },
      ...(extra.via === undefined
        ? []
        : [
            {
              name: "passes within 15 cm of every via point",
              passed: via <= 0.15,
              detail: `closest ${(via * 100).toFixed(1)} cm`,
            },
          ]),
      ...(extra.face === undefined
        ? []
        : [
            {
              name: "faces the requested heading within 3 degrees",
              passed:
                Math.abs(
                  AutoMovieEngineMath.wrapDegrees(facing - extra.face),
                ) <= 3,
              detail: `${facing.toFixed(1)} against ${extra.face}`,
            },
          ]),
      {
        name: "every displayed channel is continuous at every heel strike and toe-off, under 0.5 degree or 0.5 mm",
        passed: pop.value <= 0.5,
        detail: `max ${pop.value.toFixed(2)} (degrees, root millimetres) at ${pop.where}`,
      },
      {
        name: "stops within 2 cm of the destination",
        passed: Math.max(...misses) <= 0.02,
        detail: misses
          .map((m: number): string => `${(m * 100).toFixed(1)} cm`)
          .join(", "),
      },
      ...(extra.via === undefined
        ? [
            {
              name: "steady speed within 10 % of the Froude speed",
              passed: speedOk,
              detail: speeds.join("; "),
            },
          ]
        : []),
    ],
  };
}

/*
 * The walk publishes strikes. A prior plant's end is its toe-off, or time
 * zero for the first swing when the leading foot leaves on entry.
 */
function walkingEvents(
  motion: IAutoMovieMotionHumanSegment["motion"],
): readonly IAutoMovieMotionEvent[] {
  const toeOffs: IAutoMovieMotionEvent[] = [];
  for (const side of ["left", "right"] as const) {
    const strikes: readonly IAutoMovieMotionEvent[] = motion.events.filter(
      (event: IAutoMovieMotionEvent): boolean =>
        event.name.startsWith(`${side}HeelStrike`),
    );
    const releases: number[] = motion.contacts
      .filter(
        (contact): boolean =>
          contact.part === `${side}Foot` &&
          contact.kind === "plant" &&
          contact.end < 1,
      )
      .map((contact): number => contact.end);
    // The leading foot's first plant has zero length and is omitted.
    if (releases.length < strikes.length) releases.unshift(0);
    toeOffs.push(
      ...releases.map(
        (ratio: number, index: number): IAutoMovieMotionEvent => ({
          name: `${side}ToeOff${index + 1}`,
          time: ratio * motion.end,
        }),
      ),
    );
  }
  return [...motion.events, ...toeOffs].sort((a, b): number => a.time - b.time);
}

/*
 * Companion types of `locomotionCase`.
 */
export namespace locomotionCase {
  /*
   * One row of the locomotion sweep on one body, with its prepared bodies.
   */
  export interface IInput {
    /*
     * The swept body's name.
     */
    who: string;

    /*
     * The performers' body names, one per lane.
     */
    names: readonly string[];

    /*
     * The law the row performs and its pace.
     */
    gait: IGait;

    /*
     * The pace's Froude number.
     */
    froude: number;

    /*
     * The case label.
     */
    label: string;

    /*
     * The goal, world metres.
     */
    to: IAutoMovieVector3;

    /*
     * Extra walk parameters.
     */
    extra: Omit<IAutoMovieMotionHumanWalkParams, LocomotionCaseInputExtra>;

    /*
     * The prepared polygon men.
     */
    men: humanPolygonMan.IPolygonMan[];

    /*
     * Their motion bodies.
     */
    bodies: IAutoMovieMotionHumanBody[];
  }

  /*
   * The locomotion laws the sweep runs.
   */
  export type Law = IGait["law"];

  /*
   * A row's law and its pace, the pace one of that law's own.
   */
  export type IGait = IGaitWalk | IGaitRun;

  /** The `law: "walk"` variant of `IGait`. */
  export interface IGaitWalk {
    law: "walk";
    pace: LocomotionCaseOne;
  }

  /** The `law: "run"` variant of `IGait`. */
  export interface IGaitRun {
    law: "run";
    pace: LocomotionCaseOne2;
  }
}

/*
 * The record of `ILocomotionCasePartsResult`'s site.
 */
type ILocomotionCasePartsResult = { h: number; p: number; r: number };

/*
 * The alternatives of `LocomotionCasePhase`'s site.
 */
type LocomotionCasePhase = "stance" | "swing";

/*
 * The record of `ILocomotionCasePop`'s site.
 */
type ILocomotionCasePop = { value: number; where: string };

/*
 * The alternatives of `LocomotionCaseTurnEntry`'s site.
 */
type LocomotionCaseTurnEntry = "stance" | "swing";

/*
 * The record of `ILocomotionCaseDriftItem`'s site.
 */
type ILocomotionCaseDriftItem = { at: IAutoMovieVector3; drift: number };

/*
 * The record of `ILocomotionCaseTrailsItem`'s site.
 */
type ILocomotionCaseTrailsItem = { color: number; points: IAutoMovieVector3[] };

/*
 * The alternatives of `LocomotionCaseOne2`'s site.
 */
type LocomotionCaseOne2 = "jog" | "run" | "sprint";

/*
 * The alternatives of `LocomotionCaseOne`'s site.
 */
type LocomotionCaseOne = "slow" | "normal" | "fast";

/*
 * The alternatives of `LocomotionCaseInputExtra`'s site.
 */
type LocomotionCaseInputExtra = "to" | "pace";

/*
 * A displayed channel of a pose: the root translation or a clinical angle.
 */
interface IChannel {
  name: string;
  value: number;
}
