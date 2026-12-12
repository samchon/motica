import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { ORIGIN } from "../../internal/reference-frames/ORIGIN";
import { readHumanPostureRootFrame } from "../../internal/reference-frames/readHumanPostureRootFrame";
import { AutoMovieMotionHumanReaction } from "../../reaction/AutoMovieMotionHumanReaction";
import { AutoMovieMotionHumanStageFight } from "../../striking/AutoMovieMotionHumanStageFight";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/** A rehearsal marker rises and returns while the other actor performs a screen fall. */
export function stagePropCueCase(
  out: IMotionCaptureCase[],
  who: FamilyCaseKit.IBody,
  suffix: string,
): void {
  const name: string = `stagefight-prop-cue-fall${suffix}`;
  const performers: Parameters<typeof FamilyCaseKit.perform>[1] = [
    { subject: "a", body: who.body, at: { x: -0.6, y: 0, z: 0 } },
    { subject: "b", body: who.body, at: { x: 0.6, y: 0, z: 0 } },
  ];
  const prepared = FamilyCaseKit.attempt(out, name, () => {
    const props: readonly IAutoMovieMotionHumanProp[] = [MARKER];
    const entry: IAutoMovieMotionHumanPerformance.IView = FamilyCaseKit.perform(
      name,
      performers,
      AutoMovieMotionHumanChain.subject("a").node,
      props,
    );
    const root: IAutoMovieRigidTransform = readHumanPostureRootFrame(
      entry.posture("a")(0),
    );
    const held: IAutoMovieRigidTransform = entry.prop(MARKER.subject)(0);
    const resting: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(root)(held);
    const pose: IAutoMovieRigidTransform = {
      ...resting,
      position: { ...resting.position, y: resting.position.y + 0.05 },
    };
    const first: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a")
      .play({
        name: "propCue",
        anchor: "display-marker",
        template: AutoMovieMotionHumanStageFight.propCue,
        params: {
          prop: MARKER.subject,
          hand: "right",
          pose,
          approach: 0.6,
          hold: 0.6,
          recover: 0.6,
        },
      });
    const second: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("b")
      .play({
        name: "knockdown",
        template: AutoMovieMotionHumanReaction.knockdown,
        params: { hold: 1 },
      })
      .sync({ of: "display-marker", event: "accent" });
    return {
      resting: resting.position,
      raised: pose.position,
      performance: FamilyCaseKit.perform(
        name,
        performers,
        { type: "parallel", parts: [first.node, second.node] },
        props,
      ),
    };
  });
  if (prepared === null) return;
  const { performance, raised, resting } = prepared;
  const accent: number = FamilyCaseKit.event(performance, "accent", "a");
  const restore: number = FamilyCaseKit.event(performance, "restore", "a");
  const answer: number = performance.segments("b")[0]!.offset;
  const end: number = performance.segments("a")[0]!.motion.end;
  const marker: (t: number) => IAutoMovieRigidTransform = performance.prop(MARKER.subject);
  const posture: (t: number) => IAutoMovieMotionHumanPosture = performance.posture("a");
  const local = (time: number): IAutoMovieVector3 =>
    AutoMovieEngineRigidTransform.prepareRelative(
      readHumanPostureRootFrame(posture(time)),
    )(marker(time)).position;
  const heldGap: number = AutoMovieEngineVector3.distance(
    raised,
    local((accent + restore) / 2),
  );
  const returnGap: number = AutoMovieEngineVector3.distance(resting, local(end));
  out.push({
    name,
    times: FamilyCaseKit.times(performance, 0.1, [
      [accent, "accent"],
      [restore, "restore"],
      [FamilyCaseKit.event(performance, "down", "b"), "down"],
    ]),
    performers: [
      FamilyCaseKit.figure(performance, who.man, "a"),
      FamilyCaseKit.figure(performance, who.man, "b"),
    ],
    solids: [FamilyCaseKit.solid(performance, MARKER, 0xea9d31)],
    verdicts: [
      ...everydayVerdicts.standard(performance, "a", who.body),
      ...everydayVerdicts.standard(performance, "b", who.body),
      everydayVerdicts.within(
        "marker rests at the display pose",
        heldGap,
        AutoMovieEngineFilmTolerance.SITE,
        "mm",
      ),
      everydayVerdicts.within(
        "marker returns to the entered pose",
        returnGap,
        AutoMovieEngineFilmTolerance.SITE,
        "mm",
      ),
      {
        name: "the fall starts on the marker's accent",
        passed: accent === answer,
        detail: `accent ${accent} s, fall ${answer} s`,
      },
    ],
  });
}

/** A solid rehearsal marker already in the performer's hand. */
const MARKER: IAutoMovieMotionHumanProp = {
  subject: "marker",
  frame: ORIGIN,
  points: {},
  held: { subject: "a", side: "right", site: "grip" },
  affordances: [
    {
      id: "grip",
      kind: "handle",
      frame: AutoMovieEngineTransform.identity(),
      extent: null,
      grip: "power",
      aperture: 0.045,
    },
  ],
  shapes: [
    {
      id: "marker",
      kind: "capsule",
      material: "rubber",
      transform: ORIGIN,
      radius: 0.0225,
      halfLength: 0.04,
    },
  ],
};
