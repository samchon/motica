import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePose,
} from "@automovie/interface";
import { AutoMovieRenderHumanPolygon } from "@automovie/render";
import * as THREE from "three";

/*
 * The polygon man of one canonical Human body, drawn by the renderer's polygon
 * builder and posed from canonical poses.
 *
 * The builder reads Human's registered frame, so the drawing takes
 * `AutoMovieHumanCanonicalBody.prepareDisplay` (the T-pose bones and placements
 * reflected back) and sits under a group carrying
 * `AutoMovieHumanCanonicalBody.REFLECTION`, which shows it in the canonical
 * world; three.js reverses winding for that mirrored matrix, so faces keep
 * their orientation. The drawing is the bare polygon body.
 */
export class MotionCaptureFigure {
  /*
   * The figure root, in the canonical world.
   */
  public readonly object: THREE.Group;

  private readonly drawing: AutoMovieRenderHumanPolygon.IDrawing;

  private readonly display: IAutoMovieHumanCanonicalBody.IDisplay;

  /*
   * Build the drawing of a body.
   * Parameter body: The canonical body.
   * Parameter color: Optional colour of every part.
   */
  public constructor(body: IAutoMovieHumanCanonicalBody.IBody, color?: number) {
    this.display = AutoMovieHumanCanonicalBody.prepareDisplay(body);
    const bones: IAutoMovieHumanBindBone[] = this.display.bones;
    this.drawing = AutoMovieRenderHumanPolygon.build(
      {
        bones,
        posed: bones.map(
          (bone: IAutoMovieHumanBindBone): IAutoMovieHumanBonePlacement => ({
            bone: bone.bone,
            position: { x: bone.position[0], y: bone.position[1], z: bone.position[2] },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          }),
        ),
      },
      {
        profile: body.profile,
        ...(color === undefined
          ? {}
          : {
              partColors: Object.fromEntries(
                bones.map((bone: IAutoMovieHumanBindBone): [string, number] => [
                  bone.bone,
                  color,
                ]),
              ),
            }),
      },
    );
    this.object = new THREE.Group();
    this.object.matrixAutoUpdate = false;
    this.object.matrix.fromArray([...AutoMovieHumanCanonicalBody.REFLECTION]);
    this.object.add(this.drawing.object);
  }

  /*
   * Prepare the displayed bone placements for the capture's fixed samples.
   * Parameter poses: The canonical poses in sample order.
   * Returns: The reader that installs a prepared sample on the drawing.
   */
  public prepare(poses: readonly IAutoMoviePose[]): (index: number) => void {
    const samples: Parameters<
      AutoMovieRenderHumanPolygon.IDrawing["setPose"]
    >[0][] = poses.map((pose: IAutoMoviePose) => ({
      posed: this.display.posed(pose),
      ...(pose.compression === undefined
        ? {}
        : { compression: pose.compression }),
    }));
    return (index: number): void => {
      this.drawing.setPose(samples[index]!);
      this.object.updateMatrixWorld(true);
    };
  }

  /*
   * Release the drawing.
   */
  public dispose(): void {
    this.drawing.dispose();
  }
}
