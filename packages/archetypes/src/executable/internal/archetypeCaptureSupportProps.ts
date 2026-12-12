import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineMath } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../../internal/seeded-parameters/readArchetypeOperation";

/**
 * Two-body towing consumers for visual inspection. The straight tandem limbers
 * are an authored kinematic demonstration, not a historical train or
 * ground-contact simulation; axle support lets its rigid body pitch to the
 * unchanged hook heights. The straight path makes both wheel travel distances
 * equal. The leader's wheels do not carry its pintle, so towing reads its
 * unchanged rest model along the trajectory; each displayed leader receives its
 * wheel pose only at the requested second.
 *
 * @returns Three supported towing branches: tandem limbers, a reverse field gun
 *   and a four-wheel wagon with its drawbar hinge.
 */
export function archetypeCaptureSupportProps(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  return {
    "towing-limbered-gun": (): IArchetypeCaptureSubject => limberedGun(limberLeader()),
    "towing-limbered-wagon": (): IArchetypeCaptureSubject => limberedWagon(limberLeader()),
    "towing-limbers": (): IArchetypeCaptureSubject => {
      const leader: ReturnType<typeof limberLeader> = limberLeader();
      const trailing: Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeCart.create({
          kind: "limber",
          id: "trailing-limber",
        }));
      const trailer: AutoMovieArchetypeRide.IRide<
        AutoMovieArchetypeCart.Affordance,
        AutoMovieArchetypeCart.Dimension
      > = requireArchetypeFixture(AutoMovieArchetypeRide.towed(leader, "pintle", trailing, "coupling", {
        support: readArchetypeOperation(AutoMovieArchetypeCart.towing(trailing)),
        pose: (
          state: AutoMovieArchetypeTrajectory.IState,
        ): Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =>
          rolling(trailing, state.progress),
      }));
      return {
        duration: leader.duration,
        instants: leader.instants,
        members: [
          {
            name: "coupled-limbers",
            at: (seconds: number): IArchetypeCaptureSupportPropsAtResult => {
              const front: AutoMovieArchetypeRide.ISample<
                AutoMovieArchetypeCart.Affordance,
                AutoMovieArchetypeCart.Dimension
              > = leader.at(seconds);
              const rear: AutoMovieArchetypeRide.ISample<
                AutoMovieArchetypeCart.Affordance,
                AutoMovieArchetypeCart.Dimension
              > = trailer.at(seconds);
              return {
                archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
                  "capture-towing-limbers",
                  "Authored tandem limber tow",
                  {
                    leader: {
                      archetype: rolling(front.archetype, front.trajectory.progress),
                      placement: front.placement,
                    },
                    trailer: {
                      archetype: rear.archetype,
                      placement: rear.placement,
                    },
                  },
                )),
              };
            },
          },
        ],
      };
    },
  };
}

/** Prepare the leading limber and its straight travel. */
function limberLeader(): AutoMovieArchetypeRide.IRide<
  AutoMovieArchetypeCart.Affordance,
  AutoMovieArchetypeCart.Dimension
> {
  const leading: Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
    requireArchetypeFixture(AutoMovieArchetypeCart.create({
      kind: "limber",
      id: "leading-limber",
    }));
  const road: AutoMovieArchetypeTrajectory.ITrajectory = {
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 12 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  };
  return readArchetypeOperation(AutoMovieArchetypeRide.along(leading, road));
}

/*
 * Public wheel articulations use circumference and equivalent [0,360) degrees,
 * preserving signed rolling without changing geometry.
 */
function rolling(
  cart: Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"],
  distance: number,
): Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  const angle: number = AutoMovieEngineMath.positiveModulo(
    (360 * distance) / (Math.PI * cart.dimensions.wheelDiameter!),
    360,
  );
  return requireArchetypeFixture(cart.articulate({ leftSpin: angle, rightSpin: angle }));
}

/*
 * The source field gun travels trail first, on its real axle and unchanged
 * limber socket.
 */
