import assert from 'node:assert/strict';
import test from 'node:test';
import { activeSyncStep, parseVideoNote, parseWorkspacePin, syncedSteps } from '../src/lib/workspace/video-steps.ts';
import { formatCoachWatchContext, parseCoachWatchContext } from '../src/lib/coach/watch-context.ts';

const anchor = { id:'h1iXqDpZNo4', tutorial: { slug:'hat', key:'tutorial' } };
const pattern = [
  { id:'a', title:'Chain', instruction:'Chain 10', stepNumber:1, videoTimestampSeconds:4, timestampVerified:true },
  { id:'b', title:'Start row', instruction:'Work back across', stepNumber:2, videoTimestampSeconds:37, timestampVerified:true },
  { id:'c', title:'Unverified', instruction:'Do not use for timestamp', stepNumber:3, videoTimestampSeconds:45, timestampVerified:false },
];

test('pin payload accepts a valid video, strips other data, and rejects invalid IDs',() => {
  assert.deepEqual(parseWorkspacePin({ ...anchor, uid:'another-user' }),anchor);
  assert.deepEqual(parseWorkspacePin({ ...anchor, tutorial:{slug:'../bad',key:'main'} }),{ id:anchor.id });
  assert.equal(parseWorkspacePin({ id:'../outside' }),null);
});
test('workspace synchronizes only verified times, while preserving untimed written instructions',() => {
  const steps = syncedSteps(pattern,[{label:'Intro',seconds:0}]);
  assert.equal(steps.length,3);
  assert.equal(steps[2].seconds,null);
  assert.equal(steps[2].instruction,'Do not use for timestamp');
  assert.equal(activeSyncStep(steps,0),undefined);
  assert.equal(activeSyncStep(steps,48).id,'b');
});
test('an arbitrary video only receives labelled creator chapters when no written steps exist',() => {
  const steps = syncedSteps([],[{label:'Petals',seconds:37}]);
  assert.deepEqual(steps,[{id:'chapter-0',title:'Petals',seconds:37}]);
  assert.equal(activeSyncStep(steps,37).title,'Petals');
});
test('notes respect timestamp bounds and are trimmed',() => {
  assert.deepEqual(parseVideoNote({id:'abc',title:' mark here ',seconds:42}),{id:'abc',title:'mark here',seconds:42});
  assert.equal(parseVideoNote({id:'abc',title:'yes',seconds:-1}),null);
  assert.equal(parseVideoNote({id:'abc',title:'yes',seconds:2.5}),null);
});
test('coach receives bounded playback context and only the nearest earlier verified step',() => {
  const watch = parseCoachWatchContext({videoId:anchor.id,title:'Flower\n  video',seconds:48.5,tutorial:anchor.tutorial, step:{instruction:'fake'}});
  assert.deepEqual(watch,{videoId:anchor.id,title:'Flower video',seconds:48,tutorial:anchor.tutorial});
  const parsed = JSON.parse(formatCoachWatchContext(watch,pattern));
  assert.equal(parsed.videoId, watch.videoId);
  assert.equal(parsed.nearestVerifiedStep.instruction,'Work back across');
  assert.equal(JSON.parse(formatCoachWatchContext({...watch,seconds:2},pattern)).nearestVerifiedStep,null);
  assert.equal(JSON.parse(formatCoachWatchContext(watch)).nearestVerifiedStep,null);
  assert.equal(parseCoachWatchContext({...watch,seconds:Infinity}),null);
});
