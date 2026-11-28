const test = require('node:test');
const assert = require('node:assert/strict');
const { createOllama } = require('../src/legacy/ollama');

const json = data => ({ ok: true, json: async () => data });

test('discovers installed chat models and sends recent dialogue to loopback', async () => {
  const calls = [];
  const service = createOllama(async (url, options) => {
    assert.equal(new URL(url).origin, 'http://127.0.0.1:11434');
    assert.equal(options.redirect, 'error');
    calls.push({ url, body: options.body && JSON.parse(options.body) });
    if (url.endsWith('/tags')) return json({ models: [
      { name: 'gemma2:2b', size: 1_600_000_000 },
      { name: 'nomic-embed-text:latest', size: 1_000_000 },
      { name: 'model:cloud', size: 1 },
      { name: 'remote-alias', size: 1, remote_host: 'ollama.com' }
    ] });
    if (url.endsWith('/show')) return json({ details: { format: 'gguf' }, capabilities: ['completion'] });
    return json({ message: { content: '  Try one chord change.  ' } });
  });
  assert.deepEqual(await service.list(), ['gemma2:2b']);
  assert.deepEqual(await service.chat({
    model: 'gemma2:2b', context: '{"activeQuest":"Practice guitar"}',
    history: [{ speaker: 'jin', text: 'Welcome.' }, { speaker: 'you', text: 'I need help.' }, { speaker: 'jin', text: 'What are you practicing?' }, { speaker: 'you', text: 'Guitar.' }]
  }), { text: 'Try one chord change.', cpu: false });
  const messages = calls.at(-1).body.messages;
  assert.deepEqual(messages.slice(0, -1), [
    { role: 'user', content: 'I need help.' },
    { role: 'assistant', content: 'What are you practicing?' }
  ]);
  assert.equal(messages.at(-1).role, 'user');
  assert.match(messages.at(-1).content, /Practice guitar/);
  assert.match(messages.at(-1).content, /User question: Guitar\./);
});

test('rejects a cloud alias before sending conversation text', async () => {
  const service = createOllama(async (url, options) => {
    assert.ok(url.endsWith('/show'));
    assert.deepEqual(JSON.parse(options.body), { model: 'alias' });
    return json({ remote_model: 'some-model', details: { format: 'gguf' } });
  });
  await assert.rejects(service.chat({ model: 'alias', history: [{ speaker: 'you', text: 'Private' }] }), /local chat model/);
});


test('retries graphics memory errors on CPU and reuses the working mode', async () => {
  const attempts = [];
  const service = createOllama(async (url, options) => {
    if (url.endsWith('/show')) return json({ details: { format: 'gguf' } });
    const body = JSON.parse(options.body);
    attempts.push(body.options.num_gpu);
    if (body.options.num_gpu !== 0) {
      return { ...json({ error: 'cudaMalloc failed: out of memory' }), ok: false, status: 500 };
    }
    assert.equal(body.options.use_mmap, true);
    assert.equal(body.options.num_ctx, 2048);
    return json({ message: { content: 'Hello.' } });
  });
  const prompt = { model: 'gemma2:2b', history: [{ speaker: 'you', text: 'Hi' }] };
  assert.deepEqual(await service.chat(prompt), { text: 'Hello.', cpu: true });
  assert.deepEqual(await service.chat(prompt), { text: 'Hello.', cpu: true });
  assert.deepEqual(attempts, [undefined, 0, 0]);
});



test('formats Gemma 2 turns directly with saved records in the current question', async () => {
  const service = createOllama(async (url, options) => {
    if (url.endsWith('/show')) return json({ details: { format: 'gguf', family: 'gemma2' } });
    assert.ok(url.endsWith('/generate'));
    const body = JSON.parse(options.body);
    assert.equal(body.raw, true);
    assert.match(body.prompt, /^<bos><start_of_turn>user\n/);
    assert.match(body.prompt, /I practiced guitar/);
    assert.match(body.prompt, /<end_of_turn>\n<start_of_turn>model\n$/);
    return json({ response: 'You practiced guitar.' });
  });
  assert.equal((await service.chat({
    model: 'gemma2:2b', context: '2026-11-07 Journal: I practiced guitar.',
    history: [{ speaker: 'you', text: 'What did I record?' }]
  })).text, 'You practiced guitar.');
});
