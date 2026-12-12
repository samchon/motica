import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanMeeting,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";

import { readHumanMeetingLinkPart } from "./readHumanMeetingLinkPart";

/** A prepared pair: the leader "a" at 0.5 s and the follower "b" at 1.25 s. */
function pair(
  leader: IAutoMovieMotionHumanBody,
  follower: IAutoMovieMotionHumanBody,
): IAutoMovieMotionHumanMeeting.ILinkPairPart {
  return {
    pair: {
      leader: {
        subject: "a",
        body: leader,
        offset: 0.5,
        part: prepareHumanPart({ cues: [{ entity: "a", name: "lead", time: 1 }] }),
      },
      follower: {
        subject: "b",
        body: follower,
        offset: 1.25,
        part: prepareHumanPart({ cues: [{ entity: "b", name: "follow", time: 2 }] }),
      },
    },
  };
}

/** Whether `error` refuses the entry on its pair. */
function refusesPair(result: ReturnType<typeof readHumanMeetingLinkPart>): void {
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.kind, "participant");
  assert.equal(result.errors[0]?.axis, "pair");
}

describe("readHumanMeetingLinkPart", () => {
  test("hands each role the very part prepared for it", async () => {
    const one: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const two: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const props: IAutoMovieMotionHumanMeeting.ILinkPairPart = pair(one, two);
    assert.equal(
      readHumanMeetingLinkPart(motionActionContext(one, {}, { subject: "a", offset: 0.5 }), props).value,
      props.pair.leader.part,
    );
    assert.equal(
      readHumanMeetingLinkPart(motionActionContext(two, {}, { subject: "b", offset: 1.25 }), props).value,
      props.pair.follower.part,
    );
  });

  test("refuses an entry whose body, clock or subject the pair was not prepared for", async () => {
    const one: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const two: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const props: IAutoMovieMotionHumanMeeting.ILinkPairPart = pair(one, two);
    // Same subject, another body.
    refusesPair(readHumanMeetingLinkPart(motionActionContext(two, {}, { subject: "a", offset: 0.5 }), props));
    // Same subject and body, another action clock.
    refusesPair(readHumanMeetingLinkPart(motionActionContext(one, {}, { subject: "a", offset: 0.75 }), props));
    // A third performer reads the follower's role and is refused.
    refusesPair(readHumanMeetingLinkPart(motionActionContext(two, {}, { subject: "c", offset: 1.25 }), props));
  });
});
