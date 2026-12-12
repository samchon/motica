import {
  AutoMovieEngineEntity,
  type AutoMovieEngineMotionSail,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionSail } from "@automovie/motions";

import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundEntityLaw } from "../structures/IPlaygroundEntityLaw";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

type Sailing = Extract<IPlaygroundEntityLaw, ISailLawName>;

/** Project the prepared hull attitude and boom angles onto the stock dinghy. */
export function playgroundSail(
  law: Sailing,
  model: SceneArchetype.Model,
  placement: IAutoMovieRigidTransform,
  displayEnd: number,
): IAutoMovieResult<IAutoMovieMotionEntityPlan, IAutoMovieConstraintError, IAutoMovieMotionEntityPlan | null> {
  const { beam, length } = model.dimensions;
  if (!SceneArchetype.physical(model) || beam === undefined || length === undefined)
    return PlaygroundConstraintRefusal.unavailable(
      law.subject, "entityMotion.laws.subject", model.id,
      `${law.name} needs the stock sailing hull's beam and length.`,
      "Place a stock sailing hull that declares beam, length and mass.",
    );
  const entity = AutoMovieEngineEntity.fromModel(model);
  const mass: number = model.properties.mass;
  const place = AutoMovieEngineRigidTransform.prepareCompose(placement);
  const attitude = AutoMovieEngineQuaternion.prepareFromEuler();
  const rad: number = AutoMovieEngineQuaternion.DEG2RAD;

  function plan(
    end: number,
    pose: (t: number) => IAutoMovieMotionPose,
    instants: IAutoMovieMotionEntityPlan["instants"] = [],
  ): IAutoMovieMotionEntityPlan {
    return {
      entity, start: 0, end, cycles: [], instants,
      pose: (time: number): IAutoMovieMotionPose => pose(Math.max(0, Math.min(end, time))),
      rate: () => null,
    };
  }
  function pose(
    position: IAutoMovieVector3,
    yaw: number,
    heel: number,
    trim: number,
    travels: Record<string, number>,
  ): IAutoMovieMotionPose {
    return {
      root: place({ position, rotation: attitude({ x: -trim, y: yaw, z: heel, order: "YXZ" }) }),
      links: {}, travels,
    };
  }
  function sailing(
    props: Extract<Sailing, ISailTurnName>["params"]["before"],
  ): AutoMovieEngineMotionSail.ISail {
    const { hull, payload, ...input } = props;
    return { ...input, hull: { ...hull, beam: beam!, length: length!, mass: mass + payload } };
  }
  function velocity(
    state: AutoMovieEngineMotionSail.ISteady,
    heading: number,
  ): IAutoMovieVector3 {
    const drift: number = state.speed * Math.tan(state.leeway * rad);
    const sin: number = Math.sin(heading * rad);
    const cos: number = Math.cos(heading * rad);
    return { x: state.speed * sin + drift * cos, y: 0, z: state.speed * cos - drift * sin };
  }

  switch (law.name) {
    case "AutoMovieMotionSail.steady": {
      const { end, ...input } = law.params;
      const result = AutoMovieMotionSail.steady(sailing(input));
      if (!result.success) return { ...result, value: null };
      const steady = result.value;
      const { heel, boom } = steady;
      const { x, z } = velocity(steady, input.heading);
      return {
        ...result,
        value: plan(end, (seconds) =>
          pose({ x: x * seconds, y: 0, z: z * seconds }, input.heading, heel, 0, { boom: -boom }),
        ),
      };
    }
    case "AutoMovieMotionSail.plane": {
      const { end, payload, ...input } = law.params;
      const result = AutoMovieMotionSail.plane({ ...input, beam, mass: mass + payload });
      if (!result.success) return { ...result, value: null };
      const { rise, trim } = result.value;
      return {
        ...result,
        value: plan(end, (seconds) =>
          pose({ x: 0, y: rise, z: seconds * input.speed }, 0, 0, trim, {}),
        ),
      };
    }
    case "AutoMovieMotionSail.turn": {
      const result = AutoMovieMotionSail.turn({ ...law.params, before: sailing(law.params.before) });
      if (!result.success) return { ...result, value: null };
      const turn = result.value;
      const { crossing, at } = turn;
      const end: number = Math.min(displayEnd, turn.end);
      // Integrate the turning velocity once. Seeking reads the prefix and at
      // most one final step; the SDK still supplies the attitude at the exact second.
      const steps: number = Math.max(1, Math.ceil(end * 48));
      const width: number = end / steps;
      const positions: IAutoMovieVector3[] = [{ x: 0, y: 0, z: 0 }];
      for (let step: number = 0; step < steps; step++)
        positions.push(advance(positions[step]!, step * width, width));
      const playback = plan(end, (seconds) => {
        const index: number = Math.min(steps, Math.floor(seconds / width));
        const state = at(seconds);
        return pose(
          advance(positions[index]!, index * width, seconds - index * width),
          state.heading, state.heel, 0, { boom: -state.boom },
        );
      }, [{ name: "boom crosses", time: crossing }]);
      return { ...result, value: playback };

      function advance(from: IAutoMovieVector3, start: number, duration: number): IAutoMovieVector3 {
        const state = at(start + duration / 2);
        const motion = velocity(state, state.heading);
        return { x: from.x + motion.x * duration, y: 0, z: from.z + motion.z * duration };
      }
    }
  }
}

export interface ISailLawName {
  name: "AutoMovieMotionSail.steady" | "AutoMovieMotionSail.turn" | "AutoMovieMotionSail.plane";
}

interface ISailTurnName {
  name: "AutoMovieMotionSail.turn";
}
