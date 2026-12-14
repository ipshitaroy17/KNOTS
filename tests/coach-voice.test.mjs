import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { encodeCoachWav, MAX_VOICE_BYTES, validCoachWav, VOICE_SAMPLE_RATE } from '../src/lib/coach/voice.ts';

test('browser encoding creates bounded 16 kHz mono WAV',() => {
  const samples = new Float32Array(VOICE_SAMPLE_RATE);
  samples[0] = 1;
  samples[1] = -1;
  const wav = new Uint8Array(encodeCoachWav(samples));
  assert.equal(validCoachWav(wav),true);
  assert.equal(wav.byteLength,44+2*VOICE_SAMPLE_RATE);
  const data=new DataView(wav.buffer);
  assert.equal(data.getInt16(44,true),32767);
  assert.equal(data.getInt16(46,true),-32768);
  const capped = encodeCoachWav(new Float32Array(VOICE_SAMPLE_RATE*46));
  assert.equal(capped.byteLength,MAX_VOICE_BYTES);
  wav[0]=0;
  assert.equal(validCoachWav(wav),false);
  assert.equal(validCoachWav(new Uint8Array(400)),false);
});

test('transcription requires sign-in, validates WAV, and returns only text from the provider', async t => {
  const savedKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'fixture-key';
  let user = null;
  globalThis.knotsVoiceSession = () => user;
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (specifier === '@/lib/firebase/session') return {
      shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent('export const getCurrentFirebaseUser = async () => globalThis.knotsVoiceSession();'),
    };
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`,import.meta.url).href,context);
    return next(specifier,context);
  }});
  try {
    const send = t.mock.method(globalThis,'fetch',async (url,opts) => {
      assert.match(url,/generativelanguage\.googleapis\.com/);
      assert.equal(opts.headers['x-goog-api-key'],'fixture-key');
      const parts=JSON.parse(opts.body).contents[0].parts;
      assert.equal(parts[1].inlineData.mimeType,'audio/wav');
      return Response.json({candidates:[{content:{parts:[{text:'How do I count my stitches?'}]}}]});
    });
    const { POST } = await import('../src/app/api/coach/transcribe/route.ts');
    const valid=encodeCoachWav(new Float32Array(VOICE_SAMPLE_RATE));
    const request=(body,origin='https://knots.test')=>new Request('https://knots.test/api/coach/transcribe',{
      method:'POST',body,headers:{origin,host:'knots.test','content-type':'audio/wav'},
    });
    assert.equal((await POST(request(valid))).status,401);
    user={uid:'fixture-user'};
    assert.equal((await POST(request(valid,'https://other.test'))).status,403);
    assert.equal((await POST(request(new ArrayBuffer(20)))).status,400);
    const ok=await POST(request(valid));
    assert.deepEqual(await ok.json(),{transcript:'How do I count my stitches?'});
    assert.equal(send.mock.callCount(),1);
  } finally {
    hook.deregister();
    delete globalThis.knotsVoiceSession;
    if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY=savedKey;
  }
});
