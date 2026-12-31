// Makes the game's GLB files smaller for the web, without changing how they look.
//   node scripts/shrink-models.mjs            rewrites public/assets/{dad-models,dads,dinos} in place
//   node scripts/shrink-models.mjs --out dir  writes the results under dir instead
// Safe to run again: files that are already packed are skipped. Never point it at the folder with the original models.
// Keeps node, mesh, material and clip names, empties (Muzzle, LightPoint_nn) and skins.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const root = 'public/assets';
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// Flat-shaded faces do not need stored normals: three.js shades a mesh without them flat by itself.
// Removing them lets weld() share the corners.
function dropFlatNormals(doc) {
  if (doc.getRoot().listSkins().length) return;
  for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL');
    if (!nor || prim.getMode() !== 4 || prim.getAttribute('TANGENT')) continue;
    const index = prim.getIndices();
    const count = index ? index.getCount() : pos.getCount();
    let flat = true;
    for (let i = 0; i < count && flat; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getScalar(i + k) : i + k));
      const n = [a, b, c].map((v) => nor.getElement(v, []));
      flat = n[0].every((x, k) => Math.abs(x - n[1][k]) < 0.02 && Math.abs(x - n[2][k]) < 0.02);
    }
    if (flat) prim.setAttribute('NORMAL', null);
  }
}

// The game reads the normals of these itself (bake() in src/scene/models.js), so they keep them.
const READ_BY_CODE = new Set(['DAD_PRP_BottleCap.glb', 'DAD_PRP_Sandwich.glb', 'DAD_WPN_BBQTongs.glb',
  'DAD_PRP_IceCooler.glb', 'DAD_PRP_BabyMonitor.glb', 'DAD_PRP_SupplyStash.glb', 'DAD_WPN_LeafBlower.glb', 'DAD_PRP_BugZapper.glb', 'DAD_PRP_FirecrackerCrate.glb']);

const sum = {};
for (const dir of ['dad-models', 'dads', 'dinos']) {
  for (const file of fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.glb'))) {
    const from = path.join(root, dir, file), to = out ? path.join(out, dir, file) : from;
    const before = fs.readFileSync(from);
    let after = before;
    const head = before.subarray(20, 20 + before.readUInt32LE(12)).toString();
    if (!head.includes('EXT_meshopt_compression')) {
      const doc = await io.readBinary(before);
      if (!READ_BY_CODE.has(file)) dropFlatNormals(doc);
      await doc.transform(
        dedup({ keepUniqueNames: true }),
        prune({ keepLeaves: true }),
        weld(),
        resample(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 92 }),
        // 12-bit colours: the dark night palette bands with the usual 8 bits
        quantize({ quantizeColor: 12, quantizePosition: 16, quantizeNormal: 10 }),
      );
      // Not the meshopt() helper: it reorders triangles, and where a model has two faces in the same place
      // (roof patches) the other one then shows.
      doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
      const packed = Buffer.from(await io.writeBinary(doc));
      if (packed.length < before.length) after = packed;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (out || after !== before) fs.writeFileSync(to, after);
    const s = (sum[dir] ??= { files: 0, before: 0, after: 0, gzBefore: 0, gzAfter: 0 });
    s.files++; s.before += before.length; s.after += after.length;
    s.gzBefore += zlib.gzipSync(before).length; s.gzAfter += zlib.gzipSync(after).length;
  }
}
const mb = (n) => `${(n / 1048576).toFixed(2)} MB`;
for (const [dir, s] of Object.entries(sum)) console.log(`${dir}: ${s.files} files, ${mb(s.before)} -> ${mb(s.after)} (gzipped ${mb(s.gzBefore)} -> ${mb(s.gzAfter)})`);
