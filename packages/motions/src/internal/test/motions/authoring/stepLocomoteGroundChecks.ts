import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStep,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanStep,
} from "../../../../index";
import { requireMotionValue } from "../requireMotionValue";
import assert from "node:assert/strict";

import { nclose } from "@automovie/config";
import { vclose } from "@automovie/config";

/** Shared placement and displayed support checks for native inclined walks. */
export namespace stepLocomoteGroundChecks {
  /** Observe the bearing sockets between placement keys. */
  export function assertPlantedFeet(
    body: IAutoMovieMotionHumanBody,
    motion: IAutoMovieMotionHumanPrepared,
    bones: (t: number) => IAutoMovieResolvedBones,
    height: (z: number) => number,
  ): void {
    const observed: Set<"heel" | "toe"> = new Set();
    for (const contact of motion.contacts) {
      if (contact.part !== "leftFoot" && contact.part !== "rightFoot") continue;
      if (contact.socket !== "heel" && contact.socket !== "toe") continue;
      observed.add(contact.socket);
      const side: "Left" | "Right" = contact.part === "leftFoot"
        ? "Left"
        : "Right";
      const socket = body.surfaces.sockets[`${contact.socket}${side}`];
      const locate = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        socket,
      );
      const index: number = AutoMovieEngineBoneIndex[socket.bone];
      const first: IAutoMovieVector3 = locate(
        bones(contact.start * motion.end)[index]!,
      );
      const middle: IAutoMovieVector3 = locate(
        bones((contact.start + contact.end) * motion.end / 2)[index]!,
      );
      assert.ok(
        Math.abs(middle.y - height(middle.z)) <= AutoMovieEngineFilmTolerance.SITE,
        `${contact.part} ${contact.socket} leaves the ground at its plant midpoint`,
      );
      assert.ok(
        vclose(first, middle, AutoMovieEngineFilmTolerance.SLIP),
        `${contact.part} ${contact.socket} slides during its plant`,
      );
    }
    assert.ok(observed.has("heel") && observed.has("toe"));
  }

  /** Compare the level reader with the ordinary flat-floor entry. */
  export function assertLevelEquivalent(
    context: IAutoMovieMotionHumanActionContext,
    route: IAutoMovieMotionHumanStep.IMeasureLocomote,
  ): void {
    const flat: IAutoMovieMotionHumanStep.IPreparedLocomotion =
      requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, route));
    const level: IAutoMovieMotionHumanStep.IPreparedLocomotion =
      requireMotionValue(AutoMovieMotionHumanStep.prepareLocomote(context, {
        ...route,
        ground: { height: () => 0 },
      }));
    assert.ok(nclose(flat.end, level.end));
    const before: (t: number) => IAutoMovieResolvedBones = prepareBones(
      context,
      place(context, flat),
    );
    const after: (t: number) => IAutoMovieResolvedBones = prepareBones(
      context,
      place(context, level),
    );
    for (const time of [flat.end, 0, flat.end / 2]) {
      const a: IAutoMovieResolvedBones = before(time);
      const b: IAutoMovieResolvedBones = after(time);
      for (const bone of ["hips", "leftFoot", "rightFoot"] as const) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        assert.ok(
          vclose(
            a[index]!.worldPosition,
            b[index]!.worldPosition,
            AutoMovieEngineFilmTolerance.REFINEMENT,
          ),
        );
      }
    }
  }

  /** Place the prepared walk on the film clock with a short terminal hold. */
  export function place(
    context: IAutoMovieMotionHumanActionContext,
    planned: IAutoMovieMotionHumanStep.IPreparedLocomotion,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"walk" | "hold"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "walk", length: planned.end, fixed: true },
          { name: "hold", length: 0.2, fixed: true },
        ],
      }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(planned.place({ phases, start: "start", end: "hold" })),
      parts: [],
    }));
  }

  /** Prepare reads of the bones that the placed walk displays. */
  export function prepareBones(
    context: IAutoMovieMotionHumanActionContext,
    motion: IAutoMovieMotionHumanPrepared,
  ): (t: number) => IAutoMovieResolvedBones {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    return (t: number): IAutoMovieResolvedBones =>
      body.poseResolution.resolveMap(
        display(read(t, [], undefined, entry.posture)),
      );
  }
}
