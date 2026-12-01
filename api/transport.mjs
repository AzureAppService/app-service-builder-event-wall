export function createTransport() {
  const clients = new Set();
  return {
    mode: 'sse',
    ready: true,
    subscribe(res) {
      if (clients.size >= 100) return false;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, no-transform',
        'X-Accel-Buffering': 'no',
      });
      res.write(`:${' '.repeat(2048)}\nretry: 3000\nevent: ready\ndata: {}\n\n`);
      clients.add(res);
      const heartbeat = setInterval(() => {
        if (!res.write(': heartbeat\n\n')) res.destroy();
      }, 12_000);
      res.once('close', () => {
        clearInterval(heartbeat);
        clients.delete(res);
      });
      return true;
    },
    publish(message) {
      const event = `event: post\ndata: ${JSON.stringify(message)}\n\n`;
      for (const res of clients) {
        if (!res.write(event)) res.destroy();
      }
    },
  };
}
