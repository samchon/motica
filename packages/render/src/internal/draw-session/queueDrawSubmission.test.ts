import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { queueDrawSubmission } from "./queueDrawSubmission";

/** A promise and the function that resolves it. */
function gate(): [Promise<void>, () => void] {
  let open: () => void = (): void => {};
  const opened: Promise<void> = new Promise<void>((resolve: () => void): void => {
    open = resolve;
  });
  return [opened, open];
}

/** Let every queued continuation run. */
function drain(): Promise<void> {
  return new Promise<void>((resolve: () => void): void => void setTimeout(resolve, 0));
}

describe("queueDrawSubmission", (): void => {
  test("submits one call at a time in call order, overlapping their results", async (): Promise<void> => {
    const owner: { queue: Promise<undefined> } = { queue: Promise.resolve(undefined) };
    const events: string[] = [];
    const [firstSubmitted, submitFirst] = gate();
    const [firstRead, readFirst] = gate();
    const first: Promise<string> = queueDrawSubmission(owner, async (): Promise<{ readonly parts: Promise<string> }> => {
      events.push("submit 1");
      await firstSubmitted;
      events.push("submitted 1");
      return { parts: firstRead.then((): string => "picture 1") };
    });
    const second: Promise<string> = queueDrawSubmission(owner, async (): Promise<{ readonly parts: Promise<string> }> => {
      events.push("submit 2");
      return { parts: Promise.resolve("picture 2") };
    });
    await drain();
    // The second waits while the first places and draws.
    assert.deepEqual(events, ["submit 1"]);
    submitFirst();
    await drain();
    // It starts while the first still reads back.
    assert.deepEqual(events, ["submit 1", "submitted 1", "submit 2"]);
    assert.equal(await second, "picture 2");
    readFirst();
    assert.equal(await first, "picture 1");
  });

  test("lets the next call in after a submission throws", async (): Promise<void> => {
    const owner: { queue: Promise<undefined> } = { queue: Promise.resolve(undefined) };
    const failed: Promise<string> = queueDrawSubmission(owner, async (): Promise<{ readonly parts: Promise<string> }> => {
      throw new Error("placement refused");
    });
    const next: Promise<string> = queueDrawSubmission(owner, async (): Promise<{ readonly parts: Promise<string> }> => ({
      parts: Promise.resolve("picture"),
    }));
    await assert.rejects(failed, { message: "placement refused" });
    assert.equal(await next, "picture");
  });
});
