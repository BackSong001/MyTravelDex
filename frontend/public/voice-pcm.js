// AudioContext의 16 kHz 모노 샘플을 20 ms씩 보낸다.
class VoicePCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Int16Array(320);
    this.used = 0;
  }
  process(inputs) {
    for (const value of inputs[0][0] || []) {
      this.frame[this.used++] = Math.round(Math.max(-1, Math.min(1, value)) * 32767);
      if (this.used === this.frame.length) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
        this.frame = new Int16Array(320);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor('voice-pcm', VoicePCM);
