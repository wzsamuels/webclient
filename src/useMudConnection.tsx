import { useEffect, useState, useRef } from 'react';
import { Line } from './types';
import { describeClose, LocalCause } from './describeClose';

let colorPalette: string[];

if(localStorage.getItem("theme") === 'dark') {
  colorPalette = [
    '#FF6B6B', // Lighter red
    '#51D88A', // Bright green
    '#54A0FF', // Bright blue
    '#F368E0', // Bright pink
    '#FF9F43', // Bright orange
    '#0ABDE3', // Cyan
    '#FFEAA7', // Light yellow
    '#1DD1A1', // Teal
    '#5E60CE', // Lavender
    '#28B463', // Emerald
    '#FA8231', // Dark orange
    '#45AAF2', // Light blue
    '#20BF6B', // Bright green
    '#D980FA', // Purple
    '#EB3B5A', // Dark pink
    '#2D98DA', // Dodger blue
  ];
} else {
  colorPalette = [
    '#C0392B', // Dark red
    '#27AE60', // Forest green
    '#2980B9', // Strong blue
    '#8E44AD', // Deep purple
    '#D35400', // Pumpkin orange
    '#16A085', // Sea green
    '#2C3E50', // Dark slate
    '#F39C12', // Vibrant yellow
    '#A569BD', // Soft purple
    '#D98880', // Pastel red
    '#76D7C4', // Light sea green
    '#5DADE2', // Light blue
    '#F7DC6F', // Light yellow
    '#7DCEA0', // Light green
    '#85929E', // Greyish blue
    '#F1948A', // Soft pink
  ];
}

// Define constants for reconnection
const RECONNECT_INTERVAL = 3000; // Time before the first attempt in milliseconds, doubling each time
const MAX_RECONNECT_INTERVAL = 60000;
const MAX_RECONNECT_ATTEMPTS = 8; // Takes about as long as the proxy holds a lost session (5 minutes)
const STABLE_CONNECTION = 30000; // A connection that lasted this long resets the attempt count

// Define constants for noticing that this device slept or went offline
const TICK_INTERVAL = 10000;
const SLEEP_GAP = 90000; // Browsers slow timers in background tabs to one a minute, so allow for that
const LOCAL_CAUSE_WINDOW = 120000; // How long a local problem can explain a disconnect

const channelColorAssignments: { [channel: string]: string } = {};
const colorUsage: string[] = [];

// Define a type for the hook's return value
interface UseMudConnectionReturn {
  sendMessage: (message: string) => void;
  lines: Line[];
  connected: boolean;
  reconnect: () => void;
}

// A connection to the MUD, which the proxy keeps open for a while if we lose
// ours. The token is what lets us resume it, so never display or log it.
interface MudSession {
  id: string;
  token: string;
  received: number; // Characters received, so the proxy knows what we missed
}

const createSession = (): MudSession => ({
  // The proxy logs this ID, so a disconnect seen here can be found there
  id: Math.random().toString(36).slice(2, 10),
  token: Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''),
  received: 0,
});

const pageLoadedAt = Date.now();

// If the page was just reloaded, pick up the session it had. It's only stored
// while the page is unloading, so that a duplicated tab doesn't get a copy.
const STORED_SESSION = 'mudSession';
const reloadedSession: MudSession | null = JSON.parse(sessionStorage.getItem(STORED_SESSION) ?? 'null');
sessionStorage.removeItem(STORED_SESSION);

