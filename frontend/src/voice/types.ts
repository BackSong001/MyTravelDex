import type {ImagePickerAsset} from 'expo-image-picker';
export type Recording = {bytes: ArrayBuffer; mime: string};
export type StopRecording = {stop(): void; cancel(): void};
export type SpokenPhoto = {
  id: string;
  asset: ImagePickerAsset;
  captured_date: string | null;
  captured_at: string | null;
  latitude: number | null;
  longitude: number | null;
};
export type Place = {
  latitude: number;
  longitude: number;
  source: string;
  place_name?: string;
  address?: string;
  provider_place_id?: string;
  attribution?: string;
  country_code?: string;
  country_name?: string;
  region_name?: string;
  city_name?: string;
};
export type VoiceDraft = {
  recordId: string;
  clipId: string;
  photo: SpokenPhoto;
  day: string;
  place: Place | null;
  audio?: Recording;
  transcript?: string;
  draftVersion?: string;
  registered?: boolean;
  uploadStarted?: boolean;
};
export type VoiceStatus = {
  clip_key: string;
  record_id: string;
  state: 'uploading' | 'queued' | 'processing' | 'failed' | 'complete' | 'cancelled';
};

// 녹음 시작 전의 침묵과 말이 끝난 뒤의 침묵을 구분한다.
export function silenceClock() {
  const start = Date.now();
  let lastSpeech = 0;
  return (loud: boolean) => {
    const now = Date.now();
    if (loud) lastSpeech = now;
    return {
      heard: lastSpeech !== 0,
      end: now - start >= 30000 || (lastSpeech !== 0 && now - lastSpeech >= 2000),
    };
  };
}
