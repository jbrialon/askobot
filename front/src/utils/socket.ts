import { io, type Socket } from "socket.io-client";

// each socket in a room named after the channel
export function connectToChannel(channel: string): Socket {
  return io({
    query: {
      channel,
      isOBS: String(window.obsstudio !== undefined),
    },
  });
}

export function connectToSettings(channel: string): Socket {
  return io("/settings", {
    auth: { channel },
    forceNew: true,
  });
}
