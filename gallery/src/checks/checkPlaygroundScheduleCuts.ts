import { strict as assert } from "node:assert";
import LZString from "lz-string";
import type { IAutoMovieIntent } from "@automovie/interface";

import { formatSceneChain } from "../scenes/formatSceneChain";
import { PlaygroundAddress } from "../playground/PlaygroundAddress";
import { PlaygroundChain } from "../playground/package/PlaygroundChain";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";

/** The exact untagged cut shapes saved by earlier playground links. */
const LEGACY: readonly unknown[] = [
  { share: 0.5 },
  { event: "impact" },
  { of: "strike", event: "impact", index: 1 },
  {
    proximity: {
      effector: "palmRight",
      target: { kind: "point", at: { x: 0, y: 1, z: 2 }, frame: "world" },
      distance: 0,
    },
  },
];

/** Their canonical tagged forms. */
const CANONICAL: readonly IAutoMovieIntent.IUntil[] = [
  { type: "share", ratio: 0.5 },
  { type: "event", event: "impact" },
  { type: "anchor-event", of: "strike", event: "impact", index: 1 },
  {
    type: "proximity",
    proximity: {
      effector: "palmRight",
      target: { kind: "point", at: { x: 0, y: 1, z: 2 }, frame: "world" },
      distance: 0,
    },
  },
];

/**
 * Check that old links across all saved versions decode to tagged cuts and a
 * stand's saved `seconds` to its hold, encode writes the tagged form, invalid
 * combinations are refused, and displayed scene code calls the SDK with tagged
 * cuts. Check required action parameters before the decoded action reaches its
 * typed template.
 */
export function checkPlaygroundScheduleCuts(): void {
  for (const version of [1, 2, 3] as const)
    for (const [index, cut] of LEGACY.entries()) {
      const source = saved(version, cut);
      const decoded = PlaygroundAddress.decode(hash(source))!;
      const action = decoded.performers[0]!.actions[0]!;
      assert.deepEqual(action.until, CANONICAL[index]);
      assert.equal(decoded.seed, "cut-seed");
      assert.equal(decoded.version, version);
      // A saved stand's `seconds` is read as its hold.
      assert.deepEqual(action.params, { marker: "preserved", hold: 2 });
      assert.deepEqual(
        PlaygroundAddress.decode(hash(saved(version, CANONICAL[index])))!
          .performers[0]!.actions[0]!.until,
        CANONICAL[index],
      );
      assert.deepEqual(
        PlaygroundAddress.decode(
          PlaygroundAddress.encode(source as IPlaygroundComposition),
        )!.performers[0]!.actions[0]!.until,
        CANONICAL[index],
      );

      if (index === 0) {
        assert.deepEqual(action.over?.[0]?.until, CANONICAL[1]);
        assert.deepEqual(action.over?.[0]?.params, { hold: 1 });
      }
    }

  for (const invalid of [
    { share: 0.5, event: "impact" },
    { type: "share", share: 0.5, event: "impact" },
    { type: "unknown", value: 1 },
  ])
    assert.throws(() => PlaygroundAddress.decode(hash(saved(3, invalid))));

  const composition: IPlaygroundComposition =
    PlaygroundAddress.decode(hash(saved(3, LEGACY[0])))!;
  const code = formatSceneChain(composition, {
    rows: {},
    mutuals: [],
    frames: [],
    formats: [],
  });
  assert.match(code, /\.until\(\{\s*type: "share",\s*ratio: 0\.5\s*\}\)/);

  checkSavedFaceContacts();
  checkActionParameters();
}

/** Decode former face contacts before the canonical template sees them. */
function checkSavedFaceContacts(): void {
  const source = saved(2, undefined, {
    name: "handToFace",
    params: { contact: { type: "drink", prop: "mug" }, hand: "left", hold: 0.9 },
    over: [
      { name: "handToFace", params: { contact: { type: "phone" } } },
      {
        name: "handToFace",
        params: { contact: { type: "cover", region: "cheekLeft" }, hand: "left" },
      },
    ],
  });
  const decoded = PlaygroundAddress.decode(hash(source))!;
  const action = decoded.performers[0]!.actions[0]!;
  assert.deepEqual(action.params, {
    kind: "drink", prop: "mug", hand: "left", strokeSeconds: 0.9, hold: 0,
  });
  assert.deepEqual(action.over?.[0]?.params, {
    kind: "phone", hand: "right", strokeSeconds: 0, hold: 3,
  });
  assert.deepEqual(action.over?.[1]?.params, {
    hand: "left",
    strokeSeconds: 0,
    kind: {
      type: "row",
      row: {
        region: "cheekRight",
        effector: { surface: "palm", shape: "flat" },
        kind: "hold",
        count: 1,
        hold: 1.2,
        tangent: "across",
        head: 0,
        at: "atFace",
      },
    },
  });
  assert.deepEqual(PlaygroundAddress.decode(PlaygroundAddress.encode(decoded)), decoded);
}

