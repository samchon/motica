import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { prepareHumanFootSockets } from "../../internal/foot-support/prepareHumanFootSockets";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";

/*
 * The capture case of quiet standing on the polygon man (`stand`): the named
 * bodies, by default the smallest, the average and the tallest of the sweep,
 * stand for 2 s on a diagonal, 0.8 m apart along each axis, drawn at the start,
 * after settling and at the end.
 *
 * The verdicts are the clinical standing alignment the stand law claims, read
 * on the displayed bones at the end: the shoulder joints' midpoint and the head
 * joint (the ear's proxy) each within 3 cm of the hip joints' vertical along
 * the heading (Kendall's plumb line, fitted on the simplified neck); the head's
 * forward axis level within 2°; the centre of mass 2 to 6 cm in front of the
 * ankles' midpoint (Winter 1995); and each heel and toe on the floor within 5
 * mm.
 * Parameter names: The bodies that stand.
 * Parameter label: The case's name.
 * Returns: The case.
 */
export function standCases(
  names: readonly string[] = ["f-small", "m-average", "m-tall"],
  label: string = "stand",
): IMotionCaptureCase[] {
  const men = names.map((name) => MotionBodies.population(name));
  const bodies: IAutoMovieMotionHumanBody[] = men.map((man) =>
    AutoMovieMotionHumanBody.create(man.body.skeleton, man.body.profile),
  );
  let chain: AutoMovieMotionHumanChain | undefined;
  names.forEach((_, i: number): void => {
    const one: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      `s${i}`,
    ).play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 2 },
    });
    chain = chain === undefined ? one : chain.with(one);
  });
  const performance: IAutoMovieMotionHumanPerformance.IView =
    requireCapturePerformance({
      seed: "stand",
      performers: bodies.map((body: IAutoMovieMotionHumanBody, i: number) => ({
        subject: `s${i}`,
        body,
        // A diagonal lane, so the bodies part in the front and the side views alike.
        at: {
          x: (i - (names.length - 1) / 2) * 0.8,
          y: 0,
          z: (i - (names.length - 1) / 2) * 0.8,
        },
        yaw: 0,
        proficiency: { type: "level", level: "trained" as const },
      })),
      composition: chain!.node,
    });
  const end: number = performance.end;
  const plumb: string[] = [];
  const level: string[] = [];
  const lean: string[] = [];
  const floor: string[] = [];
  let plumbOk: boolean = true;
  let levelOk: boolean = true;
  let leanOk: boolean = true;
  let floorOk: boolean = true;
  names.forEach((name, i: number): void => {
    const body: IAutoMovieMotionHumanBody = bodies[i]!;
    const bones: IAutoMovieResolvedBones = performance.bones(`s${i}`)(end);
    function z(bone: AutoMovieHumanoidBone): number {
      return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition.z;
    }
    const hips: number = (z("leftUpperLeg") + z("rightUpperLeg")) / 2;
    const shoulders: number = (z("leftUpperArm") + z("rightUpperArm")) / 2;
    const ear: number = z("head");
    plumb.push(
      `${name} shoulders ${((shoulders - hips) * 1000).toFixed(1)} mm, ear ${((ear - hips) * 1000).toFixed(1)} mm`,
    );
    if (Math.abs(shoulders - hips) > 0.03 || Math.abs(ear - hips) > 0.03)
      plumbOk = false;
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      bones[AutoMovieEngineBoneIndex.head]!.worldRotation,
      { x: 0, y: 0, z: 1 },
    );
    const pitch: number = (Math.asin(forward.y) * 180) / Math.PI;
    level.push(`${name} ${pitch.toFixed(1)} deg`);
    if (Math.abs(pitch) > 2) levelOk = false;
    const com: IAutoMovieVector3 =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
        AutoMovieEngineKinematics.resolveAutoMovieCenterOfMass(
          body.skeleton,
          body.profile,
        ),
      )(bones);
    const ahead: number = com.z - (z("leftFoot") + z("rightFoot")) / 2;
    lean.push(`${name} ${(ahead * 100).toFixed(1)} cm`);
    if (ahead < 0.02 || ahead > 0.06) leanOk = false;
    for (const side of ["left", "right"] as const)
      for (const { socket, point } of prepareHumanFootSockets(
        body,
        side,
      )(bones)) {
        if (socket === "ball" || Math.abs(point.y) <= 0.005) continue;
        floorOk = false;
        floor.push(
          `${name} ${side} ${socket} ${(point.y * 1000).toFixed(1)} mm`,
        );
      }
  });
  return [
    {
      name: label,
      times: [
        { time: 0, label: "start" },
        { time: 0.5, label: "settled" },
        { time: end, label: "end" },
      ],
      performers: names.map(
        (_, i: number): IMotionCaptureCase.IPerformer => ({
          id: `s${i}`,
          body: men[i]!.body,
          pose: performance.pose(`s${i}`),
        }),
      ),
      verdicts: [
        {
          name: "shoulders and ear within 3 cm of the hips' vertical",
          passed: plumbOk,
          detail: plumb.join("; "),
        },
        {
          name: "head level within 2 degrees",
          passed: levelOk,
          detail: level.join("; "),
        },
        {
          name: "centre of mass 2 to 6 cm ahead of the ankles",
          passed: leanOk,
          detail: lean.join("; "),
        },
        {
          name: "heels and toes on the floor within 5 mm",
          passed: floorOk,
          detail: floor.join("; ") || "all within 5 mm",
        },
      ],
    },
  ];
}
