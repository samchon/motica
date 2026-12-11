import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSecondary,
} from "@automovie/interface";
import { delayedHumanInput } from "../test/motions/delayedHumanInput";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanSecondaryFollow } from "./prepareHumanSecondaryFollow";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanSecondaryFollow", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  const props: IAutoMovieMotionHumanSecondary.IFollow = {
    phases: requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.6,
      hold: 0.8,
      release: 0.6,
    })),
    chain: ["leftHand"],
    driver: "leftLowerArm",
    frequency: 2,
    damping: 0.3,
    start: "contact",
    end: "end",
  };

  test("retains the solved swing before a delayed driver disappears", (): void => {
    const result: ReturnType<typeof prepareHumanSecondaryFollow> =
      prepareHumanSecondaryFollow(delayedHumanInput(context, 2.75), props);
    assert.ok(!result.success);
    assert.equal(result.errors[0]!.axis, "carrier.handle");
    assert.equal(result.warnings?.[0]?.axis, "rail.stop");
    assert.ok(result.value !== null);
    assert.deepEqual(result.value.events, []);
    assert.equal(result.value.tracks.length, 1);
    const track: IAutoMovieMotionHumanPreparedTrack = result.value.tracks[0]!;
    assert.equal(track.start, 0.6);
    assert.ok(track.end > 0.95 && track.end < 1);
  });

  test("drives each chain bone and reports exactly the defaults it read", (): void => {
    const given: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanSecondaryFollow(
      context,
      props,
    ));
    assert.deepEqual(
      given.tracks.map((track: IAutoMovieMotionHumanPreparedTrack): readonly [string, string | undefined] => [
        track.type,
        track.type === "joint" ? track.bone : undefined,
      ]),
      [["joint", "leftHand"]],
    );
    assert.deepEqual(given.defaults, []);
    const defaulted: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(prepareHumanSecondaryFollow(context, {
        ...props,
        frequency: undefined,
        damping: undefined,
      }));
    assert.deepEqual(
      defaulted.defaults.map(
        (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
      ),
      ["secondary.frequency", "secondary.damping"],
    );
    const half: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanSecondaryFollow(
      context,
      { ...props, damping: undefined },
    ));
    assert.deepEqual(
      half.defaults.map(
        (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
      ),
      ["secondary.damping"],
    );
  });

  test("refuses each invalid input independently", (): void => {
    assert.equal(readMotionFinding(prepareHumanSecondaryFollow(context, { ...props, chain: [] })).axis, "chain");
    assert.equal(readMotionFinding(prepareHumanSecondaryFollow(context, { ...props, frequency: 0 })).axis, "frequency");
    assert.equal(readMotionFinding(prepareHumanSecondaryFollow(context, { ...props, damping: -1 })).axis, "damping");
  });

  test("reports chain, frequency and damping failures together", (): void => {
    const result: ReturnType<typeof prepareHumanSecondaryFollow> =
      prepareHumanSecondaryFollow(context, { ...props, chain: [], frequency: 0, damping: -1 });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((finding: IAutoMovieMotionError): string => finding.axis),
      ["chain", "frequency", "damping"]);
    const frequency: IAutoMovieMotionError = result.errors[1]!;
    assert.equal(frequency.kind, "parameter");
    assert.equal(frequency.value, 0);
    assert.deepEqual(frequency.feasible, {
      kind: "range",
      minimum: 0,
      maximum: null,
      unit: "Hz",
      open: "minimum",
    });
    const damping: IAutoMovieMotionError = result.errors[2]!;
    assert.equal(damping.kind, "parameter");
    assert.equal(damping.value, -1);
    assert.deepEqual(damping.feasible, {
      kind: "range",
      minimum: 0,
      maximum: null,
      unit: "",
    });
    assert.ok(prepareHumanSecondaryFollow(context, { ...props, damping: 0 }).success);
  });
});
