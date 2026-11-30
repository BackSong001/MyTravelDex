import {silenceClock, type Recording, type StopRecording} from './types';

export async function recordVoice(done: (clip: Recording | null) => void): Promise<StopRecording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    throw Error('이 브라우저에서는 마이크를 사용할 수 없어요.');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {channelCount: 1, echoCancellation: true},
  });
  let onHide: (() => void) | undefined, deadline: ReturnType<typeof setTimeout> | undefined;
  let ctx: AudioContext | undefined, timer: ReturnType<typeof setInterval> | undefined;
  const release = () => {
    clearInterval(timer);
    clearTimeout(deadline);
    if (onHide) document.removeEventListener('visibilitychange', onHide);
    stream.getTracks().forEach((t) => t.stop());
    void ctx?.close().catch(() => {});
  };
  try {
    ctx = new AudioContext();
    await ctx.resume();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) =>
      MediaRecorder.isTypeSupported(m),
    );
    const recorder = new MediaRecorder(stream, {
      ...(mime ? {mimeType: mime} : {}),
      audioBitsPerSecond: 64000,
    });
    const chunks: Blob[] = [];
    let cancelled = false,
      heard = false,
      finished = false;
    const tick = silenceClock(),
      samples = new Float32Array(analyser.fftSize);
    const stop = () => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    const finish = (clip: Recording | null) => {
      if (finished) return;
      finished = true;
      release();
      if (!cancelled) done(clip);
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => finish(null);
    recorder.onstop = async () => {
      const type = recorder.mimeType.split(';')[0],
        blob = new Blob(chunks);
      if (!heard || !blob.size || blob.size > 2097152) return finish(null);
      try {
        finish({bytes: await blob.arrayBuffer(), mime: type});
      } catch {
        finish(null);
      }
    };
    recorder.start(250);
    deadline = setTimeout(stop, 30000);
    onHide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onHide);
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += v * v;
      const state = tick(Math.sqrt(sum / samples.length) > 0.012);
      heard = state.heard;
      if (state.end) stop();
    }, 100);
    return {
      stop,
      cancel() {
        cancelled = true;
        stop();
        release();
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}
