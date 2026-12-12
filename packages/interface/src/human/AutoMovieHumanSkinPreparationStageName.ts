/**
 * One stage of a realistic Human skin preparation, in the order it runs.
 *
 * - `skeleton`: derive joints, axes and rest bones from the segment frames.
 * - `coordinates`: normalize each vertex's station per surface owner.
 * - `weights`: evaluate the shape-invariant weights at every vertex.
 * - `weld`: share weights across seam copies.
 * - `smoothing`: diffuse weights over the mesh graph.
 * - `normals`: area-weighted vertex normals of the rest skin.
 * - `bodyTransfer`: register HM08 and transfer the body weights, filling
 *   unmatched regions from their trusted boundaries.
 * - `bodyWeights`: share transferred joint weights among the body helpers.
 * - `eyes`: eye globe parts.
 * - `faceBinding`: bind MakeHuman's HM08 face to the skin and carry its
 *   `head` and `jaw` weights onto the face.
 * - `lining`: fill the mouth's lining between the fornices harmonically.
 * - `physical`: physical vertex sources of the seam groups.
 * - `correctives`: joint-driven corrective targets.
 * - `faceUnits`: MakeHuman's face targets carried from HM08, and the jaw
 *   channels' joint motions and targets.
 * - `mouth`: teeth, gum and tongue parts and the lining's vertex colours.
 * - `contact`: implicit skinning's region fields, the single-joint contacts
 *   baked as driven targets and the multi-joint contacts left to the pose.
 * - `bodyStrain`: measure one screening radius per joint on the driven body.
 * - `model`: assemble the model, bind its readers and fit tongue contacts
 *   to the moving mouth lining.
 */
export type AutoMovieHumanSkinPreparationStageName =
  | "skeleton"
  | "coordinates"
  | "weights"
  | "weld"
  | "smoothing"
  | "normals"
  | "bodyTransfer"
  | "bodyWeights"
  | "eyes"
  | "faceBinding"
  | "lining"
  | "physical"
  | "correctives"
  | "faceUnits"
  | "mouth"
  | "contact"
  | "bodyStrain"
  | "model";
