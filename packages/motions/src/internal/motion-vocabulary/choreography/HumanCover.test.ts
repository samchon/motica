import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCover,
  IAutoMovieMotionHumanCoverSidle,
  IAutoMovieMotionHumanCoverWindow,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
} from "../../../index";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { humanCoverMoveInCover } from "./HumanCover";

describe("cover travel", () => {
  /**
   * A fixed wall's own axes determine the sidle and window lanes.
   *
   * Scenarios:
   *
   * 1. A sidle along +X ends at the requested metre mark without rotating the torso
   *    to face along the route. It reports the default wall gap.
   * 2. A window passage takes the path's heading and closes both floor plants.
   * 3. A stop beyond the wall and a sill lower than the deepest crouch refuse on
   *    `along` and `window`, respectively.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the wall lanes, terminal heading and supports, and geometry refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the existing cover template against a fixed wall and reads the displayed posture and placed contacts.
   * @evidence contracts/development/testing.md#independent-expectations The wall axes, requested metre mark and default gap determine the endpoints. The wall half-width and unreachable sill select distinct refusals.
   */
  test("A fixed wall's own axes determine the sidle and window lanes", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const face: IAutoMovieAffordance = {
      id: "face",
      kind: "surface",
      extent: null,
      width: 4,
      frame: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    function wall(sill: number): IAutoMovieMotionHumanProp {
      return {
        subject: "wall",
        fixed: true,
        frame: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        points: {},
        affordances: [
          face,
          { ...face, id: "aperture" },
          {
            ...face,
            id: "sill",
            frame: { ...face.frame, translation: { x: 0, y: sill, z: 0 } },
          },
        ],
      };
    }
    function run(
      params: IAutoMovieMotionHumanCover.IParams,
      sill: number = body.measure.headHeight - 0.1,
    ): AutoMovieMotionHumanPerformance {
      const sidle: boolean = params.kind === "sidle";
      return new AutoMovieMotionHumanPerformance({
        seed: "unit",
        performers: [
          {
            subject: "a",
            body,
            at: {
              x: -1,
              y: 0,
              z: sidle
                ? 0.05 + body.measure.chestDepth / 2
                : body.measure.chestDepth + body.measure.footLength,
            },
            yaw: sidle ? 0 : 90,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [wall(sill)],
        composition: AutoMovieMotionHumanChain.subject("a").play({
          name: "moveInCover",
          template: humanCoverMoveInCover,
          params,
        }).node,
      });
    }
    const sidle: IAutoMovieMotionHumanCoverSidle = {
      kind: "sidle",
      face: "face",
      wall: "wall",
      along: 1,
    };
    const passage: IAutoMovieMotionHumanCoverWindow = {
      kind: "window",
      window: "wall",
      along: 1,
    };
    const sideways: AutoMovieMotionHumanPerformance = run(sidle);
    const window: AutoMovieMotionHumanPerformance = run(passage);
    const feet = ["leftFoot", "rightFoot"] as const;
    const sideFrame = sideways.frame({
      people: [{ subject: "a", posture: true, bones: feet }],
    });
    const windowFrame = window.frame({
      people: [{ subject: "a", posture: true, bones: feet, contacts: true }],
    });
    assert.ok(sideFrame.success && sideFrame.value !== null && windowFrame.success && windowFrame.value !== null);
    const sideEnd = sideFrame.value(sideways.end).people[0]!;
    const windowEnd = windowFrame.value(window.end).people[0]!;
    function ankleCentre(bones: IAutoMovieResolvedBones, axis: "x" | "z"): number {
      const left: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
      const right: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
      return (left[axis] + right[axis]) / 2;
    }
    const finalPlants = windowFrame.value.contacts.filter(
      ({ contact, end }): boolean =>
        contact.kind === "plant" &&
        contact.support.kind === "ground" &&
        nclose(end, window.end, 1e-9),
    );
    assert.ok(nclose(sideEnd.posture!.root.x, 1, 0.01) &&
        nclose(
          ankleCentre(sideEnd.bones!, "z"),
          0.05 + body.measure.chestDepth / 2,
          0.01,
        ) &&
        Math.cos((sideEnd.posture!.yaw * Math.PI) / 180) > 0.999 &&
        sideways
          .segments("a")[0]!
          .motion.defaults.some(({ key }): boolean => key === "cover.offset"), "the sidle ends on its wall lane with the back toward the wall");
    assert.ok(nclose(ankleCentre(windowEnd.bones!, "x"), 1, 0.01) &&
        Math.sin((windowEnd.posture!.yaw * Math.PI) / 180) > 0.999 &&
        finalPlants.some(({ contact }): boolean => contact.part === "leftFoot") &&
        finalPlants.some(({ contact }): boolean => contact.part === "rightFoot"), "the window passage faces its direction of travel and ends on both feet");
    function refuses(
      params: IAutoMovieMotionHumanCover.IParams,
      axis: string,
      sill?: number,
    ): boolean {
      return run(params, sill).errors.some((error: AutoMovieMotionHumanPerformance["errors"][number]): boolean => error.axis === axis);
    }
    assert.ok(refuses({ ...sidle, along: 3 }, "along") && refuses(passage, "window", 0.4), "out-of-face and low-sill requests name their respective parameters");
  });
});