/** Refuse malformed saved action parameters in the playback binder. */
function checkActionParameters(): void {
  const origin = { x: 0, y: 0, z: 0 };
  const invalid: readonly IInvalidSavedAction[] = [
    { action: { name: "closeStrike", params: { technique: "horizontalElbow" } }, field: "at" },
    { action: { name: "footStrike", params: { technique: "side" } }, field: "at" },
    { action: { name: "crabWalk", params: {} }, field: "to" },
    { action: { name: "crabWalk", params: { to: { x: 0, z: 0 } } }, field: "to" },
    { action: { name: "kiss", params: { partner: "someone" } }, field: "region" },
    { action: { name: "pour", params: { source: "jug", target: "cup" } }, field: "timing" },
    { action: { name: "stageProp", params: { prop: "fixture" } }, field: "beat" },
    {
      action: {
        name: "assistedTransferBody",
        params: {
          to: { prop: "destination", point: "seat" },
          clasp: origin,
          role: "helped",
          partner: "helper",
        },
      },
      field: "from",
    },
  ];
  for (const { action, field } of invalid) {
    const result = bindSaved(action);
    assert(!result.success);
    const finding = result.errors.find(({ path }) => path === `params.${field}`);
    assert.equal(finding?.location?.subject, "actor");
    assert.deepEqual(result.value, { type: "sequence", parts: [] });
  }

  assert(bindSaved({ name: "crabWalk", params: { to: origin } }).success);
  assert(bindSaved({
    name: "footStrike",
    params: { technique: "side", at: { kind: "none" } },
  }).success);
  assert(bindSaved({ name: "stageProp", params: { beat: "linked", prop: "fixture" } }).success);
  assert(bindSaved({ name: "jab", params: { at: { kind: "none" } } }).success);
  const missing = bindSaved({ name: "unknownAction", params: {} });
  assert(!missing.success);
  assert.deepEqual(missing.value, { type: "sequence", parts: [] });
  const [finding] = missing.errors;
  assert(finding?.domain === "constraint");
  assert.equal(finding.path, "action.name");
  assert.equal(finding.value, "unknownAction");
  assert.equal(finding.location?.subject, "actor");
  assert.equal(finding.location?.act, "unknownAction");
}

interface IInvalidSavedAction {
  action: IPlaygroundComposition.IAction;
  field: string;
}

/** Resolve a saved action through the same chain builder the playground calls. */
function bindSaved(action: IPlaygroundComposition.IAction): ReturnType<typeof PlaygroundChain.build> {
  return PlaygroundChain.build(
    PlaygroundAddress.decode(hash(saved(3, undefined, action)))!,
  );
}

/** A saved v1, v2 or v3 payload with a legacy cut and an overlaid cut. */
function saved(
  version: 1 | 2 | 3,
  until: unknown,
  action: IPlaygroundComposition.IAction = {
    name: "stand",
    params: { seconds: 2, marker: "preserved" },
  },
): unknown {
  return {
    version,
    seed: "cut-seed",
    performers: [
      {
        subject: "actor",
        body: "m1",
        x: 0,
        z: 0,
        yaw: 0,
        proficiency: "trained",
        actions: [
          {
            ...action,
            until,
            ...(typeof until === "object" && until !== null && "share" in until
              ? {
                  over: [
                    { name: "stand", params: { seconds: 1 }, until: LEGACY[1] },
                  ],
                }
              : {}),
          },
        ],
      },
    ],
    mutuals: [],
  };
}

/** Compress a saved payload without routing through the canonical writer. */
function hash(value: unknown): string {
  return `#c=${LZString.compressToEncodedURIComponent(JSON.stringify(value))}`;
}
