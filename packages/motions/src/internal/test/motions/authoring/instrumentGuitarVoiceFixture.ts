import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { requireMotionValue } from "../requireMotionValue";
import { AutoMovieArchetypeGuitar } from "@automovie/archetypes";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWork,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
} from "../../../../index";

import { motionActionContext } from "../motionActionContext";
import { requireArchetypeFixture } from "../../requireArchetypeFixture";

/** Place the stock guitar in front of both hands and keep its physical string axes. */
export function instrumentGuitarVoiceFixture(
  body: IAutoMovieMotionHumanBody,
  stopping: AutoMovieHumanSide,
  mount?: IGuitarVoiceMount,
): IGuitarVoiceFixture {
  const guitar = requireArchetypeFixture(AutoMovieArchetypeGuitar.create());
  const sites = new Map(
    guitar.affordances.map((site): [string, IAutoMovieAffordance] => [
      site.id,
      site,
    ]),
  );
  const board: IAutoMovieVector3 = sites.get("body")!.frame.translation;
  const fret: IAutoMovieVector3 = sites.get(
    `fret${mount?.fret ?? 2}`,
  )!.frame.translation;
  const sign: number = stopping === "left" ? 1 : -1;
  // A half-turn with the stock symmetric string layout reverses both the
  // neck and the string numbers. The contact plane stays facing upward.
  const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
    mount?.yaw ?? (sign === 1 ? 0 : 180),
  );
  const anchor: IAutoMovieVector3 = mount?.point ?? { x: sign * (fret.x - board.x) / 2, y: 1.02, z: 0.34 };
  const frame: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.subtract(
      anchor,
      AutoMovieEngineQuaternion.rotateVector(rotation, fret),
    ),
    rotation,
  };
  const world = AutoMovieEngineRigidTransform.preparePoint(frame);
  const work: IAutoMovieMotionHumanWork[] = [];
  const posture: IAutoMovieMotionHumanPosture = mount?.joints === undefined
    ? REST
    : { ...REST, joints: { ...REST.joints, ...mount.joints } };
  const context: IAutoMovieMotionHumanActionContext = {
    ...motionActionContext(body, {}, {
      posture, offset: 4,
      props: [AutoMovieMotionHumanObject.prop("guitar", guitar, { ...frame, fixed: true })],
    }),
    work: (item: IAutoMovieMotionHumanWork): void => { work.push(item); },
  };
  const phases: IAutoMovieMotionHumanPhases<Instant> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
    context,
    {
      phases: [
        { name: "approach", length: 0.5, fixed: true },
        { name: "play", length: 1.5, fixed: true },
        { name: "return", length: 0.25, fixed: true },
      ],
    },
  ));
  const pitches: readonly number[] = sign === 1
    ? [64, 59, 55, 50, 45, 40]
    : [40, 45, 50, 55, 59, 64];
  const instrument: Fretted = {
    type: "fretted",
    prop: "guitar",
    frets: 20,
    stop: stopping,
    sound: "strum",
    strings: pitches.map((pitch: number, index: number) => ({
      site: `string${index + 1}`,
      pitch,
    })),
  };
  const input: IAutoMovieMotionFrameSample = {
    transform: frame,
    velocity: ZERO,
    angularVelocity: ZERO,
    acceleration: ZERO,
  };
  /** Read one stock string's independently authored line in guitar space. */
  function line(site: StringSite): { center: IAutoMovieVector3; direction: IAutoMovieVector3 } {
    const string: IAutoMovieAffordance = sites.get(site)!;
    return {
      center: string.frame.translation,
      direction: AutoMovieEngineQuaternion.rotateVector(
        string.frame.rotation,
        X,
      ),
    };
  }
  return {
    context,
    phases,
    instrument,
    work,
    stop(site: StringSite, fret: number): IAutoMovieVector3 {
      const { center, direction } = line(site);
      const x: number = sites.get(`fret${fret}`)!.frame.translation.x;
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        center,
        direction,
        (x - center.x) / direction.x,
      );
      return world({ ...point, y: point.y - 0.002 });
    },
    sound(site: StringSite): IAutoMovieVector3 {
      const { center, direction } = line(site);
      const projected: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(board, center),
        direction,
      );
      return world(
        AutoMovieEngineVector3.addScaled(center, direction, projected),
      );
    },
    display(part: IAutoMovieMotionHumanPreparedPart): (t: number) => IAutoMoviePose {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      }));
      const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const show = AutoMovieMotionHumanPosture.prepareDisplay(
        body,
        context.entry.pose,
      );
      return (t: number): IAutoMoviePose =>
        show(sample(t, [input], undefined, context.entry.posture));
    },
  };
}
type Instant = "start" | "approach" | "play" | "return" | "end";
type StringSite = `string${number}`;

type Fretted = Extract<IAutoMovieMotionHumanHand.IVoiceInstrument, { type: "fretted" }>;

/** Place a chosen fret centre at the named world point and heading. */
interface IGuitarVoiceMount {
  fret: number;
  yaw: number;
  point: IAutoMovieVector3;
  joints?: IAutoMovieMotionHumanPosture["joints"];
}

interface IGuitarVoiceFixture {
  context: IAutoMovieMotionHumanActionContext;
  phases: IAutoMovieMotionHumanPhases<Instant>;
  instrument: Fretted;
  work: readonly IAutoMovieMotionHumanWork[];
  stop(site: StringSite, fret: number): IAutoMovieVector3;
  sound(site: StringSite): IAutoMovieVector3;
  display(part: IAutoMovieMotionHumanPreparedPart): (t: number) => IAutoMoviePose;
}

const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
const REST: IAutoMovieMotionHumanPosture = {
  root: ZERO,
  yaw: 0,
  pitch: 0,
  roll: 0,
  limbs: {},
  joints: {
    leftUpperArm: [35, 22, 0],
    leftLowerArm: [75, 0, 0],
    rightUpperArm: [35, 22, 0],
    rightLowerArm: [75, 0, 0],
  },
};
