import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createWall } from './server.mjs';

test('sends one post to two separate live subscribers', async (t) => {
  const server = createWall().listen(0, '127.0.0.1');
  const abort = new AbortController();
  t.after(() => {
    abort.abort();
    server.closeAllConnections();
    server.close();
  });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(4000)]);
  const readers = await Promise.all([0, 1].map(async () => {
    const stream = await fetch(`${base}/api/events`, { signal });
    assert.match(stream.headers.get('content-type'), /^text\/event-stream/);
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    await readUntil(reader, 'event: ready\ndata: {}\n\n');
    return reader;
  }));
  const response = await fetch(`${base}/api/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Alex', text: 'Hello from the summit', reaction: '🎉' }),
    signal,
  });
  assert.equal(response.status, 201);
  const message = await response.json();
  await Promise.all(readers.map((reader) => readUntil(reader, `event: post\ndata: ${JSON.stringify(message)}\n\n`)));
});

async function readUntil(reader, expected) {
  let output = '';
  while (!output.includes(expected)) {
    const { done, value } = await reader.read();
    assert.equal(done, false, 'Stream ended before the expected event');
    output += value;
  }
}
