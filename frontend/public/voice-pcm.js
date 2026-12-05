// 마이크의 실제 표본율을 사용한다. 블록 경계에서도 16 kHz 출력의 위상과 평균을 유지한다.
class VoicePCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Int16Array(320);
    this.used = 0;
    this.weight = 0;
    this.sum = 0;
    this.stopped = false;
    this.port.onmessage = () => {
      this.stopped = true;
      if (this.used) this.send();
      this.port.postMessage('flushed');
    };
  }
  send() {
    this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
    this.frame = new Int16Array(320);
    this.used = 0;
  }
  process(inputs) {
    if (this.stopped) return false;
    for (const value of inputs[0][0] || []) {
      let left = 16000;
      while (left > 0) {
        const weight = Math.min(left, sampleRate - this.weight);
        this.sum += value * weight;
        this.weight += weight;
        left -= weight;
        if (this.weight === sampleRate) {
          const sample = Math.max(-1, Math.min(1, this.sum / sampleRate));
          this.frame[this.used++] = Math.round(sample * 32767);
          if (this.used === this.frame.length) this.send();
          this.weight = this.sum = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('voice-pcm', VoicePCM);
