# src/capture/buildHumanCaptureContactMatrix.ts#buildHumanCaptureContactMatrix

## @evidence contracts/development/common.md#meaningful-documentation

The subject binds a prepared skin, its render instance and camera. Each second selects one view. Contact marks follow the named actor. Findings report crossings, areas in square metres, depth in metres and elapsed milliseconds. For distinct regions the two directional depths follow the region order in the finding key. Positive depths identify the deepest vertex by its zero-based index in the combined body and part buffers. Ties use the lowest vertex index in the measured region, including copies at a seam. Invalid poses throw the instance’s reason. A missing camera anchor throws with its joint name.

## @evidence contracts/development/implementation.md#principled-implementation

Both neutral views use the full figure's world-space box centre and viewing distance from the subject. The close views follow their posed joints independently of the neutral bounds. The two seated views include both hips and knees. Deep elbow flexion includes both shoulders, the elbow, the wrist, the distal index and middle joints and the jaw so that the full bend and any fingertip contact remain visible together. The crossed arm includes both shoulders, the elbow, the wrist and the middle finger. Three anterior views expose the chest contact obscured by the skull in an overhead view. The shared sphere fit keeps all these joint landmarks in the square camera and leaves the camera independent of skin correction.

The hand reaches use the subject's own palm offset and the outer skin at the cheek and across the chest. The two-bone fit bends toward the specified pole. Following [OpenSim's marker fit](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Simulation/InverseKinematicsSolver.cpp#L409-L449), the engine minimises the position errors of the wrist, outer knuckles and palm under the clinical ranges from shoulder to wrist. These markers constrain rotation about the palm normal so the fingers point up the face or across the chest. A separate [one-sided position constraint](https://github.com/RobotLocomotion/drake/blob/b7e435642eec13fdfa17b15b1c892ede74df4c6b/multibody/inverse_kinematics/position_constraint.cc) penalises elbow motion medial to the resting shoulder plane. The triangle survey independently reports misses and penetrations.

For the adjacent seat, each femur carries the measured medial knee point to the sagittal plane. The signed distance solver includes both hip limits. The crossed seat uses the hip angles reported by [Snijders et al., Table 1](https://www.sciencedirect.com/science/article/pii/S0268003305002135) with the right thigh above the left. The survey reads deformed skin independently of these placement goals.

The probe and player resolve speech joints before applying expression targets. Silence clears the previous expression even when the neutral shape has no target. Dominant joints, lining and anatomical parts define region pairs. The judge permits a press only within the film self-contact tolerance.

A triangle's majority region determines its crossing count. On a boundary triangle, each corner retains its own region for depth. Each side starts from its own penetrating corners and follows connected vertices of that region while they lie behind the opposing surface at their closest point. A physical seam joins the incident faces without changing the witness's region. The larger depth ranks the finding. A fold within a single region retains one local depth because its two sides share the same label.

The first audited view compares GPU positions with the probe within one micrometre, whether contact correction is enabled or disabled. Each skinned part, including the tongue, teeth and gums, has its own source map. A split seam counts once toward coverage, but every drawn copy contributes to the maximum error. A missing referenced vertex or an error outside the inspection record’s numeric range makes the sample incomplete. Rigid eye globes enter the crossing query separately. Distinct film times preserve each placement cost when the audit combines adjacent findings.

## @evidence contracts/development/implementation.md#efficient-algorithms

Within one measurement, each opposing region builds a box hierarchy on its first depth query. Cells group nearby triangles by their box centres. Their full bounds determine which branches can contain a closer point. The search visits the nearer child first as in [libigl's squared distance query](https://github.com/libigl/libigl/blob/40e7900ccbd767f1f360e0eb10f0f1a6432e0993/include/igl/AABB.cpp#L1142-L1228), retaining ties for deterministic triangle selection. A pose change discards these bounds.

A subject prepares its triangle hierarchy once. The first raster audit prepares the readback target and referenced vertex sets. The subject retains one posed surface, refitting when the shown pose changes. Different views share the surface and GPU comparison. Each comparison clears the visit flags and reads the drawn vertices once. Disposal releases the readback target, probe and borrowed scene through the caller’s callback.

# src/capture/buildHumanCaptureContactMatrix.ts#IMeasured

## @evidence contracts/development/common.md#meaningful-documentation

The held sample stores metre positions, per-pair measurements, verdicts and elapsed placement time. GPU comparison is available after the first raster audit of that pose.

## @evidence contracts/development/design.md#principled-representation

The probe gathers the body and its parts in the same order as the triangle query. Its measured pairs feed the judge. Changing poses clears the sample before another view can use it.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Marks consume the gathered positions and judged triangles. Inspection reads the same verdicts and timings. One retained sample bounds storage independently of the number of views.
