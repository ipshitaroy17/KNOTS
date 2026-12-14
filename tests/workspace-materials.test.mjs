import assert from 'node:assert/strict';
import test from 'node:test';
import { compareMaterial, parseMaterialRows, seedMaterials } from '../src/lib/workspace/materials.ts';

test('materials import keeps exact quantities but does not fill in missing amounts',() => {
  const seeded = seedMaterials([
    {category:'Yarn',item:'DK cotton',quantity:'100 g'},
    {category:'Hook',item:'4 mm crochet hook'},
    {category:'Notions',item:'Stitch markers',quantity:'2'},
  ]);
  assert.deepEqual(seeded.map(x => [x.kind,x.amount]),[['yarn','100 g'],['hook',''],['other','2']]);
  assert.deepEqual(parseMaterialRows(seeded),seeded);
  assert.equal(parseMaterialRows([{...seeded[0],item:''}]),null);
  assert.equal(parseMaterialRows(Array(31).fill(seeded[0])),null);
});

test('stash recognizes exact hook sizes and does not assert yarn compatibility or sufficiency',() => {
  const stash={ yarns:[{name:'DK cotton',weight:'DK',yards:12}],hooks:['4.0 mm'] };
  const [yarn,hook,notion]=seedMaterials([
    {category:'Yarn',item:'DK cotton',quantity:'100 g'},
    {category:'Hook',item:'4 mm hook'},
    {category:'Notion',item:'Stitch markers'},
  ]);
  assert.equal(compareMaterial(yarn,stash).label,'Possible match');
  assert.match(compareMaterial(yarn,stash).detail,/12 yd/);
  assert.equal(compareMaterial(hook,stash).label,'In stash');
  assert.equal(compareMaterial({...hook,item:'Crochet hook',amount:'4 mm'},stash).label,'In stash');
  assert.equal(compareMaterial({...hook,item:'3 mm hook'},stash).label,'Not listed');
  assert.equal(compareMaterial({...hook,item:'4 mm or 5 mm'},stash).label,'Check by hand');
  assert.equal(compareMaterial(notion,stash).label,'Check by hand');
});
