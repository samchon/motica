import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionTarget,
  IAutoMoviePose,
  IAutoMovieRandom,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
} from "../../../index";
import type { HumanAimReader } from "../../human-performance-aim/HumanAimReader";
import { prepareNoneAim } from "../../human-performance-aim/prepare-human-aim-target/prepareNoneAim";
import { preparePointAim } from "../../human-performance-aim/prepare-human-aim-target/preparePointAim";
import { prepareSelfAim } from "../../human-performance-aim/prepare-human-aim-target/prepareSelfAim";
import { readHumanRegionTangent } from "../../human-performance-aim/prepare-human-aim-target/readHumanRegionTangent";
import { prepareHumanAimPerformer } from "../../human-performance-aim/prepareHumanAimPerformer";
import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";
import { readHumanPerformerBinding } from "../../human-performance-reading/readHumanPerformerBinding";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { refuseHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Isolate an action from performance placement.
 *
 * By default the performer stands at rest at the origin facing +Z, with both
 * feet planted. Scene reads require the corresponding option. Random draws
 * replay by take seed, subject, occurrence and channel.
 */
export function motionActionContext<P extends object>(
  body: IAutoMovieMotionHumanBody,
  params: P,
  options: motionActionContext.IOptions = {},
): IAutoMovieMotionHumanActionContext<P> {
  const rest: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const subject: string = options.subject ?? "a";
  const seed: string = options.seed ?? "unit";
  const offset: number = options.offset ?? 0;
  const skill: IAutoMovieMotionHumanSkill = motionActionContext.skill(
    2 / 3,
    seed,
  );
  const standing: AutoMovieMotionHumanPerformance | undefined =
    options.posture === undefined
      ? new AutoMovieMotionHumanPerformance({
          seed,
          performers: [
            {
              subject,
              body,
              at: options.at ?? rest,
              yaw: options.yaw ?? 0,
              proficiency: { type: "level", level: "trained" },
            },
          ],
          composition: { type: "sequence", parts: [] },
        })
      : undefined;
  const posture: IAutoMovieMotionHumanPosture =
    options.posture ?? standing!.posture(subject)(0);
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body);
  const pose: IAutoMoviePose =
    options.pose ??
    (standing === undefined ? display(posture) : standing.pose(subject)(0));
  const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(pose);
  const holds: IAutoMovieMotionHumanEntryState["holds"] = options.holds ?? {};
  const carried: motionActionContext.IOptions["carried"] = options.carried;
  const props: readonly IAutoMovieMotionHumanPropReader[] =
    options.props?.map(
      (prop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanPropReader => {
        const placement: IAutoMovieRigidTransform | undefined =
          entryPropFrame(prop);
        const frame: IAutoMovieRigidTransform = placement ?? prop.frame;
        const placed: IAutoMovieMotionHumanProp =
          placement === undefined ? prop : { ...prop, frame };
        return {
          prop: placed,
          frame:
            placed.motion?.bind(placed) ??
            ((): IAutoMovieRigidTransform => frame),
        };
      },
    ) ?? [];
  const partners: readonly IPartnerReader[] =
    options.partners?.map(preparePartner) ?? [];
  const meeting: IAutoMovieMotionHumanActionContext["meeting"] =
    options.meeting ?? ((): never => refuse("meeting"));

  /** Use the displayed ankle as a stationary plant. */
  function foot(
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanEntryState.IFoot {
    const bone: IAutoMovieResolvedBone =
      bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    return {
      ankle: bone.worldPosition,
      rotation: bone.worldRotation,
      planted: true,
      velocity: rest,
      acceleration: rest,
      spin: rest,
    };
  }

  /** Place the grip or wear offset on the entry bone. */
  function entryPropFrame(
    prop: IAutoMovieMotionHumanProp,
  ): IAutoMovieRigidTransform | undefined {
    const left: IAutoMovieRigidTransform | undefined = carried?.left;
    if (left !== undefined && holds.left === prop.subject)
      return onBone("leftHand", left);
    const right: IAutoMovieRigidTransform | undefined = carried?.right;
    if (right !== undefined && holds.right === prop.subject)
      return onBone("rightHand", right);
    const worn: IAutoMovieMotionHumanProp["worn"] = prop.worn;
    return worn?.subject === subject
      ? onBone(worn.bone, worn.offset)
      : undefined;
  }

  /** Express a fixed bone-local offset in world coordinates. */
  function onBone(
    name: AutoMovieHumanoidBone,
    local: IAutoMovieRigidTransform,
  ): IAutoMovieRigidTransform {
    const { worldPosition, worldRotation }: IAutoMovieResolvedBone =
      bones[AutoMovieEngineBoneIndex[name]]!;
    return {
      position: AutoMovieEngineVector3.add(
        worldPosition,
        AutoMovieEngineQuaternion.rotateVector(worldRotation, local.position),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(
        worldRotation,
        local.rotation,
      ),
    };
  }

  /** Bind a prop when its subject is requested. */
  function prop(name: string): IAutoMovieMotionHumanPropReader {
    const read = props.find((candidate) => candidate.prop.subject === name);
    if (read === undefined)
      throw refuseHumanMissing("prop", name, props.map(({ prop }) => prop.subject));
    return read;
  }

  /** Bind a partner when its subject is requested. */
  function performer(name: string): IAutoMovieMotionHumanPerformerReader {
    const partner = partners.find((other: IPartnerReader): boolean => other.subject === name);
    if (partner === undefined)
      throw refuseHumanMissing("performer", name, partners.map(({ subject }) => subject));
    return partner.reader;
  }

  // The aiming performer as a performance's action context binds them
  // (`prepareHumanContext`), their bones resolved from a posture's display.
  const aiming: IAutoMovieMotionHumanPerformanceAim.IOwn =
    prepareHumanAimPerformer(
      body,
      () =>
        (shown: IAutoMovieMotionHumanPosture): IAutoMovieResolvedBones =>
          body.poseResolution.resolveMap(display(shown)),
      subject,
    );

  /**
   * Attach the target to its fixed point, prop site or partner region. A
   * point, the performer's own region and no target are read by the
   * performance's own readers on the entry posture, as an action context
   * reads them.
   */
  function prepareAim(
    target: IAutoMovieMotionTarget,
  ): ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]> {
    if (
      target.kind === "point" ||
      target.kind === "self" ||
      target.kind === "none"
    ) {
      const read: HumanAimReader =
        target.kind === "point"
          ? preparePointAim(target, aiming)
          : target.kind === "self"
            ? prepareSelfAim(aiming, target.region)
            : prepareNoneAim(target, aiming);
      return (t: number): ReturnType<HumanAimReader> =>
        read(t, posture);
    }
    if (target.kind === "person") {
      if (target.subject === subject) {
        const self: HumanAimReader = prepareSelfAim(aiming, target.region, target.tangent);
        return (t: number): ReturnType<HumanAimReader> => self(t, posture);
      }
      const bound: ReturnType<typeof readHumanPerformerBinding> =
        readHumanPerformerBinding({ performer }, target.subject);
      if (!bound.success) return (t: number): ReturnType<HumanAimReader> =>
        locateHumanFrameFailure(bound, subject, t);
      const other: IAutoMovieMotionHumanPerformerReader = bound.value;
      // The region's point, or the point its tangent lays beside it, as the
      // performance's aim reads it.
      const selected: ReturnType<typeof readHumanRegionTangent> = readHumanRegionTangent(
        other.body,
        target.region,
        target.tangent,
      );
      if (!selected.success) return (t: number): ReturnType<HumanAimReader> =>
        locateHumanFrameFailure(selected, subject, t);
      const frame: IAutoMovieHumanoidSurfaces.IFrame | undefined = selected.value;
      if (frame === undefined) return (t: number): ReturnType<HumanAimReader> =>
        refuseHumanMotion({
          kind: "parameter", axis: "target.region", value: target.region,
          feasible: { kind: "alternatives", values: Object.keys(other.body.surfaces.regions) },
          reason: `${target.subject} has no region named ${target.region}`,
          fix: "aim at one of the regions the body declares",
        }, t);
      const index: number = AutoMovieEngineBoneIndex[frame.bone];
      const readBones: (t: number) => IAutoMovieResolvedBones =
        other.prepareBones([frame.bone]);
      const place: ReturnType<
        typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal
      > =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
          frame,
        );
      return (t: number): ReturnType<HumanAimReader> =>
        ({ ...selected, value: place(readBones(t)[index]!) });
    }
    const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding({ prop }, target.subject);
    if (!bound.success) return (t: number): ReturnType<HumanAimReader> =>
      locateHumanFrameFailure(bound, subject, t);
    const read: IAutoMovieMotionHumanPropReader = bound.value;
    const local: IAutoMovieMotionHumanProp.IPointsEntry | undefined = read.prop.points[target.point];
    if (local === undefined) return (t: number): ReturnType<HumanAimReader> =>
      refuseHumanMotion({
        kind: "affordance", axis: "target", value: `${target.subject}.${target.point}`,
        feasible: { kind: "alternatives", values: Object.keys(read.prop.points) },
        reason: `prop ${target.subject} has no point named ${target.point}`,
        fix: "aim at a point the prop declares",
      }, t);
    const place: ReturnType<typeof placePropPoint> = placePropPoint(local);
    if (read.prop.motion === undefined) {
      const result: IAutoMovieMotionHumanPerformanceAim.IResult = place(
        read.prop.frame,
      );
      return (): ReturnType<HumanAimReader> => ({ success: true, value: result });
    }
    return (t: number): ReturnType<HumanAimReader> =>
      ({ success: true, value: place(read.frame(t)) });
  }

  return {
    subject,
    body,
    params,
    skill,
    ...(options.handover === undefined ? {} : { handover: options.handover }),
    ...(options.tempo === undefined ? {} : { tempo: options.tempo }),
    entry: {
      time: offset,
      pose,
      velocity: {
        joints: [],
        spins: [],
        linear: options.velocity ?? rest,
        angular: rest,
      },
      acceleration: rest,
      posture,
      feet: { left: foot("left"), right: foot("right") },
      supports: options.supports ?? [
        { part: "leftFoot", kind: "plant", support: { kind: "ground" } },
        { part: "rightFoot", kind: "plant", support: { kind: "ground" } },
      ],
      base: options.base ?? { kind: "standing" },
      holds,
      uses: options.uses ?? {},
    },
    offset,
    prepareAim,
    action: (anchor: string): ReturnType<IAutoMovieMotionHumanActionContext["action"]> => {
      const value: IAutoMovieMotionHumanPlacedAction | undefined = options.actions?.[anchor];
      return value === undefined ? refuseHumanMotion({
        kind: "participant",
        axis: "anchor",
        value: anchor,
        reason: `A unit context reads no placed action ${anchor}`,
        fix: "Supply a placed action for the anchor.",
      }) : { success: true, value };
    },
    performer,
    prop,
    meeting,
    cue: (): ReturnType<IAutoMovieMotionHumanActionContext["cue"]> => ({ success: true, value: [] }),
    obstacles: () => [],
    random: motionActionContext.random(seed, subject, "unit", 1),
    series: (channel: string): IAutoMovieMotionHumanActionContext.ISeries => ({
      random: AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed(
          seed,
          subject,
          "unit",
          "series",
          channel,
        ),
      ),
      index: 1,
    }),
  };
}

