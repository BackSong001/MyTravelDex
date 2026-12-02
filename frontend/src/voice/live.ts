// 마이크 권한을 받으면 WebSocket 인증과 오디오 준비를 병행한다. 준비 전 음성도 순서대로 보낸다.
export function liveVoice(
  url: string,
  token: string,
  owner: string,
  clip: string,
  display: (text: string, polished: boolean) => void,
  fallback: () => void,
) {
  let ws: WebSocket | undefined,
    ready = false,
    ended = false;
  let pending: ArrayBuffer[] = [];
  const parts: string[] = [];
  let resolve: ((text?: string) => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function close(text?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    pending = [];
    if (ws) {
      ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null;
      ws.close();
    }
    resolve?.(text);
  }
  function fail() {
    if (!ended) fallback();
    close();
  }
  function connect() {
    const endpoint = new URL(url);
    if (
      endpoint.protocol !== 'wss:' &&
      !(endpoint.protocol === 'ws:' && ['127.0.0.1', 'localhost'].includes(endpoint.hostname))
    )
      throw Error('Secure voice connection required');
    const socket = new WebSocket(url);
    ws = socket;
    socket.onopen = () => socket.send(JSON.stringify({token, owner, clip}));
    socket.onerror = socket.onclose = fail;
    timer = setTimeout(fail, 2500);
    socket.onmessage = ({data}) => {
      try {
        const event = JSON.parse(String(data));
        if (event.type === 'ready') {
          clearTimeout(timer);
          ready = true;
          for (const frame of pending) socket.send(frame);
          pending = [];
        } else if (event.type === 'busy') fail();
        else if (event.type === 'done') close(parts.slice(0, event.count).join(' ').trim() || undefined);
        else if (
          ['partial', 'final', 'polished'].includes(event.type) &&
          Number.isInteger(event.segment) &&
          event.segment >= 0 &&
          event.segment <= parts.length &&
          typeof event.text === 'string' &&
          event.text.length <= 5000
        ) {
          parts[event.segment] = event.text;
          display(parts.join(' '), event.type === 'polished');
        } else fail();
      } catch {
        fail();
      }
    };
  }
  return {
    prepare() {
      try {
        if (!ws && !ended) connect();
      } catch {
        fail();
      }
    },
    frame(bytes: ArrayBuffer) {
      if (ended) return;
      try {
        if (!ws) connect();
        if (!ready) pending.push(bytes);
        else if ((ws!.bufferedAmount || 0) < 64000) ws!.send(bytes);
        else fail();
      } catch {
        fail();
      }
    },
    finish(): Promise<string | undefined> {
      if (ended || !ready) {
        close();
        return Promise.resolve(undefined);
      }
      return new Promise((done) => {
        resolve = done;
        timer = setTimeout(fail, 1200);
        try {
          ws!.send('stop');
        } catch {
          fail();
        }
      });
    },
    close,
  };
}
