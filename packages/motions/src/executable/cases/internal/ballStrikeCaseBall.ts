import { AutoMovieArchetypeSphericalBall } from "@automovie/archetypes";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/*
 * A ball as a prop: the archetype's affordances, collider and rigid body, its
 * sphere's centre placed where `place` puts it for the ball's radius.
 * Parameter place: The centre, world metres, for a radius.
 * Parameter kind: The ball; a football when absent.
 * Returns: The ball, its radius and its centre.
 */
export function ballStrikeCaseBall(
  place: (radius: number) => IAutoMovieVector3,
  kind: AutoMovieArchetypeSphericalBall.Kind = "football",
): IAutoMovieResult<IBallCaseProp, IAutoMovieArchetypeError, null> {
  const authored = AutoMovieArchetypeSphericalBall.create({
    id: "ball",
    kind,
  });
  if (!authored.success) return { ...authored, value: null };
  const model = authored.value;
  const shapes = model.shapes();
  const [shape] = shapes;
  if (shape?.kind !== "sphere") throw new Error(`Expected a ${kind} sphere`);
  const centre: IAutoMovieVector3 = place(shape.radius);
  const value: IBallCaseProp = {
    radius: shape.radius,
    centre,
    prop: {
      subject: "ball",
      frame: {
        position: AutoMovieEngineVector3.subtract(
          centre,
          shape.transform.position,
        ),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      affordances: model.affordances,
      shapes,
      body: model.body,
    },
  };
  return { ...authored, value };
}

interface IBallCaseProp {
  prop: IAutoMovieMotionHumanProp;
  radius: number;
  centre: IAutoMovieVector3;
}
