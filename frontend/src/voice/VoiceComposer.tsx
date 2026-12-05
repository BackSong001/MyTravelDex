import React, {useEffect, useRef, useState} from 'react';
import {Image, View} from 'react-native';
import * as Crypto from 'expo-crypto';
import Text from '../FontText';
import {Action, Notice} from '../SocialUI';
import {t} from '../translate';
import {useThemeColors} from '../ThemeContext';
import {cleanupPickedPhotos, pickPhotos, photoMetadata} from '../photos';
import {LocationPicker} from '../DeferredScreens';
import {ApiError, type TravelApi} from '../api';
import {clearPending, manualAsset, readPending, savePending} from './pending';
import {liveVoice, liveVoiceEndpoint, type LiveText} from './live';
import {recordVoice} from './recorder';
import {prepareVoiceDraft, submitVoice} from './submit';
import type {VoiceDraft, SpokenPhoto, Place, StopRecording, Recording} from './types';

type Props = {
  owner: string;
  api: TravelApi;
  existing?: string;
  onManual: (photo?: SpokenPhoto, record?: any, place?: Place | null, day?: string) => Promise<boolean>;
  journal?: boolean;
  onQueued: (completedId?: string) => void;
  onExit: () => void;
};
export default function VoiceComposer(p: Props) {
  const c = useThemeColors(),
    [draft, display] = useState<VoiceDraft | null>(null),
    [phase, setPhase] = useState('loading');
  const [message, setMessage] = useState(''),
    [picker, showPicker] = useState(false),
    [seconds, time] = useState(0);
  const [view, setView] = useState<LiveText>({raw:'', journal:'', text:''});
  const [batch, setBatch] = useState(false);
  const stream = useRef<ReturnType<typeof liveVoice> | null>(null);
  const live = useRef(true),
    current = useRef<VoiceDraft | null>(null),
    handle = useRef<StopRecording | null>(null),
    generation = useRef(0);
  const saving = useRef(false),
    recovering = useRef(false),
    transferred = useRef(false);
  function show(d: VoiceDraft) {
    current.current = d;
    display(d);
  }
  async function keep(d: VoiceDraft) {
    show(d);
    await savePending(p.owner, d);
  }
  async function prepare(d: VoiceDraft) {
    if (saving.current || !live.current) return;
    if (!d.place) {
      setPhase('place');
      showPicker(true);
      return;
    }
    saving.current = true;
    setPhase('preparing');
    setMessage('');
    try {
      const version = await prepareVoiceDraft(p.api, p.owner, d, () => live.current,
        () => keep({...d, uploadStarted: true}));
      if (!version) throw Error('초안을 다시 확인해 주세요.');
      if (live.current) await keep({...d, draftVersion: version, uploadStarted: true});
      if (live.current) setPhase('ready');
    } catch (error) {
      if (live.current) {
        setPhase('prepareRetry');
        setMessage(error instanceof Error ? t(error.message) : t('사진을 준비하지 못했어요.'));
      }
    } finally {
      saving.current = false;
    }
  }
  async function submit(d: VoiceDraft) {
    if (saving.current || !live.current) return;
    if (!d.place) {
      setPhase('place');
      showPicker(true);
      return;
    }
    saving.current = true;
    setPhase('sending');
    setMessage('');
    try {
      await submitVoice(p.api, p.owner, d, () => live.current, async () => {
        const pending = {...d, uploadStarted: true};
        await savePending(p.owner, pending);
        if (live.current) show(pending);
      });
      await clearPending(p.owner, d.recordId);
      if (!d.registered) cleanupPickedPhotos([d.photo.asset]);
      if (live.current) p.onQueued(p.journal && d.transcript ? d.recordId : undefined);
    } catch (e) {
      if (live.current) {
        setPhase('retry');
        setMessage(e instanceof ApiError && e.serverCode === 'PGRST202'
          ? t('음성 기록을 접수할 수 없어요. 사진으로 직접 작성하거나 나중에 다시 시도해 주세요.')
          : e instanceof Error ? t(e.message) : t('접수하지 못했어요.'));
      }
    } finally {
      saving.current = false;
    }
  }
  async function load() {
    if (recovering.current) return;
    recovering.current = true;
    setPhase('loading');
    setMessage('');
    try {
      let d = await readPending(p.owner);
      if (d && p.existing && d.recordId !== p.existing) throw Error('다른 여행을 먼저 마쳐 주세요.');
      if (d?.registered) d.photo.asset.uri = await p.api.photoUrl(d.photo.id);
      if (!d && p.existing) {
        const row = (
          await p.api.request(
            '/rest/v1/travel_records?id=eq.' +
              p.existing +
              '&status=eq.draft&select=*,locations(*),photos(id,captured_date,captured_at,exif_latitude,exif_longitude,width,height)',
          )
        )[0];
        if (!row || row.owner_id !== p.owner || row.visibility !== 'private' || !row.photos.length)
          throw Error('이 초안을 찾을 수 없어요.');
        const first = row.photos[0];
        const uri = await p.api.photoUrl(first.id);
        d = {
          recordId: row.id,
          clipId: Crypto.randomUUID(),
          day: row.start_date,
          place: row.locations,
          registered: true,
          draftVersion: row.updated_at,
          photo: {
            id: first.id,
            captured_date: first.captured_date,
            captured_at: first.captured_at,
            latitude: first.exif_latitude,
            longitude: first.exif_longitude,
            asset: {uri, width: first.width, height: first.height},
          },
        };
      }
      if (!live.current) return;
      if (d) {
        show(d);
        if (d.transcript) setView({raw:'', journal:'', text:d.transcript});
        if (p.journal && !d.audio && !d.transcript && !(d.uploadStarted && d.draftVersion)) await prepare(d);
        else setPhase(p.journal && d.audio ? 'offlineClip' : d.audio || d.transcript ? 'retry' : 'ready');
      } else setPhase('camera');
    } catch {
      if (live.current) {
        setPhase('loadError');
        setMessage(t('임시 기록을 열지 못했어요.'));
      }
    } finally {
      recovering.current = false;
    }
  }
  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
      generation.current++;
      stream.current?.close();
      handle.current?.cancel();
      const d = current.current;
      if (d && !d.registered && !transferred.current) cleanupPickedPhotos([d.photo.asset]);
    };
  }, [p.owner, p.existing]);
  useEffect(() => {
    if (phase !== 'recording') return;
    const start = Date.now();
    time(0);
    const timer = setInterval(() => time(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, [phase]);

  async function listen(d: VoiceDraft, offline = false) {
    const seq = ++generation.current;
    const valid = () => live.current && seq === generation.current;
    setPhase('permission');
    setMessage('');
    setBatch(offline);
    setView({raw:'', journal:'', text:''});
    const session = !offline && liveVoiceEndpoint && p.api.token && (!d.registered || d.draftVersion)
      ? liveVoice(liveVoiceEndpoint, p.api.token, p.owner, d.clipId, {
          journal: !!p.journal,
          display: next => { if (valid()) setView(next); },
          fallback: reason => { if (valid()) setMessage(t(p.journal ? reason : '녹음을 마치면 여행평을 받아써요.')); },
        })
      : null;
    stream.current = session;
    async function finished(audio: Recording | null) {
      if (!valid()) return;
      handle.current = null;
      setPhase('sending');
      const text = await session?.finish();
      if (!valid()) return;
      if (!text && !audio) {
        setPhase('ready');
        setMessage(t('목소리가 들리지 않았어요. 다시 말하거나 직접 적어 주세요.'));
        return;
      }
      const next = {...d, audio: text ? undefined : audio ?? undefined, transcript: text};
      try {
        await keep(next);
        if (!valid()) return;
        if (p.journal && !offline && !text) {
          setPhase('offlineClip');
          setMessage(t('받아쓰기를 끝까지 확인하지 못했어요. 녹음은 이 기기에 보관했어요.'));
        } else await submit(next);
      } catch {
        if (valid()) {
          setPhase(p.journal && !text && !offline ? 'offlineClip' : 'retry');
          setMessage(t('기기에 보관하지 못했어요. 이 화면에서 다시 시도해 주세요.'));
        }
      }
    }
    try {
      if (p.journal && !offline && !session) throw Error('실시간 로그인 연결을 확인해 주세요.');
      const connect = p.journal && session ? session.requireReady : session ? () => { void session.prepare(); } : undefined;
      const recorder = await recordVoice((clip) => void finished(clip), session?.frame, d.clipId, connect);
      if (!valid()) {
        recorder.cancel();
        return;
      }
      handle.current = recorder;
      setPhase('recording');
    } catch (error) {
      session?.close();
      if (valid()) {
        const issue = error instanceof Error && error.message.includes('실시간') ? error.message : '마이크를 열 수 없어요. 권한을 확인하거나 직접 작성해 주세요.';
        setPhase(p.journal && issue.includes('실시간') ? 'connectRetry' : 'ready');
        setMessage(t(issue));
      }
    }
  }
  async function take(source: 'system' | 'camera' = 'camera') {
    setMessage('');
    setPhase('taking');
    const seq = ++generation.current;
    try {
      const picked = await pickPhotos(false, source, 1);
      if (!live.current || seq !== generation.current) {
        if (!picked.canceled) cleanupPickedPhotos(picked.assets);
        return;
      }
      if (picked.canceled) {
        setPhase('camera');
        return;
      }
      const asset = picked.assets[0];
      if (asset.width * asset.height > 40000000 || (asset.fileSize ?? 0) > 20971520) {
        cleanupPickedPhotos([asset]);
        throw Error('사진은 20 MiB·40메가픽셀 이하여야 합니다.');
      }
      const meta = await photoMetadata(asset);
      if (!live.current || seq !== generation.current) {
        cleanupPickedPhotos([asset]);
        return;
      }
      const now = new Date(),
        day =
          meta.captured_date ??
          [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, '0'),
            String(now.getDate()).padStart(2, '0'),
          ].join('-');
      const place =
        meta.latitude !== null && meta.longitude !== null
          ? {
              latitude: meta.latitude,
              longitude: meta.longitude,
              source: 'exif',
              place_name: t('사진의 촬영 위치'),
            }
          : null;
      const d = {
        recordId: Crypto.randomUUID(),
        clipId: Crypto.randomUUID(),
        photo: {id: Crypto.randomUUID(), asset, ...meta},
        place,
        day,
      };
      await keep(d);
      if (live.current && seq === generation.current) {
        if (p.journal) await prepare(d);
        else await listen(d);
      }
    } catch (e) {
      if (live.current && seq === generation.current) {
        setPhase(current.current ? 'ready' : 'camera');
        setMessage(e instanceof Error ? t(e.message) : t('카메라를 열 수 없어요.'));
      }
    }
  }
  async function selectPlace(raw: Place) {
    showPicker(false);
    const d = current.current;
    if (!d) return;
    const {
      latitude,
      longitude,
      source,
      place_name,
      address,
      provider_place_id,
      attribution,
      country_code,
      country_name,
      region_name,
      city_name,
    } = raw;
    const next = {
      ...d,
      place: {
        latitude,
        longitude,
        source,
        place_name,
        address,
        provider_place_id,
        attribution,
        country_code,
        country_name,
        region_name,
        city_name,
      },
    };
    try {
      await keep(next);
      if (live.current) {
        if (p.journal && !next.audio && !next.transcript) await prepare(next);
        else await submit(next);
      }
    } catch {
      if (live.current) {
        setPhase('retry');
        setMessage(t('접수하지 못했어요.'));
      }
    }
  }
  async function leave(manual: boolean) {
    if (saving.current) return;
    saving.current = true;
    generation.current++;
    stream.current?.close();
    handle.current?.cancel();
    handle.current = null;
    const d = current.current;
    setPhase('leaving');
    try {
      let record;
      if (d && (d.uploadStarted || d.registered)) {
        record = (
          await p.api.request('/rest/v1/travel_records?select=*,locations(*),photos(*)&id=eq.' + d.recordId)
        )[0];
        if (!live.current) return;
        if (record && record.owner_id !== p.owner) throw Error('Draft unavailable');
        // 구버전은 첫 조회 전에도 uploadStarted를 남겼다. 여행이 없으면 취소할 서버 작업도 없다.
        if (record && d.uploadStarted) {
          let state;
          try {
            state = await p.api.rpc('voice_cancel', {clip_key: d.clipId});
          } catch (error) {
            if (!(error instanceof ApiError) || error.serverCode !== 'PT404') throw error;
          }
          if (state === 'complete' || record.status === 'complete') {
            await clearPending(p.owner, d.recordId);
            if (live.current) p.onQueued(p.journal ? d.recordId : undefined);
            return;
          }
        }
        if (record && record.status !== 'draft') throw Error('Draft unavailable');
      }
      if (!live.current) return;
      if (manual) {
        const needed =
          d && !d.registered && !record?.photos.some((row: {id: string}) => row.id === d.photo.id);
        const selected = needed ? {...d.photo, asset: manualAsset(d)} : undefined;
        transferred.current = !!selected;
        if (!(await p.onManual(selected, record, d?.place, d?.day))) {
          transferred.current = false;
          throw Error('Draft unavailable');
        }
        if (d && !needed && !d.registered) cleanupPickedPhotos([d.photo.asset]);
        if (d) await clearPending(p.owner, d.recordId);
      } else {
        if (d) await clearPending(p.owner, d.recordId);
        if (d && !d.registered) cleanupPickedPhotos([d.photo.asset]);
        if (live.current) p.onExit();
      }
    } catch {
      if (live.current) {
        setPhase(d?.audio || d?.transcript ? 'retry' : 'ready');
        setMessage(t('연결을 확인하고 다시 시도해 주세요.'));
      }
    } finally {
      saving.current = false;
    }
  }
  const canLeave = !['preparing', 'sending', 'loading', 'leaving'].includes(phase);
  return (
    <View style={{gap: 16, paddingVertical: 16}}>
      <Text accessibilityRole="header" style={{fontSize: 26, fontWeight: '700', color: c.ink}}>
        {t(p.journal ? '실시간 음성 기록' : '찍고 말로 기록')}
      </Text>
      {draft && (
        <Image
          source={{uri: draft.photo.asset.uri}}
          accessibilityLabel={t('촬영한 여행 사진')}
          resizeMode="contain"
          style={{height: p.journal ? 108 : 185, width: '100%', backgroundColor: c.warm, borderRadius: 12}}
        />
      )}
      {p.journal ? <>
        <Text style={{color:c.muted, fontSize:16, lineHeight:24}} accessibilityLiveRegion="polite">
          {phase === 'camera' ? t('여행 사진 한 장을 고른 뒤, 마이크로 최대 30초 동안 여행 이야기를 남겨 보세요. 기록은 나만 볼 수 있어요.')
          : phase === 'place' ? t('사진에 위치가 없어요. 녹음 전에 대표 장소를 선택해 주세요.')
          : phase === 'preparing' ? t('여행 사진과 장소를 준비하고 있어요.')
          : phase === 'ready' ? t('사진과 장소가 준비됐어요. 녹음 시작을 누르고 말해 주세요.')
          : phase === 'permission' ? t('마이크와 음성 서버를 연결하고 있어요.')
          : phase === 'recording' ? (batch ? t('일반 녹음 중') : t('듣고 있어요')) + ' · ' + seconds + ' / 30' + t('초')
          : phase === 'sending' ? t('마지막 발화를 확인하고 여행기록을 저장하고 있어요.')
          : phase === 'loading' ? t('임시 기록을 확인하고 있어요.') : ''}
        </Text>
        {!!draft && !batch && ['ready','permission','recording','sending','retry','offlineClip','connectRetry'].includes(phase) &&
          <View style={{gap:12}}>
            <View style={{gap:4, padding:14, borderWidth:1, borderColor:c.line, borderRadius:12}}>
              <Text accessibilityRole="header" style={{color:c.muted,fontWeight:'600'}}>{t('실시간 받아쓰기')}</Text>
              <Text accessibilityLabel={t('실시간 받아쓰기')} style={{fontSize:18,color:c.ink}}>{view.raw}</Text>
            </View>
            <View style={{gap:4,padding:14,backgroundColor:c.warm,borderRadius:12}}>
              <Text accessibilityRole="header" style={{color:c.ink,fontWeight:'700'}}>{t('AI 여행기록')}</Text>
              <Text accessibilityLabel={t('AI 여행기록')} style={{fontSize:18,color:c.ink,lineHeight:27}}>{view.journal}</Text>
            </View>
          </View>}
      </> : <>
        <Text style={{color: c.ink, fontSize: 16, lineHeight: 24}} accessibilityLiveRegion="polite">
          {phase === 'recording'
            ? t('지금 여행평을 들려주세요.') + '　' + seconds + ' / 30' + t('초')
            : phase === 'sending' ? t('사진과 음성을 접수하고 있어요.')
            : phase === 'place' ? t('사진에 위치가 없어요. 대표 장소를 선택하면 완성해 드려요.')
            : phase === 'permission' ? t('마이크를 준비하고 있어요.')
            : phase === 'loading' ? t('임시 기록을 확인하고 있어요.')
            : t('사진을 찍으면 마이크가 열려요. 30초 안에 여행평을 들려주세요. 말이 끝나면 나만 보는 여행으로 저장해요.')}
        </Text>
        {phase === 'camera' && <Text style={{color: c.muted}}>{t('최대 30초 녹음해 춘천의 여행가봥 서버에서 받아써요. 완성된 여행은 비공개로 저장하고 녹음은 처리 후 삭제해요.')}</Text>}
        {!!view.text && phase === 'recording' && <Text accessibilityLabel={t('실시간 받아쓰기')} style={{color:c.ink,fontSize:18}}>{view.text}</Text>}
        {!!view.journal && phase === 'recording' && <Text style={{color:c.muted}}>{t('AI가 앞 구절을 정돈했어요.')}</Text>}
      </>}
      {!!message && <Notice message={message} />}
      {phase === 'loadError' && <Action label={t('다시 불러오기')} onPress={() => void load()} />}
      {phase === 'camera' && (p.journal ? <>
        <Action primary label={t('여행 사진 선택')} onPress={() => void take('system')} />
        <Action label={t('사진 촬영')} onPress={() => void take('camera')} />
      </> : <Action primary label={t('촬영 시작')} onPress={() => void take()} />)}
      {phase === 'prepareRetry' && draft && <Action primary label={t('사진 준비 다시 시도')} onPress={() => void prepare(draft)} />}
      {(phase === 'ready' || phase === 'connectRetry') && draft && (
        <Action primary label={t(p.journal ? '녹음 시작' : '다시 말하기')} onPress={() => void listen(draft)} />
      )}
      {phase === 'connectRetry' && draft && <Action label={t('일반 녹음 후 처리')} onPress={() => void listen(draft, true)} />}
      {phase === 'recording' && (
        <Action primary label={t(p.journal ? '녹음 끝내고 저장' : '말하기 끝내기')} onPress={() => handle.current?.stop()} />
      )}
      {phase === 'place' && <Action primary label={t('대표 장소 선택')} onPress={() => showPicker(true)} />}
      {phase === 'offlineClip' && draft && <Action primary label={t('보관한 녹음으로 지연 처리')} onPress={() => void submit(draft)} />}
      {phase === 'retry' && draft && (
        <Action primary label={t(p.journal && draft.transcript ? '여행기록 저장 다시 시도' : '음성 기록 접수')} onPress={() => void submit(draft)} />
      )}
      {canLeave && (
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
          <Action label={t('직접 작성')} onPress={() => void leave(true)} />
          <Action label={t('녹음 취소')} onPress={() => void leave(false)} />
        </View>
      )}
      {picker && (
        <LocationPicker
          initialPlace={null}
          onClose={() => showPicker(false)}
          onConfirm={(v) => void selectPlace(v)}
        />
      )}
    </View>
  );
}
