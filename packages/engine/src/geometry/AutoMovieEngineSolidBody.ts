import type {
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { solidBodyCreate } from "../internal/solid-body/solidBodyCreate";
import { solidBodyDraw } from "../internal/solid-body/solidBodyDraw";
import { solidBodyEnded } from "../internal/solid-body/solidBodyEnded";
import { solidBodyMergeAtlas } from "../internal/solid-body/solidBodyMergeAtlas";
import { solidBodyPublish } from "../internal/solid-body/solidBodyPublish";

/**
 * A solid built by merges and diffs, as trimmed faces that share their
 * boundaries: the base, every blend and every part, each a surface with its
 * trim cycles in its own chart (`AutoMovieEngineSolidCycle`), the shared
 * boundary vertices held once in the body's mesh.
 *
 * A merge ({@link merge}) traces its part against the body as an atlas
 * ({@link atlas}), so its curve and its host rail cross from face to face (the
 * thigh against the trunk and the gluteal mass, a malleolus on the
 * shank-to-foot blend, the second breast against the first). It adds the blend
 * face (the join's blend chain, its two rails its station-end cycles), gives
 * the part face its rail cycle (a part merged again at its other end keeps
 * both, a limb merged at its root and at its foot), and trims every host face
 * the host rail runs over: a rail on one face adds its loop, a rail that
 * crosses faces is clipped into each face it runs on
 * (`AutoMovieEngineSolidClip`). Where two blends meet (the perineum, the webs,
 * the cleavage), the later merge's rail simply runs over the earlier blend
 * face, so no corner needs its own patch.
 *
 * {@link draw} tessellates every face on its own grid trimmed by its cycles
 * (`AutoMovieEngineSolidMesh.face`), shared boundaries vertex for vertex.
 */
export namespace AutoMovieEngineSolidBody {
  /**
   * A body of base faces, untrimmed.
   *
   * @param name Name in diagnostics.
   * @param faces The base faces.
   * @returns The body.
   */
  export function create(
    name: string,
    faces: IAutoMovieSolidBody.IFaceInput[],
  ): IAutoMovieSolidBody.IBody {
    return solidBodyCreate(name, faces);
  }

  /**
   * The body as an atlas of its faces, leaving one out (the part of a merge
   * that is already a face).
   *
   * @param body The body.
   * @param without A face index to leave out, or -1.
   * @returns The atlas and the body index of each atlas face.
   */
  export function atlas(
    body: IAutoMovieSolidBody.IBody,
    without: number = -1,
  ): IAutoMovieSolidBody.IAtlasResult {
    return solidBodyMergeAtlas(body, without);
  }

  /**
   * Tessellate every face.
   *
   * @param body The body; its mesh receives the triangles.
   * @returns The admitted native boundaries by face, with any refused faces
   *   reported alongside the usable draw.
   */
  export function draw(
    body: IAutoMovieSolidBody.IBody,
  ): IAutoMovieResult<IAutoMovieSolidMesh.IOpen[][], IAutoMovieSolidMesh.IDrawError> {
    return solidBodyDraw(body);
  }

  /**
   * A body as data: the vertices its cycles use, renumbered as points.
   *
   * @param body The body, its faces' surfaces named after their chains.
   * @returns The published body.
   */
  export function publish(
    body: IAutoMovieSolidBody.IBody,
  ): IAutoMovieSolidBody.IPublished {
    return solidBodyPublish(body);
  }

  /**
   * Whether a face's end is already trimmed or shared.
   *
   * @param body The body.
   * @param index The face's index.
   * @param kind The end.
   * @returns Whether one of the face's cycles bounds that end.
   */
  export function ended(
    body: IAutoMovieSolidBody.IBody,
    index: number,
    kind: "start" | "end",
  ): boolean {
    return solidBodyEnded(body, index, kind);
  }
}
