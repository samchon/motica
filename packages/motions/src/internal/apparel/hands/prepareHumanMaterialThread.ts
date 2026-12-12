import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanActionPlan } from "../../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { trajectoryArmGoal } from "../../arm-placement/trajectoryArmGoal";
import { HUMAN_BONES_ARMS } from "../../body-kinematics/HUMAN_BONES_ARMS";
import { HUMAN_HAND_OWN_BONES } from "../../hand-kinematics/HUMAN_HAND_OWN_BONES";
import { prepareRotation } from "../../hand-placement/human-hand/prepareRotation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { wardrobeFinding } from "./wardrobeFinding";
import type { IMaterialTimes } from "./prepare-human-material-thread/IMaterialTimes";
import { prepareRimPassage } from "./prepare-human-material-thread/prepareRimPassage";
import { prepareHumanThreadRoll } from "./prepareHumanThreadRoll";
import { prepareVerifyWardrobeGrip } from "./prepareVerifyWardrobeGrip";
import { prepareWardrobeArm } from "./prepareWardrobeArm";
import { prepareWardrobeGrip } from "./prepareWardrobeGrip";
import { prepareWardrobeHandPath } from "./prepareWardrobeHandPath";

/** Fit the free arm through an independently solved, held material rim. */
export function prepareHumanMaterialThread<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  material: IAutoMovieMotionHumanReach.IThreadMaterial<Instant>,
  { ready, opening, clear, end }: IMaterialTimes,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (props.limb !== "leftArm" && props.limb !== "rightArm")
return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "a material sleeve admits an arm passage",
    ));
  const limb: "leftArm" | "rightArm" = props.limb;
  const side: AutoMovieHumanSide = limb === "leftArm" ? "left" : "right";
  const { body, entry, offset }: IAutoMovieMotionHumanActionContext = context;
  if (entry.holds[side] !== undefined)
return refuseHumanMotion(wardrobeFinding(
      "side",
      side,
      "free the arm that threads the material rim",
    ));
  if (props.held !== undefined)
return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "keep the material grip in the holder's preceding solve",
    ));
  const domain: IAutoMovieMotionHumanProp.ISoftDomain | undefined =
    context.prop(props.garment).prop.soft;
  if (
    domain === undefined ||
    "lattice" in domain ||
    domain.rims?.[props.opening] === undefined
  )
return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "name a rim on the garment's indexed cloth",
    ));
  if (offset + ready < 0 || offset + clear > material.end)
return refuseHumanMotion(wardrobeFinding(
      "times",
      clear,
      "place the passage inside the garment's solved span",
    ));

  // Whether a bone belongs to the threading arm, shoulder to fingertips.
  function armBone(name: AutoMovieHumanoidBone): boolean {
    return (
      name.startsWith(side) &&
      (name === `${side}Shoulder` ||
        HUMAN_BONES_ARMS.includes(name) ||
        HUMAN_HAND_OWN_BONES.test(name.slice(side.length)))
    );
  }
  if (
    domain.anchors.some(
      ({ binding }): boolean =>
        binding?.kind === "actor-bone" &&
        binding.actor === context.subject &&
        armBone(binding.bone),
    ) ||
    domain.colliders.some(
      (collider): boolean =>
        collider.kind === "body-capsule" &&
        collider.actor === context.subject &&
        (armBone(collider.capsule.from) || armBone(collider.capsule.to)),
    )
  )
return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "solve the opening independently of the threading arm",
    ));

  const site: number = AutoMovieEngineFilmTolerance.SITE;
  const radius: number = Math.max(
    body.measure.handBreadth / 2,
    body.measure.forearmRadius,
    body.measure.upperArmRadius,
  ) + site;
  const grip: IAutoMovieVector3 =
    body.surfaces.sockets[side === "left" ? "gripLeft" : "gripRight"].point;
  // The canonical hand's longitudinal axis is X on both sides.
  const gripDepth: number = Math.abs(grip.x);
  const depth: number = Math.max(gripDepth, body.measure.hand - gripDepth) + site;
  const duration: number = clear - ready;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const crossingShare: number = share((opening - ready) / duration);
  if (crossingShare <= 0 || crossingShare >= 1)
return refuseHumanMotion(wardrobeFinding(
      "times",
      opening,
      "leave an approach and exit around the opening cue",
    ));
  const prepared = prepareRimPassage(
    material.read,
    offset,
    domain.solver.fixedStepDuration,
    { ready, opening, clear, end },
    radius,
  );
  if (!prepared.success) return prepared;
  const pass = prepared.value;
  // Scale the full stroke so its shorter side still clears the hand.
  const travel: number = depth / Math.min(crossingShare, 1 - crossingShare);
  const axial: number = props.direction === "off" ? -travel : travel;
  // The grip on the rim's guide centre, along the passage axis at a second.
  function position(t: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.addScaled(
      pass.centre(t),
      pass.normal,
      axial * (crossingShare - share((t - ready) / duration)),
    );
  }
  const orient = prepareRotation(side);
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle(pass.normal);
  const fingers: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    pass.normal,
    -1,
  );
  const rotations: IAutoMovieQuaternion[] = [
    0, 45, -45, 90, -90, 135, -135, 180,
  ].map((angle: number): IAutoMovieQuaternion =>
    orient({
      fingers,
      palm: AutoMovieEngineQuaternion.rotateVector(turn(angle), pass.edge),
    }),
  );
  const times: readonly number[] = [ready, opening, clear];
  const targets: IAutoMovieVector3[] = times.map(position);
  const fitted: ReturnType<ReturnType<typeof prepareHumanThreadRoll>> = prepareHumanThreadRoll(context, side)(
    targets,
    rotations,
  );
  const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(fitted.warnings ?? [])];
  if (!fitted.success) return warnings.length === 0 ? fitted : { ...fitted, warnings };
  const rotation: IAutoMovieQuaternion = fitted.value;
  const home: IAutoMovieRigidTransform = prepareWardrobeGrip(body, side)(
    entry.posture,
  );
  const approach = prepareWardrobeHandPath(home, {
    position: targets[0]!,
    rotation,
  });
  const path = (t: number): IAutoMovieRigidTransform =>
    t < ready ? approach(t / ready) : { position: position(t), rotation };
  const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(
    context,
    end,
    [],
  );
  const place = prepareWardrobeArm(body, base.posture, side, path, end, times);
  const posture = (t: number): IAutoMovieMotionHumanPosture => place(
    base.posture(t),
    t,
  );
  const verify = prepareVerifyWardrobeGrip(context, side, site);
  for (const [index, time] of times.entries()) {
    const failure = verify(posture(time), { position: targets[index]!, rotation }, context.offset + time);
    if (failure !== undefined) return warnings.length === 0 ? failure : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  const plan: IAutoMovieMotionHumanActionPlan = trajectoryArmGoal({
    context,
    side,
    span: { start: 0, ready, relax: end, end },
    rest: prepareHumanArmAnglesAngles(side)(entry.pose),
    plan: {
      ...base,
      posture,
      hands: [side],
      preparePosture: (channels) =>
        channels === undefined || channels.includes(limb)
          ? posture
          : base.posture,
      events: [
        { name: "opening", time: opening },
        { name: "clear", time: clear },
      ],
    },
  });
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(plan, context);
  warnings.push(...(placed.warnings ?? []));
  if (!placed.success) return { ...placed, value: null, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(placed.value, {
    name: `thread.${limb}`,
    channels: [limb],
    start: 0,
    end,
  });
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
