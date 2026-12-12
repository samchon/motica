import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareKeptHeldUse } from "./prepareKeptHeldUse";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

function unexpectedRead(): never {
  throw new Error("Admission must precede reading the body and tool");
}

const UNREAD: Parameters<typeof prepareKeptHeldUse>[0] = {
  get body() {
    return unexpectedRead();
  },
  get entry() {
    return unexpectedRead();
  },
  get offset() {
    return unexpectedRead();
  },
  prop: unexpectedRead,
};

test("keeps no grasp when no held tool use is requested", (): void => {
  assert.equal(requireMotionValue(prepareKeptHeldUse(UNREAD, "right", {}, null)), null);
});

test("refuses a second handle without a primary grasp", (): void => {
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareKeptHeldUse(UNREAD, "right", { other: "support" }, null));
  assert.deepEqual([finding.kind, finding.axis, finding.value], ["parameter", "other", "support"]);
});

test("requires a working point on the held tool and a body region", (): void => {
  const grasp = { handle: "grip", line: "square" } as const;
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareKeptHeldUse(
        UNREAD,
        "right",
        { prop: "cup", point: "rim", grasp },
        null,
  ));
  assert.equal(finding.axis, "grasp");
  assert.equal(finding.value, grasp);
});
