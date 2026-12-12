import {
  AutoMovieArchetypeBox,
  AutoMovieArchetypeTray,
} from "@automovie/archetypes";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * The rigid carry rows: `carry-box` grips an empty carton's two side walls
 * and `carry-tray` a serving tray's two end rims, each held level 10 cm below
 * the elbows a forearm ahead, without lifting, then walks 1.5 m ahead with it.
 * Each reports the standard everyday verdicts (foot slip and range of motion),
 * and the tray its top within 5 degrees of level at every frame (the row's
 * law: a tray stays level). The load's centre is drawn as a trail (green) and
 * its arrival as a target.
 * Parameter who: The body.
 * Parameter suffix: The case names' suffix.
 * Returns: The cases.
 */
export function carryActionCases(
  who: FamilyCaseKit.IBody,
  suffix: string,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  const m = who.body.measure;
  const held: IAutoMovieVector3 = {
    x: 0,
    y: m.shoulderHeight - m.upperArm - 0.1,
    z: m.forearm,
  };
  const to: IAutoMovieVector3 = { x: 0, y: 0, z: 1.5 };
  const carton = AutoMovieArchetypeBox.BANDS;
  const rows = [
    {
      row: "box" as const,
      prop: AutoMovieMotionHumanObject.prop(
        "load",
        requireArchetypeFixture(AutoMovieArchetypeBox.create({
          width: carton.width.minimum,
          height: carton.height.minimum,
          depth: carton.depth.minimum,
        })),
        { at: held, yaw: 0 },
      ),
      left: "left",
      right: "right",
    },
    {
      row: "tray" as const,
      prop: AutoMovieMotionHumanObject.prop(
        "load",
        requireArchetypeFixture(AutoMovieArchetypeTray.create({ kind: "tray" })),
        { at: held, yaw: 0 },
      ),
      left: "leftHandle",
      right: "rightHandle",
    },
  ];
  for (const { row, prop, left, right } of rows) {
    const name: string = `carry-${row}${suffix}`;
    const arrival = {
      position: { x: held.x + to.x, y: held.y, z: held.z + to.z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      FamilyCaseKit.attempt(out, name, () => {
        let chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
          "a",
        )
          .play({
            name: "pickUp",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "load", handle: left, hand: "left", lift: 0 },
          })
          .play({
            name: "pickUp",
            template: AutoMovieMotionHumanHandling.pickUp,
            params: { prop: "load", handle: right, hand: "right", lift: 0 },
          });
        const params = {
          prop: "load",
          leftSite: left,
          rightSite: right,
          to,
          arrival,
        };
        chain =
          row === "box"
            ? chain.play({
                name: "carryBox",
                template: AutoMovieMotionHumanCarrying.carryBox,
                params,
              })
            : chain.play({
                name: "carryTray",
                template: AutoMovieMotionHumanCarrying.carryTray,
                params,
              });
        return FamilyCaseKit.perform(
          "carry",
          [{ subject: "a", body: who.body }],
          chain.node,
          [prop satisfies IAutoMovieMotionHumanProp],
        );
      });
    if (performance === null) continue;
    const segments = performance.segments("a");
    const load = performance.prop("load");
    const path: IAutoMovieVector3[] = [];
    let tilt: number = 0;
    for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 24) {
      const frame = load(t);
      path.push(frame.position);
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        { x: 0, y: 1, z: 0 },
      );
      tilt = Math.max(
        tilt,
        (Math.acos(Math.max(-1, Math.min(1, up.y))) * 180) / Math.PI,
      );
    }
    out.push({
      name,
      times: FamilyCaseKit.times(
        performance,
        0.25,
        segments.flatMap((segment) =>
          segment.motion.events.map(
            (e) =>
              [segment.offset + e.time, `${segment.name} ${e.name}`] satisfies [
                number,
                string,
              ],
          ),
        ),
      ),
      performers: [FamilyCaseKit.figure(performance, who.man)],
      trails: [{ color: 0x40a040, points: path }],
      targets: [{ at: arrival.position, radius: 0.03, color: 0xd04040 }],
      verdicts: [
        ...(row === "tray"
          ? [everydayVerdicts.within("tray tilt from level", tilt, 5, "deg")]
          : []),
        ...everydayVerdicts.standard(performance, "a", who.body),
      ],
    });
  }
  return out;
}
