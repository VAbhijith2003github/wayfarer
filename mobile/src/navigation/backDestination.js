function backDestination({ drawer, editor, details, handlers, history, section }) {
  if (drawer) return { kind: 'drawer' };
  if (editor) return { kind: 'editor' };
  if (details) return { kind: 'details' };
  for (const handler of [...handlers].reverse()) if (handler()) return { kind: 'handled' };
  const previous = history.pop();
  if (previous) return { kind: 'section', route: previous };
  if (section !== 'Overview') return { kind: 'section', route: { tab: 'Overview', params: {} } };
  return { kind: 'exit' };
}
module.exports = { backDestination };