const formatDuration = (ms: number): string => {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

const useMudConnection = (): UseMudConnectionReturn => {
  const ws = useRef<WebSocket | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [connected, setConnected] = useState(false);
  const reconnectAttempts = useRef(0);
  const reconnectTimer = useRef<number>();
  const shouldReconnect = useRef(false);
  // The last session that the proxy accepted, whether or not it's still connected
  const session = useRef<MudSession | null>(reloadedSession);
  // How we lost it, until we're connected to the MUD again
  const disconnect = useRef<{ cause: string, at: number } | null>(
    reloadedSession && { cause: 'page-reload', at: pageLoadedAt }
  );
  const lastTick = useRef(pageLoadedAt);
  const localProblem = useRef<{ cause: LocalCause, at: number } | null>(null);

  const addStatusLine = (text: string) => {
    const line: Line = { text: `*** ${new Date().toLocaleTimeString()} ${text}`, isStatus: true };
    setLines(state => [...state, line]);
  };

  // Whether this device recently had a problem that would break the connection
  const getLocalCause = (): LocalCause | null => {
    const now = Date.now();
    if (!navigator.onLine) return 'offline';
    if (now - lastTick.current > SLEEP_GAP) return 'sleep';
    if (localProblem.current && now - localProblem.current.at < LOCAL_CAUSE_WINDOW) return localProblem.current.cause;
    return null;
  };

  const assignColorToChannel = (channel: string): string => {
    if (!channelColorAssignments[channel]) {
      const availableColor = colorPalette.find(color => !Object.values(channelColorAssignments).includes(color)) || colorUsage.shift()!;
      channelColorAssignments[channel] = availableColor;
      colorUsage.push(availableColor); // Track usage for recycling colors
    }
    return channelColorAssignments[channel];
  };
  
  const connect = () => {
    window.clearTimeout(reconnectTimer.current);

    // Ask for a new session, or preferably the old one if the proxy still has it.
    // Tokens go in the subprotocols because URLs end up in access logs.
    const newSession = createSession();
    const oldSession = session.current;
    const url = new URL(`wss://${import.meta.env.VITE_WEBSOCKET}`);
    url.searchParams.set('session', newSession.id);
    const protocols = ['mud.new', `token.${newSession.token}`];
    if (oldSession) {
      url.searchParams.set('prev', oldSession.id);
      url.searchParams.set('prevCause', disconnect.current?.cause ?? 'unknown');
      url.searchParams.set('received', String(oldSession.received));
      protocols.push('mud.resumed', `resume.${oldSession.token}`);
    }

    const socket = new WebSocket(url, protocols);
    const previousSocket = ws.current;
    ws.current = socket;
    previousSocket?.close();

    let current = newSession;
    let openedAt: number | null = null; // When we got through to the proxy
    let reachedMud = false; // Whether the proxy got through to the MUD

    // Each handler ignores sockets that have been replaced or closed on purpose.
    // Otherwise closing one (as StrictMode does on mount) looks like a disconnect.
    socket.onopen = () => {
      if (ws.current !== socket) return;
      openedAt = Date.now();
      setConnected(true);
      if (oldSession && socket.protocol === 'mud.resumed') {
        current = oldSession;
        reachedMud = true;
        // The proxy sends whatever we missed next, so it appears below this line
        const how = disconnect.current?.cause === 'page-reload'
          ? 'after reloading the page. Recent output:'
          : `after ${formatDuration(openedAt - (disconnect.current?.at ?? openedAt))}. You're still connected to ifMUD.`;
        addStatusLine(`Session resumed ${how} [session ${current.id}]`);
        disconnect.current = null;
      }
      session.current = current;
      console.log(`Connected to WebSocket proxy, session ${current.id}`);
    };

    socket.onmessage = (event: MessageEvent) => {
      if (ws.current !== socket) return;
      if (!reachedMud) {
        reachedMud = true;
        if (disconnect.current) {
          addStatusLine(`Reconnected. You'll need to log in again. [session ${current.id}]`);
          disconnect.current = null;
        }
      }
      const data: string = event.data;
      current.received += data.length;
      const newLines = data.split(/(?<=\n)/).map((line): Line => {
        const channelMatch = line.match(/^\[([\w.-]+)\]/);
        let channelName: string | undefined = undefined;
        let color = "#ccc"; // Default color for lines without a channel
        if (channelMatch) {
          channelName = channelMatch[0];
          color = assignColorToChannel(channelName); // Assign color based on channel name
          line = line.substring(channelMatch[0].length); // Remove the channel name from the line
        }
        return { text: line, channelName, color };
      });
      setLines(state => [...state, ...newLines]);
    };

    socket.onclose = (event) => {
      if (ws.current !== socket) return;
      setConnected(false);

      const now = Date.now();
      const { cause, message, retry } = describeClose(event, openedAt !== null, getLocalCause());
      console.log(`Disconnected from WebSocket proxy: ${cause}, code ${event.code}, session ${current.id}`);

      if (openedAt !== null) {
        disconnect.current = { cause, at: now };
        const summary = reachedMud ? `Disconnected after ${formatDuration(now - openedAt)}. ` : '';
        addStatusLine(`${summary}${message} [code ${event.code}, session ${current.id}]`);
        if (now - openedAt > STABLE_CONNECTION) reconnectAttempts.current = 0;
      } else {
        addStatusLine(`${message} [code ${event.code}]`);
      }

      shouldReconnect.current = retry;
      if (!retry) return;
      if (reconnectAttempts.current >= MAX_RECONNECT_ATTEMPTS) {
        addStatusLine(`Gave up after ${MAX_RECONNECT_ATTEMPTS} attempts. Use Reconnect to try again.`);
        return;
      }
      const delay = Math.min(RECONNECT_INTERVAL * 2 ** reconnectAttempts.current, MAX_RECONNECT_INTERVAL);
      reconnectAttempts.current++;
      addStatusLine(`Reconnecting in ${delay / 1000}s (attempt ${reconnectAttempts.current} of ${MAX_RECONNECT_ATTEMPTS})...`);
      reconnectTimer.current = window.setTimeout(connect, delay);
    };

    // The browser hides the details of WebSocket errors from scripts. A close
    // event always follows, and that's where disconnects are handled.
    socket.onerror = (error) => {
      console.error(error)
    }
  }
  
  useEffect(() => {
    connect(); // Call connect function to establish connection

    return () => {
      window.clearTimeout(reconnectTimer.current);
      const socket = ws.current;
      ws.current = null;
      socket?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect once, on mount
  }, []);

  // Watch for problems on this device, to tell them apart from remote ones
  useEffect(() => {
    const onOffline = () => {
      localProblem.current = { cause: 'offline', at: Date.now() };
      // The connection can drop just before the browser notices it's offline
      const lost = disconnect.current;
      if (lost?.cause === 'proxy-lost' && Date.now() - lost.at < TICK_INTERVAL) lost.cause = 'offline';
      addStatusLine('Your device went offline.');
    };
    const onOnline = () => {
      addStatusLine('Your device is back online.');
      if (shouldReconnect.current && ws.current?.readyState !== WebSocket.OPEN) {
        reconnectAttempts.current = 0;
        connect();
      }
    };
    const onPageHide = () => {
      if (!session.current) return;
      // The new page starts out empty, so let it receive everything again
      sessionStorage.setItem(STORED_SESSION, JSON.stringify({ ...session.current, received: 0 }));
    };
    // Timers stop while the device sleeps, so a long gap means it slept
    const tick = window.setInterval(() => {
      const now = Date.now();
      if (now - lastTick.current > SLEEP_GAP) localProblem.current = { cause: 'sleep', at: now };
      lastTick.current = now;
    }, TICK_INTERVAL);

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pagehide', onPageHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only touches refs and state setters
  }, []);

  const sendMessage = (message: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      console.log("Sending message: ", message)
      ws.current.send(message + '\n');
    } else {
      console.log('WebSocket is not open');
    }
  };

  const reconnect = () => {
    if(!connected) {
      reconnectAttempts.current = 0;
      connect();
    }
  }

  return { sendMessage, lines, connected, reconnect };
};

export default useMudConnection