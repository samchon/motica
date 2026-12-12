import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanDuck,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareHumanCollidersPlaced,
} from "../internal/collider-placement/prepareHumanCollidersPlaced";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { AutoMovieMotionHumanDuck } from "./AutoMovieMotionHumanDuck";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";

/**
 * `AutoMovieMotionHumanDuck` bows the least that clears an edge, drops the
 * hips by the rest, and refuses an edge the deepest duck cannot pass.
 *
 * Scenarios, on two standing bodies (m-average and f-small), with a
 * horizontal edge whose height is set from each body's own upright crown:
 *
 * 1. `bowed` at share 0 keeps the posture's bowing angles and at share 1 takes
 *    each to its flexion range's end.
 * 2. An edge exactly the margin above the crown needs no duck; an edge 1 mm
 *    lower needs a bow and no drop.
 * 3. An edge the full bow passes needs the least share: the head clears the
 *    margin at the share, and not at the share less one resolution step.
 * 4. An edge below what the full bow passes needs share 1 and a drop, and the
 *    ducked posture's crown lies the margin below the edge within 1 mm: a drop
 *    lowers the head one for one.
 * 5. An edge 5 cm above the floor, below any head the deepest crouch reaches,
 *    refuses on `edge` with a feasible height above it.
 * 6. `under` with no margin or lead is one `clear` modifier named
 *    `duck.under` widened by the `duck.lead` default and reporting the
 *    `duck.margin` and `duck.lead` defaults.
 * 7. `under` with a stated margin, under the low edge of 4, keeps the head the
 *    margin below the edge, to the contact tolerance, at every 1/30 s sample
 *    from the root going under to its coming clear.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the bow, the least share, the drop, the refusal and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public owner on stored bodies and reads the head's placed colliders on the displayed trunk.
 * @evidence contracts/development/testing.md#independent-expectations The crown is the highest point of the head's colliders; a least share is bracketed by the resolution the owner documents (the share moving the head 1 mm); a vertical drop of the hips lowers a crown above them by the same length.
 */