/** A partner bound to its synthetic plan. */
interface IPartnerReader {
  subject: string;
  reader: IAutoMovieMotionHumanPerformerReader;
}

/** Hold the partner at the nearest endpoint outside its plan. */
function preparePartner({
  subject,
  body,
  plan,
}: motionActionContext.IPartner): IPartnerReader {
  const { end, posture: sample }: IAutoMovieMotionHumanActionPlan = plan;
  /** The partner's action begins at film zero. */
  function posture(t: number): IAutoMovieMotionHumanPosture {
    return sample(Math.min(end, Math.max(0, t)));
  }
  return {
    subject,
    reader: {
      body,
      prepareBones(
        requested?: readonly AutoMovieHumanoidBone[],
      ): (t: number) => IAutoMovieResolvedBones {
        const display: ReturnType<
          typeof AutoMovieMotionHumanPosture.prepareDisplay
        > = AutoMovieMotionHumanPosture.prepareDisplay(body);
        const demand: IAutoMovieSkeletonPoseResolution.IBoneDemand | undefined =
          requested === undefined
            ? undefined
            : body.poseResolution.prepareBones(requested);
        return demand === undefined
          ? (t: number): IAutoMovieResolvedBones =>
              body.poseResolution.resolveMap(display(posture(t)))
          : (t: number): IAutoMovieResolvedBones =>
              demand.map(display(posture(t)));
      },
      root(t: number): IAutoMovieMotionHumanActionContext.IRoot {
        const { root, yaw }: IAutoMovieMotionHumanPosture = posture(t);
        return { position: root, yaw };
      },
      posture,
    },
  };
}

