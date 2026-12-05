import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Text from '../FontText';
import {Action, Notice} from '../SocialUI';
import {ApiError, type TravelApi} from '../api';
import {t} from '../translate';
import type {VoiceStatus} from './types';

export default function VoiceInbox({
  api,
  refresh,
  onOpen,
  onRetry,
  onManual,
  onComplete,
}: {
  api: TravelApi;
  refresh: number;
  onOpen: (id: string) => void;
  onRetry: (id: string) => void;
  onManual: (id: string) => void;
  onComplete: () => void;
}) {
  const [rows, show] = useState<VoiceStatus[]>([]),
    [issue, setIssue] = useState(false),
    [attempt, retry] = useState(0);
  const completed = React.useRef<Set<string> | null>(null),
    onUpdate = React.useRef(onComplete);
  onUpdate.current = onComplete;
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const all: VoiceStatus[] = await api.rpc('voice_status', {});
        if (!active) return;
        const done = new Set(all.filter((x) => x.state === 'complete').map((x) => x.record_id));
        const changed = completed.current && [...done].some((id) => !completed.current!.has(id));
        completed.current = done;
        const recent = all.filter(
          (r, i) => all.findIndex((o) => o.record_id === r.record_id) === i && r.state !== 'cancelled',
        );
        show(recent);
        setIssue(false);
        if (changed) onUpdate.current();
        if (recent.some((x) => x.state === 'queued' || x.state === 'processing'))
          timer = setTimeout(read, 4000);
      } catch (e) {
        if (active) setIssue(!(e instanceof ApiError && e.serverCode === 'PGRST202'));
      }
    }
    void read();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [api, refresh, attempt]);
  return (
    <>
      {issue && (
        <Notice message={t('음성 기록 상태를 확인하지 못했어요.')} retry={() => retry((n) => n + 1)} />
      )}
      {rows.map((r) => (
        <View key={r.clip_key} style={{paddingVertical: 8, gap: 6}}>
          <Text accessibilityLiveRegion="polite">
            {t(
              r.state === 'complete'
                ? '말로 남긴 여행이 도감에 담겼어요.'
                : r.state === 'failed'
                  ? '음성을 여행평으로 옮기지 못했어요.'
                  : r.state === 'uploading'
                    ? '음성 접수를 기다리고 있어요.'
                    : '여행평을 받아쓰고 있어요. 다른 화면을 봐도 괜찮아요.',
            )}
          </Text>
          {r.state === 'complete' ? (
            <Action label={t('도감에서 보기')} onPress={() => onOpen(r.record_id)} />
          ) : r.state === 'failed' ? (
            <View style={{flexDirection: 'row', gap: 8, flexWrap: 'wrap'}}>
              <Action label={t('다시 말하기')} onPress={() => onRetry(r.record_id)} />
              <Action label={t('직접 작성')} onPress={() => onManual(r.record_id)} />
            </View>
          ) : (
            <Action
              label={t('음성 작업 취소')}
              onPress={() =>
                void api
                  .rpc('voice_cancel', {clip_key: r.clip_key})
                  .then(() => retry((n) => n + 1))
                  .catch(() => setIssue(true))
              }
            />
          )}
        </View>
      ))}
    </>
  );
}
