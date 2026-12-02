const PREFIX = '@wayfarer/workspace-chunks-v2';
async function readChunks(storage, prefix = PREFIX) {
  const saved = await storage.getItem(prefix + ':head');
  if (!saved) return null;
  const head = JSON.parse(saved);
  if (typeof head.generation !== 'string' || !Number.isInteger(head.count) || head.count < 1 || head.count > 10000) throw Error('Saved workspace manifest is invalid.');
  const values = await storage.multiGet(Array.from({ length: head.count }, (_, i) => `${prefix}:${head.generation}:${i}`));
  if (values.some(([, value]) => typeof value !== 'string')) throw Error('Part of the saved workspace is missing.');
  const contents = values.map(([, value]) => value).join('');
  if (contents.length !== head.length) throw Error('Saved workspace length does not match.');
  return contents;
}
async function writeChunks(storage, contents, prefix = PREFIX, generation = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)) {
  const old = JSON.parse(await storage.getItem(prefix + ':head') || 'null');
  const chunks = [];
  for (let i = 0; i < contents.length;) {
    let end = Math.min(contents.length, i + 128000);
    const last = contents.charCodeAt(end - 1);
    if (end < contents.length && last >= 0xd800 && last <= 0xdbff) end--;
    chunks.push([`${prefix}:${generation}:${chunks.length}`, contents.slice(i, end)]); i = end;
  }
  if (!chunks.length) chunks.push([`${prefix}:${generation}:0`, '']);
  await storage.multiSet(chunks);
  // Publish only after every chunk is durable. An interrupted write leaves the
  // previous committed generation readable, never a partially saved document.
  await storage.setItem(prefix + ':head', JSON.stringify({ generation, count: chunks.length, length: contents.length }));
  if (old && old.generation !== generation) await storage.multiRemove(Array.from({ length: old.count }, (_, i) => `${prefix}:${old.generation}:${i}`)).catch(() => {});
}
module.exports = { readChunks, writeChunks };
