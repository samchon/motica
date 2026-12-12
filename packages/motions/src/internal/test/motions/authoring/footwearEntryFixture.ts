import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
} from "../../../../index";
import assert from "node:assert/strict";

import { wardrobeTemplatePlanFixtures } from "./wardrobeTemplatePlanFixtures";
import { motionActionContext } from "../motionActionContext";
import { requireMotionValue } from "../requireMotionValue";

/** Prepare a supported seated entry with a displayed grip on the shoe. */
export function footwearEntryFixture(body: IAutoMovieMotionHumanBody): {
  entry: IAutoMovieMotionHumanActionContext;
  shoe: IAutoMovieMotionHumanProp;
  held: IAutoMovieMotionHumanPosture;
} {
  const standing = motionActionContext(body, {});
  const down: IAutoMovieMotionHumanPhases<"start" | "end" | "lower" | "touch" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(standing, {
    phases: [
      { name: "lower", length: 3.2, fixed: true, event: false },
      { name: "touch", length: 2.5, fixed: true, event: false },
      { name: "settle", length: 1, fixed: true, event: false },
    ],
  }));
  const sit: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(standing, {
    phases: down,
    base: requireMotionValue(AutoMovieMotionHumanBase.sitDown(standing, {
      phases: down,
      times: { contact: "touch", seated: "settle" },
      seat: {
        at: {
          x: 0,
          y:
            body.measure.ankleHeight +
            body.measure.shank -
            body.measure.thighRadius,
          z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
        },
        yaw: 0,
        depth: 0.45,
      },
    })),
    parts: [],
  }));
  assert.ok(sit.ends);
  const posture: IAutoMovieMotionHumanPosture =
    AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(
      down.time("settle"),
      [],
      undefined,
      standing.entry.posture,
    );
  const { shoe, held } = wardrobeTemplatePlanFixtures.stagedWardrobeShoe(
    body,
    posture,
  );
  const entry = motionActionContext(
    body,
    {},
    {
      posture: held,
      base: sit.ends,
      props: [shoe],
      holds: { left: shoe.subject },
      supports: sit.contacts.filter(({ end }) => end === 1),
    },
  );
  return { entry, shoe, held };
}
