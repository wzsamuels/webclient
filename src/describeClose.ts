// Something that happened on this device that can break a connection
export type LocalCause = 'offline' | 'sleep';

export interface CloseDescription {
  cause: string;   // Short name, sent to the proxy's log on reconnect
  message: string; // Explanation for the user
  retry: boolean;  // Whether to reconnect automatically
}

// Work out which link failed: this device, browser to proxy, or proxy to ifMUD.
// The 4xxx codes are sent by server.js in the websocket-server repo.
export const describeClose = (
  event: CloseEvent,
  opened: boolean,
  localCause: LocalCause | null,
): CloseDescription => {
  const detail = event.reason ? ` (${event.reason})` : '';

  switch (event.code) {
    case 4000:
      // Don't reconnect: this is what happens after quitting
      return { cause: 'mud-closed', retry: false, message: 'ifMUD closed the connection.' };
    case 4001:
      return { cause: 'mud-error', retry: true, message: `The proxy lost its connection to ifMUD${detail}. Your connection to the proxy was fine.` };
    case 4002:
      return { cause: 'mud-unreachable', retry: true, message: `The proxy couldn't reach ifMUD${detail}. Your connection to the proxy was fine.` };
    case 1012:
      return { cause: 'proxy-restart', retry: true, message: 'The proxy was restarted.' };
    case 1000:
    case 1005:
      return { cause: 'proxy-closed', retry: false, message: 'The proxy closed the connection without giving a reason.' };
    case 1006:
      // The connection vanished without a goodbye, so nobody told us why
      if (localCause === 'offline') {
        return { cause: 'offline', retry: true, message: 'Your device went offline.' };
      }
      if (localCause === 'sleep') {
        return { cause: 'sleep', retry: true, message: 'Your device was asleep, or the browser suspended this tab.' };
      }
      if (!opened) {
        return { cause: 'proxy-unreachable', retry: true, message: "Couldn't reach the proxy, though your browser says it's online." };
      }
      return { cause: 'proxy-lost', retry: true, message: "Lost the connection to the proxy. Your browser hadn't noticed going offline, so this could be a network change on your end, a problem along the way, or the proxy crashing." };
    default:
      return { cause: `code-${event.code}`, retry: true, message: `The connection to the proxy failed${detail}.` };
  }
};