/** Place a fixed prop point and its normal on a world frame. */
function placePropPoint(
  local: IAutoMovieMotionHumanProp.IPointsEntry,
): (
  frame: IAutoMovieRigidTransform,
) => IAutoMovieMotionHumanPerformanceAim.IResult {
  return (
    frame: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanPerformanceAim.IResult => ({
    point: AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, local.point),
    ),
    normal: AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      local.normal,
    ),
  });
}

/** Identify a scene input the fixture did not supply. */
function refuse(what: string): never {
  throw new Error(`A unit context reads no ${what}`);
}

/** Prepare the fixture's entry, display and draw inputs. */
export namespace motionActionContext {
  /** Use the same proficiency for every axis. */
  export function skill(p: number, seed: string): IAutoMovieMotionHumanSkill {
    return {
      p,
      seed,
      axes: {
        timing: p,
        path: p,
        balance: p,
        guard: p,
        power: p,
        speed: p,
        recovery: p,
        reaction: p,
        anticipation: p,
        sequencing: p,
      },
    };
  }

  /** Give each channel a fresh stream keyed to the occurrence. */
  export function random(
    seed: string,
    subject: string,
    action: string,
    instance: number,
  ): IAutoMovieMotionHumanActionContext["random"] {
    const occurrence: string = String(instance);
    return (channel: string): IAutoMovieRandom =>
      AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed(
          seed,
          subject,
          action,
          occurrence,
          channel,
        ),
      );
  }

  /** Read the isolated pose and its canonical bone slots. */
  export function prepareDisplay(
    body: IAutoMovieMotionHumanBody,
  ): (posture: IAutoMovieMotionHumanPosture) => IDisplay {
    const display: ReturnType<
      typeof AutoMovieMotionHumanPosture.prepareDisplay
    > = AutoMovieMotionHumanPosture.prepareDisplay(body);
    return (posture: IAutoMovieMotionHumanPosture): IDisplay => {
      const pose: IAutoMoviePose = display(posture);
      return { pose, bones: body.poseResolution.resolveMap(pose) };
    };
  }

  /** One displayed posture with its forward kinematics. */
  export interface IDisplay {
    pose: IAutoMoviePose;
    bones: IAutoMovieResolvedBones;
  }

  /** Enter at the preceding plan's last posture, standing if it has no base. */
  export function after<P extends object>(
    body: IAutoMovieMotionHumanBody,
    before: IAutoMovieMotionHumanActionPlan,
    params: P,
    options: Omit<IOptions, "posture" | "base"> = {},
  ): IAutoMovieMotionHumanActionContext<P> {
    return motionActionContext(body, params, {
      ...options,
      posture: before.posture(before.end),
      base: before.base ?? { kind: "standing" },
    });
  }

  /** A partner whose plan begins at film zero. */
  export interface IPartner {
    subject: string;
    body: IAutoMovieMotionHumanBody;
    plan: IAutoMovieMotionHumanActionPlan;
  }

  /** Override the default entry or supply the scene an action reads. */
  export interface IOptions {
    /** The floor point in world metres. The origin when absent. */
    at?: IAutoMovieVector3;

    /** Heading in degrees about +Y. Zero faces +Z. */
    yaw?: number;

    /** Quiet standing at the given floor point and heading when absent. */
    posture?: IAutoMovieMotionHumanPosture;

    /** Supply the displayed entry pose if the test controls its joint fit. */
    pose?: IAutoMoviePose;

    /** Standing when absent. */
    base?: IAutoMovieMotionHumanBase;

    /** Defaults to `"a"`. */
    subject?: string;

    /** Read at their declared frames unless carried, worn or self-moving. */
    props?: readonly IAutoMovieMotionHumanProp[];

    partners?: readonly IPartner[];

    /** Root velocity in metres per second. At rest when absent. */
    velocity?: IAutoMovieVector3;

    /** Both feet on the ground when absent. */
    supports?: IAutoMovieMotionHumanEntryState["supports"];

    /** Both hands free when absent. */
    holds?: IAutoMovieMotionHumanEntryState["holds"];

    /** Grip offsets in the entry hand frames. */
    carried?: Partial<Record<AutoMovieHumanSide, IAutoMovieRigidTransform>>;

    uses?: IAutoMovieMotionHumanEntryState["uses"];

    /** Earlier actions indexed by anchor. */
    actions?: Readonly<Record<string, IAutoMovieMotionHumanPlacedAction>>;

    meeting?: IAutoMovieMotionHumanActionContext["meeting"];

    /** Defaults to `"unit"`. */
    seed?: string;

    /** Film second corresponding to action zero. */
    offset?: number;

    handover?: IAutoMovieMotionHumanActionContext["handover"];

    tempo?: number;
  }
}