describe("duck", () => {
  /* The highest point of the head's colliders, world metres. */
  function prepareCrown(body: IAutoMovieMotionHumanBody) {
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const head = body.poseResolution.prepareBones(["head"]);
    const place = prepareHumanCollidersPlaced(body, ["head"], (segment) =>
      segment.shapes.map((shape) =>
        AutoMovieEnginePhysics.preparePhysicalShapeSpan(shape),
      ),
    );
    return (posture: IAutoMovieMotionHumanPosture): number => {
      let top = -Infinity;
      for (const segment of place(head.map(display(posture))))
        for (const span of segment.prepared)
          top = Math.max(top, span(segment.pose, { x: 0, y: 1, z: 0 })[1]);
      return top;
    };
  }

  /** Documented crown clearance resolution in metres. */
  const CONTACT = 0.001;

  /** Read the rejected edge and the lowest height that admits the duck. */
  function refusal(
    result: ReturnType<ReturnType<typeof AutoMovieMotionHumanDuck.prepareDepth>>,
    height: number,
  ): readonly [string, string, boolean] {
    const refused: IAutoMovieMotionError = readMotionFinding(result);
    const feasible: IAutoMovieMotionError["feasible"] = refused.feasible;
    return [
      refused.kind,
      refused.axis,
      feasible !== null &&
        feasible.kind === "range" &&
        feasible.minimum !== null &&
        feasible.minimum > height,
    ];
  }

  /* Rounding of an angle or a second, in its unit. */
  const EPSILON: number = 1e-9;

  test("`AutoMovieMotionHumanDuck` bows the least that clears an edge, drops the hips by the rest, and refuses an edge the deepest duck cannot pass", async () => {
    for (const name of ["m-average", "f-small"] as const) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
      );
      const standing: IAutoMovieMotionHumanPosture = context.entry.posture;
      const margin: number = 0.05;

      const bowed = AutoMovieMotionHumanDuck.prepareBowed(standing);
      const depth: ReturnType<typeof AutoMovieMotionHumanDuck.prepareDepth> = AutoMovieMotionHumanDuck.prepareDepth(body, {
        posture: standing,
        margin,
      });
      const crown = prepareCrown(body);
      const none = bowed(0);
      const full = bowed(1);
      assert.ok(AutoMovieMotionHumanDuck.BOW.every((bone: AutoMovieHumanoidBone): boolean => {
          const kept: number = (standing.joints[bone] ?? [0, 0, 0])[0];
          const most: number =
            AutoMovieEngineKinematics.getConstraint(bone, null)?.flexion?.max ??
            kept;
          return (
            nclose(none.joints[bone]![0], kept, EPSILON) &&
            nclose(full.joints[bone]![0], Math.max(kept, most), EPSILON)
          );
        }), `${name}: a share of 0 keeps the bowing angles, 1 takes them to their range`);

      const upright: number = crown(standing);
      const bowedCrown: number = crown(full);
      // A horizontal edge along +X, its frame's +Y turned to point down.
      function edge(height: number): IAutoMovieRigidTransform {
        return {
          position: { x: 0, y: height, z: 0 },
          rotation: { x: 1, y: 0, z: 0, w: 0 },
        };
      }

      // The boundary pair: an edge at the margin above the crown (plus a
      // rounding nanometre) needs no duck; one a millimetre lower does.
      const free: IAutoMovieMotionHumanDuck.IDuck = requireMotionValue(depth(
        edge(upright + margin + EPSILON),
      ));
      const short: IAutoMovieMotionHumanDuck.IDuck = requireMotionValue(depth(
        edge(upright + margin - 0.001),
      ));
      assert.ok(free.share === 0 && free.drop === 0 && short.share > 0 && short.drop === 0, `${name}: an edge at the margin needs no duck, one a millimetre lower does`);

      const mid: number = (upright + bowedCrown) / 2 + margin;
      const bow: IAutoMovieMotionHumanDuck.IDuck = requireMotionValue(depth(edge(mid)));
      const resolution: number =
        CONTACT / Math.max(upright - bowedCrown, CONTACT);
      assert.ok(bow.drop === 0 &&
          bow.share > 0 &&
          bow.share < 1 &&
          mid - crown(bowed(bow.share)) >=
            margin &&
          mid -
            crown(
              bowed(bow.share - resolution),
            ) <
            margin, `${name}: the bow takes the least share that clears (${bow.share.toFixed(4)})`);

      const low: number = bowedCrown + margin - 0.1;
      const drop: IAutoMovieMotionHumanDuck.IDuck = requireMotionValue(depth(edge(low)));
      assert.ok(drop.share === 1 &&
          nclose(drop.drop, 0.1, CONTACT), `${name}: a low edge needs the full bow and a drop that clears by the margin (drop ${(drop.drop * 1000).toFixed(1)} mm)`);

      assert.deepEqual(refusal(depth(edge(0.05)), 0.05), ["reach", "edge", true], `${name}: an edge 5 cm above the floor refuses on the edge, a passable height above it`);

      const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
        context,
        { approach: 0.6, hold: 0.5, release: 0.4 },
      ));
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanDuck.under(context, {
          phases,
          edge: {
            type: "world",
            transform: {
              position: { x: 0, y: mid, z: 0 },
              rotation: { x: 1, y: 0, z: 0, w: 0 },
            },
          },
          start: "contact",
          end: "release",
        }));
      assert.ok(part.tracks.length > 0 &&
          part.tracks.every((track) =>
            nclose(track.start, phases.time("contact") - 0.2, EPSILON) &&
            nclose(track.end, phases.time("release") + 0.2, EPSILON)) &&
          JSON.stringify(part.defaults.map(
            (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
          )) ===
            JSON.stringify(["duck.margin", "duck.lead"]), `${name}: under widens the bow by its lead and records the defaults`);

      // Every 1/30 s from the root going under to its coming clear, the
      // modifier's output keeps the head the stated margin below a low edge.
      const passing: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanDuck.under(
        context,
        {
          phases,
          edge: {
            type: "world",
            transform: {
              position: { x: 0, y: low, z: 0 },
              rotation: { x: 1, y: 0, z: 0, w: 0 },
            },
          },
          start: "contact",
          end: "release",
          margin,
        },
      ));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [passing],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const samples: number[] = [];
      for (
        let seconds: number = phases.time("contact");
        seconds <= phases.time("release") + EPSILON;
        seconds += 1 / 30
      )
        samples.push(seconds);
      assert.ok(samples.every(
          (seconds: number): boolean =>
            low -
              crown(read(seconds, [], undefined, standing)) >=
            margin - CONTACT,
        ), `${name}: under keeps the margin at every 1/30 s sample`);
    }
  });
});
