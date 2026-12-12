# src/capture/buildHumanCaptureVisemeMatrix.ts#buildHumanCaptureVisemeMatrix

## @evidence contracts/development/common.md#meaningful-documentation

The subject supplies the prepared skin, its rest anatomy and a square perspective camera. Its first 60 frames show all 15 visemes in four views each. The next 48 frames sample the same speaker's phoneme timeline at 24 fps. Four final views turn the jaw to its skeleton’s flexion limit. The camera stays aimed at the resting stomion. Inspection of a front still records distances in millimetres and counts tongue vertices on the wrong side of the lining or at its open boundary. A refused pose update throws with the skin instance's reason.

## @evidence contracts/development/implementation.md#principled-implementation

The stills use silence followed by the jaw rig's spoken visemes. The phrase goes through the engine's IPA mapping, speaker binding and coarticulation sampler. Each frame uses the model's joint resolver and the renderer's expression path. A view spans twice the resting mouth width at its centre by the perspective camera's half-angle relation. Inspection carries the tip and dorsum on their rest triangles and compares their positions with the same anatomical places used in the contact solve. The permitted miss is the mucosa thickness. PP uses the maximum vertex-to-opposite-polyline gap in either direction and allows the two sides' construction clearance. Signed distances use the lining's air-facing orientation and exclude boundary hits from sign classification.

## @evidence contracts/development/implementation.md#efficient-algorithms

Preparation enumerates stills, compiles the phrase, locates the two tongue landmarks and extracts the lining's triangle indices once per subject. Seeking resolves a single pose. Only a front still examines a posed skin. Its signed distance index must match that pose's lining, and testing every tongue vertex is required to detect an isolated crossing. Only PP scans the product of the two small rim vertex counts for opposite segments. The separate measuring instance shares prepared geometry and is disposed with the rendered scene.
