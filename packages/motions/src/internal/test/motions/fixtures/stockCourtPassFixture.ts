import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../requireMotionValue";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanCourt as Court,
} from "../../../../index";

import { motionHumanChannel } from "../../../action-channels/motionHumanChannel";
import { humanFixtureBody } from "../humanFixtureBody";
import { stockCourtBall } from "../stockCourtBall";

/** A stock basketball, cast and two-handed pass and receive for court tests. */
export async function stockCourtPassFixture(): Promise<IStockCourtPassFixture> {
  const body = await humanFixtureBody("m-average");
  const ball = stockCourtBall();
  function cast(
    subject: string,
    x: number,
    z: number,
    yaw: number,
  ): IAutoMovieMotionHumanPerformer {
    return {
      subject,
      body,
      at: { x, y: 0, z },
      yaw,
      proficiency: { type: "level", level: "elite" },
    };
  }
  function chestPass(
    gather: number,
    at: IAutoMovieVector3,
    recovery: number,
  ): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject("passer")
      .play({
        name: "pickUp",
        anchor: "pickup",
        template: AutoMovieMotionHumanHandling.pickUp,
        params: { prop: ball.subject, handle: "grip", lift: 0 },
      })
      .play({
        name: "stand",
        anchor: "gather",
        template: stockCourtPassFixture.standWithHeldBall,
        params: { hold: gather },
      })
      .play({
        name: "ballSport",
        anchor: "pass",
        template: Court.chestPass,
        params: { prop: ball.subject, at, flightDuration: 0.4 },
      })
      .play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: recovery },
      });
  }
  const receive = AutoMovieMotionHumanChain.subject("receiver")
    .play(CATCH)
    .play({
      name: "stand",
      template: stockCourtPassFixture.standWithHeldBall,
      params: { hold: 0.1 },
    });
  return { body, ball, cast, chestPass, receive, catchPlaying: CATCH };
}

/** Shared preparation for the stock court rehearsal. */
export namespace stockCourtPassFixture {
  /** Keep the entered stance while the existing holds carry the ball. */
  export function standWithHeldBall(
    context: IAutoMovieMotionHumanActionContext<{ hold: number }>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: context.params.hold, fixed: true }],
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    const occupied = new Set<AutoMovieMotionHumanChannel>();
    for (const side of ["left", "right"] as const) {
      if (context.entry.holds[side] === undefined) continue;
      occupied.add(`${side}Arm`);
      occupied.add(`${side}Hand`);
    }
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: {
        ...base,
        tracks: base.tracks.filter(
          (track) =>
            track.type !== "joint" || !occupied.has(motionHumanChannel(track.bone)),
        ),
        contacts: base.contacts.filter(({ part }) =>
          part === "leftHand" || part === "rightHand" ? !occupied.has(part) : true,
        ),
      },
      parts: [],
      yields: [...occupied],
    }));
  }
}

const CATCH: IAutoMovieMotionHumanPlaying<Court.IStageCatch> = {
  name: "stageCatch",
  anchor: "receipt",
  template: Court.stageCatch,
  params: {
    partner: "pass",
    ball: "ball",
    hands: ["left", "right"],
    intercept: 0.4,
  },
  catching: { prop: "ball", hands: ["left", "right"] },
};

interface IStockCourtPassFixture {
  body: IAutoMovieMotionHumanBody;
  ball: IAutoMovieMotionHumanProp;
  cast(
    subject: string,
    x: number,
    z: number,
    yaw: number,
  ): IAutoMovieMotionHumanPerformer;
  chestPass(
    gather: number,
    at: IAutoMovieVector3,
    recovery: number,
  ): AutoMovieMotionHumanChain;
  receive: AutoMovieMotionHumanChain;
  catchPlaying: IAutoMovieMotionHumanPlaying<Court.IStageCatch>;
}
