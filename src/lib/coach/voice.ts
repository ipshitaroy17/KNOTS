export const VOICE_SECONDS = 45;
export const VOICE_SAMPLE_RATE = 16_000;
export const MAX_VOICE_BYTES = 44 + VOICE_SECONDS * VOICE_SAMPLE_RATE * 2;

export function encodeCoachWav(samples: Float32Array) {
  const count = Math.min(samples.length, VOICE_SECONDS * VOICE_SAMPLE_RATE);
  const buffer = new ArrayBuffer(44 + count * 2);
  const view = new DataView(buffer);
  const text = (position: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(position + i, value.charCodeAt(i));
  };
  text(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, VOICE_SAMPLE_RATE, true); view.setUint32(28, VOICE_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++) {
    const level = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, level < 0 ? level * 32768 : level * 32767, true);
  }
  return buffer;
}

export function validCoachWav(bytes: Uint8Array) {
  if (bytes.byteLength < 44 + VOICE_SAMPLE_RATE / 2 || bytes.byteLength > MAX_VOICE_BYTES) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE' && ascii(12, 16) === 'fmt ' && ascii(36, 40) === 'data'
    && view.getUint32(4, true) === bytes.byteLength - 8 && view.getUint32(16, true) === 16
    && view.getUint16(20, true) === 1 && view.getUint16(22, true) === 1 && view.getUint32(24, true) === VOICE_SAMPLE_RATE
    && view.getUint32(28, true) === VOICE_SAMPLE_RATE * 2 && view.getUint16(32, true) === 2 && view.getUint16(34, true) === 16
    && view.getUint32(40, true) === bytes.byteLength - 44 && bytes.byteLength % 2 === 0;
}