function limberedGun(
  leader: AutoMovieArchetypeRide.IRide<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
): IArchetypeCaptureSubject {
  const gun: Extract<ReturnType<typeof AutoMovieArchetypeCannon.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
    requireArchetypeFixture(AutoMovieArchetypeCannon.create({
      kind: "fieldGun",
    }));
  const follower: AutoMovieArchetypeRide.IRide<
    AutoMovieArchetypeCannon.Affordance,
    AutoMovieArchetypeCannon.Dimension
  > = requireArchetypeFixture(AutoMovieArchetypeRide.towed(leader, "pintle", gun, "limber", {
    support: readArchetypeOperation(AutoMovieArchetypeCannon.towing(gun)),
    pose: (
      state: AutoMovieArchetypeTrajectory.IState,
    ): Extract<ReturnType<typeof AutoMovieArchetypeCannon.create>, IAutoMovieResult.ISuccess<unknown>>["value"] => {
      const angle: number = AutoMovieEngineMath.positiveModulo(
        (-360 * state.progress) / (Math.PI * gun.dimensions.wheelDiameter!),
        360,
      );
      return requireArchetypeFixture(gun.articulate({ leftSpin: angle, rightSpin: angle }));
    },
  }));
  return {
    duration: leader.duration,
    instants: leader.instants,
    members: [
      {
        name: "limber-and-field-gun",
        at: (seconds: number): ILimberedGunAtResult => {
          const front: AutoMovieArchetypeRide.ISample<
            AutoMovieArchetypeCart.Affordance,
            AutoMovieArchetypeCart.Dimension
          > = leader.at(seconds);
          const rear: AutoMovieArchetypeRide.ISample<
            AutoMovieArchetypeCannon.Affordance,
            AutoMovieArchetypeCannon.Dimension
          > = follower.at(seconds);
          return {
            archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
              "capture-limbered-gun",
              "Actual field gun on its limber",
              {
                limber: {
                  archetype: rolling(front.archetype, front.trajectory.progress),
                  placement: front.placement,
                },
                cannon: {
                  archetype: rear.archetype,
                  placement: rear.placement,
                },
              },
            )),
          };
        },
      },
    ],
  };
}

/*
 * The four-wheel wagon steers and pitches only its declared drawbar while both
 * axles stay supported.
 */
function limberedWagon(
  leader: AutoMovieArchetypeRide.IRide<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
): IArchetypeCaptureSubject {
  const wagon: Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
    requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wagon" }));
  const follower: AutoMovieArchetypeRide.IRide<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  > = requireArchetypeFixture(AutoMovieArchetypeRide.towed(leader, "pintle", wagon, "coupling", {
    support: readArchetypeOperation(AutoMovieArchetypeCart.towing(wagon)),
    pose: (
      state: AutoMovieArchetypeTrajectory.IState,
    ): Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"] => {
      const front: number = AutoMovieEngineMath.positiveModulo(
        (360 * state.progress) /
          (Math.PI * wagon.dimensions.frontWheelDiameter!),
        360,
      );
      const rear: number = AutoMovieEngineMath.positiveModulo(
        (360 * state.progress) / (Math.PI * wagon.dimensions.wheelDiameter!),
        360,
      );
      return requireArchetypeFixture(wagon.articulate({
        frontLeftSpin: front,
        frontRightSpin: front,
        rearLeftSpin: rear,
        rearRightSpin: rear,
      }));
    },
  }));
  return {
    duration: leader.duration,
    instants: leader.instants,
    members: [
      {
        name: "limber-and-wagon",
        at: (seconds: number): ILimberedWagonAtResult => {
          const front: AutoMovieArchetypeRide.ISample<
            AutoMovieArchetypeCart.Affordance,
            AutoMovieArchetypeCart.Dimension
          > = leader.at(seconds);
          const rear: AutoMovieArchetypeRide.ISample<
            AutoMovieArchetypeCart.Affordance,
            AutoMovieArchetypeCart.Dimension
          > = follower.at(seconds);
          return {
            archetype: requireArchetypeFixture(AutoMovieArchetypeAssembly.of(
              "capture-limbered-wagon",
              "Actual wagon drawbar on a limber",
              {
                limber: {
                  archetype: rolling(front.archetype, front.trajectory.progress),
                  placement: front.placement,
                },
                wagon: { archetype: rear.archetype, placement: rear.placement },
              },
            )),
          };
        },
      },
    ],
  };
}

interface IArchetypeCaptureSupportPropsAtResult {
  archetype: AutoMovieArchetype;
}

interface ILimberedGunAtResult {
  archetype: AutoMovieArchetype;
}

interface ILimberedWagonAtResult {
  archetype: AutoMovieArchetype;
}
