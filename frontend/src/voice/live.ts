export const liveVoiceEndpoint = process.env.EXPO_PUBLIC_APP_ENV === 'local'
  ? process.env.EXPO_PUBLIC_VOICE_LIVE_URL : undefined;

type Segment = {raw: string; final?: boolean; clean?: string; written?: string; preview?: string; base?: string};
export type LiveText = {raw: string; journal: string; text: string};

export function liveVoice(
  url: string, token: string, owner: string, clip: string,
  options: {journal: boolean; display: (view: LiveText) => void; fallback: (message: string) => void},
) {
  let socket: WebSocket | undefined, ready = false, ended = false;
  const pending: ArrayBuffer[] = [], parts: Segment[] = [];
  let acknowledge: ((ready: boolean) => void) | undefined, handshake: Promise<boolean> | undefined;
  let resolve: ((text?: string) => void) | undefined, sealed: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let issue = '실시간 음성 서버와 연결되지 않았어요.';
  const approved = (part: Segment) => part.written ?? part.clean ?? part.raw;
  function savedText(count: number | undefined) {
    if (!Number.isInteger(count) || count! <= 0 || count! > parts.length) return;
    const confirmed = parts.slice(0, count);
    if (confirmed.every(p => p.final)) return confirmed.map(approved).join(' ').trim() || undefined;
  }
  function close(text?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    pending.length = 0;
    if (socket) {
      socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null;
      socket.close();
    }
    acknowledge?.(false);
    resolve?.(text);
  }
  function fail(reason = '실시간 음성 서버와 연결이 끊겼어요.') {
    if (ended) return;
    issue = reason;
    options.fallback(reason);
    close(savedText(sealed));
  }
  function update(event: {type: string; segment: number; text: string; source?: string; base?: string}) {
    if (!Number.isInteger(event.segment) || event.segment < 0 || event.segment > parts.length ||
        typeof event.text !== 'string' || event.text.length > 5000) throw Error('Invalid transcript');
    const part = parts[event.segment] ?? (parts[event.segment] = {raw: ''});
    if (event.type === 'partial' || event.type === 'final') {
      if (part.final) return;
      part.raw = event.text;
      part.final = event.type === 'final';
      if (part.base && !part.raw.startsWith(part.base)) part.preview = undefined;
    } else if (event.type === 'preview') {
      if (part.final || !event.base || !part.raw.startsWith(event.base)) return;
      part.preview = event.text;
      part.base = event.base;
    } else if (event.type === 'polished' && part.final) {
      if (event.source === 'qwen') part.written = event.text;
      else part.clean = event.text;
    } else throw Error('Unknown transcript event');
    options.display({
      raw: parts.map(p => p.raw).join(' '),
      journal: parts.map(p => p.written ?? p.preview).filter(Boolean).join(' '),
      text: parts.map(approved).join(' '),
    });
  }
  function prepare() {
    if (ended) return Promise.resolve(false);
    if (handshake) return handshake;
    handshake = new Promise(done => { acknowledge = done; });
    try {
      const endpoint = new URL(url);
      if (endpoint.protocol !== 'wss:' && !(endpoint.protocol === 'ws:' &&
          ['127.0.0.1','localhost'].includes(endpoint.hostname))) throw Error('Secure connection required');
      const ws = new WebSocket(url);
      socket = ws;
      ws.onopen = () => ws.send(JSON.stringify({token, owner, clip, ...(options.journal ? {mode:'journal'} : {})}));
      ws.onerror = ws.onclose = () => fail();
      timer = setTimeout(() => fail('실시간 음성 서버가 응답하지 않아요.'), 4000);
      ws.onmessage = ({data}) => {
        try {
          const event = JSON.parse(String(data));
          if (event.type === 'busy') return fail('다른 사용자가 실시간 음성 서버를 사용 중이에요.');
          if (event.type === 'ready') {
            if (options.journal && event.mode !== 'journal') return fail('서버가 실시간 여행기록 작성을 지원하지 않아요.');
            clearTimeout(timer);
            ready = true;
            for (const bytes of pending) ws.send(bytes);
            pending.length = 0;
            acknowledge?.(true);
          } else if (event.type === 'sealed') sealed = event.count;
          else if (event.type === 'done') close(savedText(event.count));
          else update(event);
        } catch { fail(); }
      };
    } catch { fail(); }
    return handshake;
  }
  return {
    prepare,
    async requireReady() {
      if (!await prepare()) throw Error(issue);
    },
    frame(bytes: ArrayBuffer) {
      if (ended) return;
      try {
        if (!socket) void prepare();
        if (!ready) pending.push(bytes);
        else if ((socket!.bufferedAmount || 0) < 64000) socket!.send(bytes);
        else fail('음성 전송이 지연되어 실시간 연결이 중단됐어요.');
      } catch { fail(); }
    },
    finish(): Promise<string | undefined> {
      if (ended || !ready) { close(); return Promise.resolve(savedText(sealed)); }
      return new Promise(done => {
        resolve = done;
        timer = setTimeout(() => fail(), options.journal ? 5200 : 1200);
        try { socket!.send('stop'); } catch { fail(); }
      });
    },
    close: () => close(),
  };
}
