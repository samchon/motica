# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin

## @evidence contracts/development/common.md#meaningful-documentation

Prepare a realized neutral skin once and instantiate it separately for each pose stream. A host that retains the preparation computes its identity from the same inputs and stores the encoded bytes under that identity and version. The host controls storage and admission size.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.IPrepareOptions

## @evidence contracts/development/common.md#meaningful-documentation

The mouth and face landmarks use the same millimetre coordinates as the segment frames. Separate eye and mouth meshes use metres like the realized body. Omitted pieces add no separate mesh. The default revision and skeleton names are `default` and `human-realistic`. Dual quaternion skinning, corrective shapes and contact are enabled by default. The optional body rig adds helper, driver and weight tables. It measures a [screening radius](../../docs/sources/posed-surface-strain.md) per palette joint after the single-joint contact bake. Instances reconstruct the driven surface before resolving contact. They also reconstruct it when contact is disabled.

## @evidence contracts/development/design.md#principled-representation

The alias exposes the preparer's own options. The figure builder supplies the mouth, facial landmarks and the named pieces from the same neutral anatomy. Each supplied globe binds independently. A name ending in `.mirror` selects the left eye. The other names select the right eye. The skinning method chooses one of two blends. The body rig needs the skin to enclose the joints where it measures helper depth. Corrective shapes and contact are independent switches because the capture subjects isolate each effect.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Preparation uses the revision for the model id and the skeleton id to resolve poses. The capture matrices vary the blend, correctives and contact while retaining the same anatomy. The mouth locates the jaw and tongue even without separate tooth meshes. The face landmarks register the expression targets. A capture can observe stage timings through `onStage` and follow the contact bake through `onContactProgress`. Neither observer affects the skin. Serialization omits both from the key and the stored result.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.version

## @evidence contracts/development/common.md#meaningful-documentation

The directory name, identity and header share this version. Change it when the preparation output or encoding changes and update the synthetic archive digest in the same change.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.identity

## @evidence contracts/development/common.md#meaningful-documentation

Pass the same realized mesh, segment frames and options to identity and prepare. Keep these inputs unchanged through both calls. The result is the engine's `sha256:` prefix followed by lowercase hexadecimal digits.

## @evidence contracts/development/implementation.md#principled-implementation

Anny's [cache builder](https://github.com/naver/anny/blob/8f35dc2df1c4062fd2fae86734f9705de50c0c2b/src/anny/models/model_data.py#L451-L481) keys a computation by its name and sorted arguments. The skin key uses a stable builder name, the version and content hashes of the source tables. It sorts named frames and record keys while preserving array order. Positions, indices and chart coordinates use little-endian doubles so that bit changes, including signed zero, survive hashing.

## @evidence contracts/development/implementation.md#efficient-algorithms

The tongue helpers use the resting section tables even without a separate tongue mesh. Both the oral lining and a face without a realized lip cut use the mouth's contact sampling. Speech uses the mucosal thickness to limit lip compression against the dental arch even when the mesh has no lining. Only a tongue inside a sac uses the closed-lip clearance for speech contact. A supplied globe adds the lid law and the outer distance of the conforming band to the key. Enabling contact adds its refinement distance.

Only the body rig transfers weights from the [MPFB2 surface](../../docs/sources/mpfb2-body-weights.md). Its key hashes the generated surface, landmarks, joint palette and sparse weight rows before the helper laws split the transferred weights. A regenerated source therefore invalidates only the preparations that use it.

Hashing flat arrays separately bounds the binary workspace by the largest field. The host computes the key once before lookup and reuses it through decoding or publication. No pose or camera enters the key.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.encode

## @evidence contracts/development/common.md#meaningful-documentation

Supply a prepared skin, the identity for its inputs and a positive safe integer byte budget. The result owns its storage. An invalid digest spelling or an insufficient budget throws. The caller is responsible for pairing the skin with its inputs.

## @evidence contracts/development/implementation.md#principled-implementation

The [safetensors layout](https://github.com/safetensors/safetensors#format) gives each array a type, shape and byte range after the padded header. Chart coordinates and mesh values retain binary64 precision. Each strain field stores its screening radii as a binary64 tensor in joint palette order. The capture budget keeps indices within signed 32 bits. A null physical vertex uses the unused index −1. A SHA-256 trailer covers the header, padding and payload. Elapsed stage times vary by run and are omitted.

## @evidence contracts/development/implementation.md#efficient-algorithms

The encoder counts each tensor once while writing metadata. It checks the total including padding and trailer before allocating the archive. It writes each field into that allocation and hashes the completed payload. The model shares the separately stored skeleton and meshes, so neither is serialized twice.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.decode

## @evidence contracts/development/common.md#meaningful-documentation

Load only trusted local bytes. The digest detects accidental changes. A bad trailer, a different version or identity, invalid tensor spans and an exceeded budget throw. The returned skin owns its arrays and reports no preparation stages.

## @evidence contracts/development/implementation.md#principled-implementation

The decoder reads little-endian fields relative to the supplied view, including unaligned subarrays. Each named tensor must consume the next span with the declared type and element count. The final offset must reach the trailer. Parts recover the original body, eye and mouth meshes in preparation order. Fresh and decoded skins bind the same coordinate lookup, projection factories and instance constructor. Each projected part shares its prepared operator across instances while each instance owns its pose workspace.

## @evidence contracts/development/implementation.md#efficient-algorithms

The byte budget precedes the checksum. Integrity and identity checks precede mesh allocation. Decoding visits each payload element once after verification. Instances reuse the reconstructed chart and contact tables and release their own pose buffers on disposal.

# src/skeleton/AutoMovieHumanPreparedSkin.ts#AutoMovieHumanPreparedSkin.prepare

## @evidence contracts/development/common.md#meaningful-documentation

Supply the realized neutral mesh in metres, named anatomical frames in millimetres and options from the same figure. The skin retains its source owners. Treat the result as immutable and dispose each mutable instance after use.

## @evidence contracts/development/implementation.md#principled-implementation

Preparation resolves the skeleton at rest. It normalizes the material chart per owner, computes skin weights, welds coincident seams and transfers the registered face targets. The contact option controls both baked targets and the rest fields used for per-pose projection. The model and its coordinate readers share one indexed body.

## @evidence contracts/development/implementation.md#efficient-algorithms

The builder performs binding, smoothing, shape transfer and optional contact fitting once per prepared skin. Flat arrays index vertices and joints. Instances share the rest data and mutate only their own pose state. A host hit bypasses this builder.
