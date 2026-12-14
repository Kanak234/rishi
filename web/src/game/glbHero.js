// =============================================================================
// glbHero.js — puts a real 3D model (GLB made from an image) on top of the
// procedural puppet skeleton, so the hero looks like a sculpted character but
// still uses every animation the game already has.
//
// WHY: the image → 3D tool (TRELLIS) returns a static mesh with NO skeleton.
//      Rigging it by hand (Blender/Mixamo) was not possible in this build, so we
//      "auto-rig" it in code: every vertex is glued to the nearest limb of the
//      existing puppet (hips, chest, head, arms, legs) with smooth weights.
// WHAT: loadHeroModel(url) loads + caches the GLB;
//       dressWithModel(ch, model) turns it into a SkinnedMesh driven by the
//       puppet's joint groups and hides the capsule body parts.
// NEXT: player.js calls dressWithModel() when the model is ready; characters.js
//       animate() keeps moving the joints exactly as before.
// LIMITS (honest): cloth does not simulate, fingers do not bend, and the dhoti
//       between the legs stretches a little when running — auto-weights, not an
//       artist's rig.
// =============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const HEIGHT = 1.9;       // puppet height in metres (feet y=0 → top of head), see characters.js
export const ARM_A = 0.38; // the model is sculpted in an A-pose: arms held this many radians away from the body

const cache = new Map();  // url → Promise<model>; each GLB is parsed once and shared by every character

// loadHeroModel(): returns { geometry, material } of the GLB's main mesh, scaled to the puppet.
export function loadHeroModel(url) {
  if (!cache.has(url)) cache.set(url, parseModel(url));
  return cache.get(url);
}
async function parseModel(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  let mesh = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) throw new Error('GLB has no mesh');
  // bake the node transform into the vertices, then normalise: feet on y=0, centred, HEIGHT tall
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  const b = geo.boundingBox, size = new THREE.Vector3(), c = new THREE.Vector3();
  b.getSize(size); b.getCenter(c);
  const s = HEIGHT / size.y;
  geo.translate(-c.x, -b.min.y, -c.z).scale(s, s, s);
  geo.computeVertexNormals();
  return { geometry: geo, material: mesh.material, skinned: null };
}

// distance from point p to segment a→b (all THREE.Vector3)
const _ab = new THREE.Vector3(), _ap = new THREE.Vector3();
function segDist(p, a, b) {
  _ab.subVectors(b, a); _ap.subVectors(p, a);
  const t = THREE.MathUtils.clamp(_ap.dot(_ab) / Math.max(_ab.lengthSq(), 1e-6), 0, 1);
  return _ap.sub(_ab.multiplyScalar(t)).length();
}

// dressWithModel(): ch = object from makeCharacter('rishi'), model = loadHeroModel() result.
// yaw lets us turn the model if the generator faced it the other way.
export function dressWithModel(ch, model, { tint = null } = {}) {
  const { body, hips, chest, head, aL, aR, lL, lR } = ch;
  // 1) put the puppet in the BIND pose: neutral joints + arms opened to the model's A-pose
  for (const g of [hips, chest, head, aL.sh, aL.el, aR.sh, aR.el, lL.hip, lL.kn, lR.hip, lR.kn]) g.rotation.set(0, 0, 0);
  aL.sh.rotation.z = -ARM_A; aR.sh.rotation.z = ARM_A;
  body.rotation.set(0, 0, 0); body.position.set(0, 0, 0);
  ch.root.updateMatrixWorld(true);
  const toBody = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const P = (o, y = 0) => new THREE.Vector3(0, y, 0).applyMatrix4(o.matrixWorld).applyMatrix4(toBody); // joint (or point below it) in body space

  // 2) one bone per joint group; each limb is a segment from its joint to the next one
  const joints = [
    { g: hips,    a: P(hips, -0.25), b: P(chest) },        // pelvis + dhoti top
    { g: chest,   a: P(chest), b: P(head) },               // ribcage
    { g: head,    a: P(head), b: P(head, 0.32) },          // neck → top of head
    { g: aL.sh,   a: P(aL.sh), b: P(aL.el) },              // upper arms
    { g: aL.el,   a: P(aL.el), b: P(aL.el, -0.42) },        // forearm + hand
    { g: aR.sh,   a: P(aR.sh), b: P(aR.el) },
    { g: aR.el,   a: P(aR.el), b: P(aR.el, -0.42) },
    { g: lL.hip,  a: P(lL.hip), b: P(lL.kn) },             // thighs
    { g: lL.kn,   a: P(lL.kn), b: P(lL.kn, -0.5) },         // shins + feet
    { g: lR.hip,  a: P(lR.hip), b: P(lR.kn) },
    { g: lR.kn,   a: P(lR.kn), b: P(lR.kn, -0.5) },
  ];
  const bones = joints.map((j) => { const bn = new THREE.Bone(); j.g.add(bn); return bn; });

  // 3) auto skin weights: inverse-distance to every limb segment, keep the 4 strongest.
  //    Every puppet has the same joints in BODY space (size comes from body.scale), so the
  //    weighted geometry is computed once per model and SHARED → spawning enemies stays cheap.
  if (!model.skinned) model.skinned = skinGeometry(model.geometry, joints);
  const geo = model.skinned;

  // 4) SkinnedMesh under the body, bound in the bind pose
  const mat = model.material.clone();
  if (tint !== null && mat.color) mat.color.set(0xffffff).lerp(new THREE.Color(tint), 0.55); // per-boss colour over the shared texture
  if (mat.emissive) mat.userData.baseE = mat.emissive.getHex();
  const sk = new THREE.SkinnedMesh(geo, mat);
  sk.castShadow = true; sk.frustumCulled = false;
  body.add(sk);
  ch.root.updateMatrixWorld(true);
  sk.bind(new THREE.Skeleton(bones), sk.matrixWorld);

  // 5) hide the capsule body (keep weapon + blob shadow), register material for hit flashes
  const keep = new Set(); ch.weapon.traverse((o) => keep.add(o));
  body.traverse((o) => { if (o.isMesh && o !== sk && !keep.has(o)) o.visible = false; });
  if (mat.emissive) ch.mats.push(mat);
  ch.glb = sk;
  return sk;
}

// skinGeometry(): copy of the model geometry with skinIndex/skinWeight from the joint segments
function skinGeometry(src, joints) {
  const geo = src.clone();
  const pos = geo.attributes.position, n = pos.count;
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const v = new THREE.Vector3(), w = new Float32Array(joints.length);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    for (let j = 0; j < joints.length; j++) {
      let d = segDist(v, joints[j].a, joints[j].b);
      // keep arm weights off the torso: a vertex near the body centre line belongs to the trunk
      if ((j >= 3 && j <= 6) && Math.abs(v.x) < 0.17) d += 0.3;
      w[j] = 1 / (Math.pow(d + 0.02, 4));
    }
    const order = [...w.keys()].sort((x, y) => w[y] - w[x]).slice(0, 4);
    let sum = 0; for (const k of order) sum += w[k];
    order.forEach((k, m) => { skinIndex[i * 4 + m] = k; skinWeight[i * 4 + m] = w[k] / sum; });
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  return geo;
}
