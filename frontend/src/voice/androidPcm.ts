import {requireOptionalNativeModule} from 'expo';
import {toByteArray} from 'base64-js';
import {silenceClock, type Recording, type StopRecording} from './types';
type Events = {
  frame: (v: {id: string; pcm: string}) => void;
  ended: (v: {id: string}) => void;
};
type Mic = {
  addListener<K extends keyof Events>(name: K, listener: Events[K]): {remove(): void};
  start(id: string): Promise<void>;
  stop(id: string): void;
};

function wav(chunks: Uint8Array[], length: number) {
  const buffer = new ArrayBuffer(44 + length),
    view = new DataView(buffer),
    bytes = new Uint8Array(buffer);
  const tag = (offset: number, name: string) => {
    for (let i = 0; i < name.length; i++) bytes[offset + i] = name.charCodeAt(i);
  };
  tag(0, 'RIFF');
  view.setUint32(4, length + 36, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, length, true);
  let offset = 44;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return buffer;
}

export async function androidPcm(
  id: string,
  frame: (v: ArrayBuffer) => void,
  done: (clip: Recording | null) => void,
): Promise<StopRecording | undefined> {
  const mic = requireOptionalNativeModule<Mic>('VoicePcm');
  if (!mic) return;
  const chunks: Uint8Array[] = [],
    tick = silenceClock();
  let length = 0,
    heard = false,
    cancelled = false;
  const frames = mic.addListener('frame', (event) => {
    if (event.id !== id || cancelled) return;
    const bytes = toByteArray(event.pcm);
    chunks.push(bytes);
    length += bytes.byteLength;
    frame(bytes.buffer as ArrayBuffer);
    const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
    let energy = 0;
    for (const s of samples) energy += s * s;
    const state = tick(Math.sqrt(energy / samples.length) > 393);
    heard = state.heard;
    if (state.end) mic.stop(id);
  });
  const ended = mic.addListener('ended', (event) => {
    if (event.id !== id) return;
    frames.remove();
    ended.remove();
    if (!cancelled) done(heard ? {mime: 'audio/wav', bytes: wav(chunks, length)} : null);
  });
  try {
    await mic.start(id);
  } catch (error) {
    frames.remove();
    ended.remove();
    throw error;
  }
  return {
    stop: () => mic.stop(id),
    cancel() {
      cancelled = true;
      mic.stop(id);
    },
  };
}
