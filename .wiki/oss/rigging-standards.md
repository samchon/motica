# Open-source rigging standards

Owner: `motion-visual`. Evidence for the open-source standard issue #5055 rigs every
archetype by. Verified 2026-12-10 against the cited upstream sources; each row names what
was read and the rule automovie takes from it. The rules applied for #5045, #5051 and
#5052, the dog's skeleton sites and the capsule bars are in commits W3 and W4 of
`../visual/motion-visual-handover.md`. They were committed unverified at user order 11.

## Sources read

### MuJoCo dm_control dog (`dm_control/dm_control/suite/dog.xml`, master, read 2026-12-10)

- A continuous skin over the rigid hierarchy: `<skin name="skin" file="dog_skin.skn"
  material="skin"/>`; bone geoms carry `contype="0" conaffinity="0"` (display only) while
  separate capsule `collision_primitive` geoms carry contact. Rule: keep rigid link
  colliders for contact and mass; layer a deforming display skin over the same skeleton
  (#5050).
- Per-joint ranges declared on every default class: lumbar extend ±24.5°, bend ±21°,
  twist ±16.3°; cervical extend −17.5..61.25°, bend ±35°, twist ±23.3°; atlas −15..30°;
  caudal extend/bend ±15°; mandible −15..20° with `springref="-11.0"`; hip extend
  −130..60°, abduct −30..90°, supinate ±20°; knee −120..10°; ankle −100..20°; toe
  −15..70°; shoulder extend −40..60°, supinate −30..15°; elbow −100..30°; wrist −110..10°;
  finger −15..100°; scapula supinate −15..35°, abduct −15..20°, extend ±30°. Ranges are in
  degrees, MuJoCo's default, since the file's `<compiler>` sets no `angle`. Rule: a rig
  publishes measured per-joint bounds, never a blanket free limit (#5051).
- Each range is an offset from the model's zero pose (`qpos0`) about the joint's own
  axis. Rule: a rig whose rest differs from dm's zero pose converts a range through
  the included angle at dm's zero pose before applying it about its own rest. The first
  #5051 implementation (W4 of `../visual/motion-visual-handover.md`, committed
  unverified on 2026-12-10) applies the offsets about the rig's rest. That is the likely
  cause of its ride violations (`../visual/archetype-findings.md` § Verification round of
  12:18).
- Spine layout, read from the whole file on 2026-12-10 by 08:10: 7 lumbar bodies (`L_1`…`L_7`)
  carry 4 extend and 4 bend joints (on L_1, L_3, L_5, L_7) and 3 twist joints (L_2, L_4,
  L_6); 7 cervical bodies (`C_1`…`C_7`) the same pattern, with `atlas` on the skull; 21
  caudal bodies carry 11 `caudal_extend` joints (odd bodies) and 10 `caudal_bend` joints
  (even bodies). Each group is also a fixed tendon the actuators drive, so a summed
  per-joint range is a loose bound, not a measured range of the whole spine: the summed
  cervical extension, −70..245°, is not anatomical. Only the caudal sum (11 × ±15°)
  is used, spread over the tail's three bars as ±55° each (`QUADRUPED_CAUDAL_LIMIT`).
- The tail is a chain of 21 caudal bodies (`Ca_1`…`Ca_21`) alternating `caudal_extend`
  (axis `0 1 0`) and `caudal_bend` joints. Rule: a tail is a multi-joint chain, not one
  rod (#5052). Applied: a turn authored for the whole tail is shared equally by the
  three caudal bars (`curlQuadrupedTail`: each joint takes the same fraction of the turn
  about the turn's own axis, so the chain curls and no joint passes its ±55°), as the
  dog's equal-range caudal joints share a curl.
- Skeleton sites, read at commit `f71c077d23` from `suite/dog.xml` and the world-placed
  skin `dog_assets/SKINbody.stl` (the `dog_skin.msh` skin lies in another frame) with a
  TypeScript reader outside the checkout, as shares of the 0.5726 m withers height: the
  hip joint 0.1304 below and 0.046 behind the dorsal tail base, the buttock 0.1259
  behind the hip, the shoulder joint 0.131 ahead of the withers, the neck root 0.0809
  below the back, the poll 0.258 above the back and 0.1453 ahead of the shoulder, the
  stop 0.1493 ahead of the poll, the nose 0.0456 below the stop, the head radius
  0.0789. Rule: a quadruped's joint centres come from a measured skeleton, not from the
  coat's surface landmarks (`DOG_SKELETON_SITES`, read by `buildDogBody`).
- The limb collision geoms take the `collision_primitive` class, whose default `type` is
  `capsule` (`upper_leg_*_collision`, `lower_leg_*_collision`, `foot_*_collision`); the
  displayed bones are meshes under the skin. Rule: a rigid limb bar above the digit is a
  capsule, so a joint between bars of different radii reads rounded rather than
  stepped; the hoof or paw keeps its flat sole (`layQuadrupedBodyArchetype`).
- The mandible is a body parented under the skull with its own joint class. Rule: jaw and
  face parts are rig joints parented to `head`, not world-frame pivot math (#5045).
- Pelvis-owned geometry: hindquarter bodies carry their own geoms. Rule: equipment
  wrapping the hindquarters rides the `hindquarters` link (#5044).

### glTF 2.0 specification (registry.khronos.org/glTF/specs/2.0/glTF-2.0.html, read 2026-12-10)

- Skins: `skin.joints` plus `inverseBindMatrices`; linear blend skinning; joints are scene
  nodes in one hierarchy. Automovie's `IAutoMovieMeshSkin` already follows this (four
  influences per vertex, normalized weights).
- Morph targets: per-vertex displacement deltas added before skinning, weighted.
  Automovie's `IAutoMovieMeshMorphTarget` matches (`positions` deltas, weight by name or
  driver). Rule: time-varying shape change (breathing) is morph weights or joint
  transforms over fixed rest geometry, never rebuilt hulls (#5043).

### VRM VRMC_springBone 1.0 (vrm-c/vrm-specification master, read 2026-12-10)

- `springs[*].joints[*]` is a root-to-tip chain of consecutive joints; each head–tail pair
  rotates the head from the tail's motion; sphere/capsule colliders per chain; a `center`
  node bounds the evaluation space so walking does not overexcite the spring.
  `IAutoMovieSecondaryChain` already supports multi-joint chains, colliders and a `centre`
  frame. Rule: drive the whole tail chain in one secondary-motion prepare (#5052).

### Godot engine (master, read 2026-12-10)

- `scene/3d/bone_attachment_3d.h`: `BoneAttachment3D` binds one node's transform to one
  named bone of a `Skeleton3D`. Rule: rigid equipment rides the one bone it sits on
  (#5029, #5044, #5047).
- `scene/3d/physics/vehicle_body_3d.h` (`VehicleWheel3D`): per-wheel suspension rest
  length and max travel. Rule: each wheel gets its own bounded vertical slider (#5054).

### Bullet btRaycastVehicle (bulletphysics/bullet3 master, read 2026-12-10)

- `addWheel(connectionPointCS0, wheelDirectionCS0, wheelAxleCS, suspensionRestLength,
  wheelRadius, tuning, isFrontWheel)`: each wheel carries its own connection point,
  suspension rest length and travel cap (`btVehicleTuning.m_maxSuspensionTravelCm`).
  Rule: suspension is per wheel between chassis and the steer/spin nodes (#5054).

### MPFB2 clothes service (makehumancommunity/mpfb2 master, read 2026-12-10)

- `ClothesService.fit_clothes_to_human` refits a garment to the wearer's actual measured
  shape (per-axis scale from reference vertex pairs), refusing when the reference is
  outside the mesh; `interpolate_weights` transfers the body's vertex groups to the
  garment. Rule: worn pieces are fitted or validated against the wearer's own
  `params.body.measure`, never accepted at one catalogue offset (#5048), and deforming
  garments take their weights from the wearer's skeleton (#5046).

### Blender / MakeHuman / PositionBasedDynamics (context citations)

- Blender shape keys (`BKE_key_evaluate_object`) and armature deform
  (`BKE_armature_deform_coords_with_mesh`), Godot `set_blend_shape_value`: the morph/skin
  evaluation entries, matching glTF above.
- `PositionBasedDynamics.h` `solve_DistanceConstraint`: the simulation alternative for
  slack ropes. Not taken: automovie already ships the closed-form
  `AutoMovieEngineMotionCatenary` and `standingLariatArchetype` uses it; a closed form is
  preferred over simulation by the project principles, and the trace is a static hanging
  cable, not a dynamic response (#5049).

## The standard automovie applies

1. Build rest geometry once. Pose moves joints and morph weights; nothing rebuilds hulls
   or primitives per sample.
2. Rigid equipment binds to the one bone it sits on.
3. Deforming bodies and garments are skins over the skeleton (≤4 normalized influences),
   or rigid pieces fitted to the wearer's measured body.
4. Slack ropes conserve length on a closed-form catenary; straight when taut.
5. Articulation pivots sit where the mechanism bends (riser fadeouts, wheel hubs); every
   joint publishes anatomical or mechanical bounds.
6. Secondary appendages (tails) are multi-joint spring chains with collision planes.
