import {androidPcm} from './androidPcm';
import {AudioModule, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync} from 'expo-audio';
import {File} from 'expo-file-system';
import {silenceClock, type Recording, type StopRecording} from './types';

export async function recordVoice(done: (clip: Recording | null) => void, frame?: (bytes: ArrayBuffer) => void, clipId?: string, prepare?: () => void): Promise<StopRecording> {
  if (!(await requestRecordingPermissionsAsync()).granted) throw Error('마이크 권한이 필요해요.');
  prepare?.();
  if (frame && clipId) {
    const pcm = await androidPcm(clipId, frame, done).catch(() => undefined);
    if (pcm) return pcm;
  }
  await setAudioModeAsync({allowsRecording: true, playsInSilentMode: true});
  const options = {
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
    numberOfChannels: 1,
    bitRate: 64000,
  };
  const recorder = new AudioModule.AudioRecorder(options);
  let timer: ReturnType<typeof setInterval> | undefined,
    stopping = false,
    cancelled = false,
    heard = false;
  const release = async () => {
    recorder.release();
    await setAudioModeAsync({allowsRecording: false}).catch(() => {});
  };
  try {
    await recorder.prepareToRecordAsync(options);
    recorder.record({forDuration: 30});
  } catch (e) {
    await release();
    throw e;
  }
  async function stop() {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    let result: Recording | null = null;
    try {
      await recorder.stop();
      if (recorder.uri) {
        const file = new File(recorder.uri);
        try {
          if (heard && !cancelled && file.size <= 2097152)
            result = {mime: 'audio/mp4', bytes: await file.arrayBuffer()};
        } finally {
          if (file.exists) file.delete();
        }
      }
    } catch {
    } finally {
      await release();
      if (!cancelled) done(result);
    }
  }
  const tick = silenceClock();
  timer = setInterval(() => {
    const status = recorder.getStatus();
    const s = tick((status.metering ?? -160) > -38);
    heard = s.heard;
    if (s.end || !status.isRecording) void stop();
  }, 100);
  return {
    stop: () => void stop(),
    cancel: () => {
      cancelled = true;
      void stop();
    },
  };
}
