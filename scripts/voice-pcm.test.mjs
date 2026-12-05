import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../frontend/public/voice-pcm.js', import.meta.url), 'utf8');
for (const sampleRate of [16000, 44100, 48000]) {
  test(`마이크 ${sampleRate} Hz 1초가 16 kHz 모노 50프레임으로 전송된다`, () => {
    const frames = [];
    let capture;
    vm.runInNewContext(source, {
      sampleRate,
      AudioWorkletProcessor: class {port = {postMessage: data => frames.push(new Int16Array(data))};},
      registerProcessor: (_, Type) => { capture = new Type(); },
    });
    for (let n = 0; n < sampleRate; n += 128) {
      capture.process([[new Float32Array(Math.min(128, sampleRate - n)).fill(0.25)]]);
    }
    assert.equal(frames.length, 50);
    for (const frame of frames) {
      assert.equal(frame.length, 320);
      assert.ok(frame.every(sample => Math.abs(8192 - sample) <= 1));
    }
  });
}
