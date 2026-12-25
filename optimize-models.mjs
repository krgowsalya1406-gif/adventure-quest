// Strips unused animation clips from the CC0 KayKit characters so each GLB stays small.
// Usage: node tools/optimize-models.mjs <folder with original KayKit .glb files>
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample } from '@gltf-transform/functions';

const KEEP = new Set(['Idle', 'Walking_A', 'Running_A', 'Running_B', 'Jump_Start', 'Jump_Idle', 'Jump_Land',
  'PickUp', 'Interact', 'Use_Item', 'Cheer', '1H_Melee_Attack_Chop', 'Unarmed_Melee_Attack_Punch_A',
  'Sit_Chair_Idle', 'Sit_Floor_Idle', 'Lie_Idle', 'Death_A', 'Hit_A']);

const src = process.argv[2];
const io = new NodeIO();
for (const name of ['Knight', 'Rogue', 'Mage', 'Barbarian', 'Rogue_Hooded']) {
  const doc = await io.read(`${src}/${name}.glb`);
  for (const anim of doc.getRoot().listAnimations()) {
    if (!KEEP.has(anim.getName())) {
      anim.listChannels().forEach((c) => c.dispose());
      anim.listSamplers().forEach((s) => s.dispose());
      anim.dispose();
    }
  }
  await doc.transform(resample(), prune(), dedup());
  await io.write(`public/models/${name.toLowerCase()}.glb`, doc);
}
