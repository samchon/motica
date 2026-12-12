import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalSupportWrench,
} from "@automovie/interface";

import { admitPhysicalPlaybackMetadata } from "./admitPhysicalPlaybackMetadata";

describe("admitPhysicalPlaybackMetadata", () => {
  it("admits a one-segment header with initial dynamic ownership", () => {
    assert.ok(admitPhysicalPlaybackMetadata(header()).success);
  });

  it("refuses a malformed clock, an empty segment list and a duplicate identity", () => {
    for (const malformed of [{ end: 0 }, { rate: 1.5 }, { segments: [] }])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), ...malformed }),
        /^Malformed physical playback metadata$/,
      );
    refused(
      admitPhysicalPlaybackMetadata({
          ...header(),
          segments: [
            { body: "body", bone: "root" },
            { body: "body", bone: "root" },
          ],
        }),
      /Duplicate physical playback segment identity/,
    );
  });

  it("refuses ownership that does not start at zero or skips the return", () => {
    refused(
      admitPhysicalPlaybackMetadata({ ...header(), ownership: [] }),
      /Missing physical playback initial ownership/,
    );
    for (const ownership of [
      [{ body: "body", bone: "root", time: 0.5, kind: "dynamic" as const }],
      [
        { body: "body", bone: "root", time: 0, kind: "dynamic" as const },
        { body: "body", bone: "root", time: 0.5, kind: "authored" as const },
      ],
    ])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), ownership }),
        /Malformed physical playback ownership transition/,
      );
  });

  it("admits support predictions whose residual is requested minus allocated within 64 ulps", () => {
    const unsupported = wrench(0, 0, { force: 100, torque: 0 }, { force: 0, torque: 0 });
    const partial = wrench(1 / 120, 4, { force: 100, torque: 2 }, { force: 60, torque: 0.5 });
    assert.ok(admitPhysicalPlaybackMetadata({ ...header(), supportWrenches: [unsupported] }).success);
    assert.ok(admitPhysicalPlaybackMetadata({ ...header(), supportWrenches: [unsupported, partial] }).success);
    assert.ok(admitPhysicalPlaybackMetadata({
      ...header(),
      supportWrenches: [nudge(partial, 32 * Number.EPSILON * 100)],
    }).success);
    for (const delta of [1, 128 * Number.EPSILON * 100])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), supportWrenches: [nudge(partial, delta)] }),
        /Inconsistent physical playback allocation residual/,
      );
  });

  it("refuses a negative witness count and two predictions at one instant", () => {
    const partial = wrench(1 / 120, 4, { force: 100, torque: 2 }, { force: 60, torque: 0.5 });
    for (const supportWrenches of [[{ ...partial, pointCount: -1 }], [partial, partial]])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), supportWrenches }),
        /Malformed physical playback support-wrench prediction/,
      );
  });

  it("refuses an impulse on an unknown body or outside the film", () => {
    for (const impulse of [
      { body: "other", time: 0.5 },
      { body: "body", time: 1.5 },
    ])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), impulses: [impulse] }),
        /Malformed physical playback impulse/,
      );
  });

  it("admits a contact episode with causal completed steps and refuses an earlier step", () => {
    assert.ok(admitPhysicalPlaybackMetadata({
      ...header(),
      contacts: [{ ...contact, samples: [completed, { ...completed, start: 1, end: 1 + 1 / 120 }] }],
    }).success);
    refused(
      admitPhysicalPlaybackMetadata({
          ...header(),
          contacts: [
            { ...contact, samples: [completed, { ...completed, start: -1, end: -1 + 1 / 120 }] },
          ],
        }),
      /Malformed physical playback contact sample/,
    );
  });

  it("refuses a contact naming an unknown segment or ending past the film", () => {
    for (const receipt of [
      { ...contact, a: { ...contact.a, bone: "tip" } },
      { ...contact, end: 1.5 },
    ])
      refused(
        admitPhysicalPlaybackMetadata({ ...header(), contacts: [receipt] }),
        /Malformed physical playback contact episode/,
      );
  });
});

function refused(result: ReturnType<typeof admitPhysicalPlaybackMetadata>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.kind, "metadata");
  assert.match(result.errors[0]!.reason, reason);
}

const contact: IAutoMovieContactReceipt = {
  id: "floor-contact",
  source: "solver",
  start: 0.25,
  end: 1,
  a: { body: "body", bone: "root", shape: "sole", material: "rubber" },
  b: { body: "floor", bone: "floor", shape: "floor", material: "wood" },
  point: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: -1, z: 0 },
  impulse: 2,
  separation: 0,
  compression: 0,
};
const completed: NonNullable<IAutoMovieContactReceipt["samples"]>[number] = {
  start: 0.25,
  end: 0.25 + 1 / 120,
  impulse: 1,
  point: contact.point,
  normal: contact.normal,
  separation: 0,
  compression: 0,
};

/** A one-segment header at 120 Hz with initial dynamic ownership. */
function header(): IAutoMoviePhysicalPlayback.IHeader {
  return {
    format: 3,
    protocol: "unit",
    identity: "unit",
    end: 1,
    rate: 120,
    segments: [{ body: "body", bone: "root" }],
    contacts: [],
    recovery: {},
    ownership: [{ body: "body", bone: "root", time: 0, kind: "dynamic" }],
    supportWrenches: [],
    impulses: [],
    held: [],
  };
}

/** A vertical force and yaw-moment prediction with its exact residual. */
function wrench(
  seconds: number,
  pointCount: number,
  requested: IWrenchComponents,
  allocated: IWrenchComponents,
): IAutoMoviePhysicalSupportWrench {
  function of(value: IWrenchComponents): IAutoMoviePhysicalSupportWrench["requested"] {
    return { force: { x: 0, y: value.force, z: 0 }, torque: { x: 0, y: value.torque, z: 0 } };
  }
  return {
    body: "body",
    time: seconds,
    origin: { x: 0, y: 1, z: 0 },
    requested: of(requested),
    allocated: of(allocated),
    residual: of({ force: requested.force - allocated.force, torque: requested.torque - allocated.torque }),
    pointCount,
  };
}

interface IWrenchComponents {
  force: number;
  torque: number;
}

/** The prediction with its vertical force residual moved by `delta` newtons. */
function nudge(
  entry: IAutoMoviePhysicalSupportWrench,
  delta: number,
): IAutoMoviePhysicalSupportWrench {
  const copy: IAutoMoviePhysicalSupportWrench = structuredClone(entry);
  copy.residual.force.y += delta;
  return copy;
}
