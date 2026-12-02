import { useContext, useEffect, useReducer, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JournalDraftContext } from './ScreenFooter';

const copy = value => JSON.parse(JSON.stringify(value));
const documentFor = (data, day) => ({ title: data.journalTitles?.[day] || '', blocks: data.journalBlocks?.[day] ?? null, text: data.journal?.[day] || '' });
const signature = doc => JSON.stringify(doc);
const valid = doc => doc && typeof doc.title === 'string' && typeof doc.text === 'string' && (doc.blocks === null || (Array.isArray(doc.blocks) && doc.blocks.every(b => b && typeof b.id === 'string' && typeof b.type === 'string')));

export function useJournalDraft(saved, day, persist) {
  const shared = useContext(JournalDraftContext), fallback = useRef(new Map());
  const drafts = shared || fallback.current, [, refresh] = useReducer(n => n + 1, 0);
  const key = '@wayfarer/journal-draft-v1:' + (saved.demoProfile?.id || saved.cloudWorkspaceSync?.uid || 'local') + ':' + day;
  const committed = documentFor(saved, day), base = signature(committed);
  let draft = drafts.get(key);
  if (!draft || (!draft.dirty && draft.base !== base)) {
    draft = { doc: copy(committed), base, dirty: false, version: 0, cached: true, ready: false, queue: Promise.resolve() };
    drafts.set(key, draft);
  }
  useEffect(() => {
    let mounted = true;
    if (!draft.ready) AsyncStorage.getItem(key).then(raw => {
      const recovery = raw && JSON.parse(raw);
      if (draft.version === 0 && recovery?.version === 1 && valid(recovery.doc)) {
        draft.doc = recovery.doc; draft.base = recovery.base; draft.template = recovery.template;
        draft.dirty = true;
      }
    }).catch(() => {}).finally(() => { draft.ready = true; if (mounted) refresh(); });
    return () => { mounted = false; };
  }, [key, draft]);
  const data = { ...saved, journalTitles: { ...saved.journalTitles, [day]: draft.doc.title }, journalBlocks: { ...saved.journalBlocks, [day]: draft.doc.blocks }, journal: { ...saved.journal, [day]: draft.doc.text }, settings: { ...saved.settings, ...(draft.template ? { reflectionTemplate: draft.template } : {}) } };
  function update(change) {
    const next = { ...data, journal: { ...data.journal }, journalTitles: { ...data.journalTitles }, journalBlocks: { ...data.journalBlocks, [day]: draft.doc.blocks && copy(draft.doc.blocks) }, settings: copy(data.settings) };
    const previousTemplate = JSON.stringify(data.settings.reflectionTemplate);
    if (change(next) === false) return;
    if (next.journalBlocks?.[day]) next.journal[day] = next.journalBlocks[day].map(b => b.text || '').join('\n');
    draft.doc = documentFor(next, day);
    if (JSON.stringify(next.settings.reflectionTemplate) !== previousTemplate) draft.template = next.settings.reflectionTemplate;
    draft.version++; draft.dirty = signature(draft.doc) !== draft.base || !!draft.template; draft.cached = false; draft.error = '';
    const version = draft.version, recovery = JSON.stringify({ version: 1, doc: draft.doc, base: draft.base, template: draft.template });
    draft.queue = draft.queue.catch(() => {}).then(() => draft.dirty ? AsyncStorage.setItem(key, recovery) : AsyncStorage.removeItem(key)).then(() => { if (version === draft.version) draft.cached = true; }, () => { if (version === draft.version) draft.cached = false; });
    draft.queue.finally(refresh); refresh();
  }
  async function save() {
    if (!draft.dirty || draft.saving) return;
    const doc = copy(draft.doc), template = draft.template && copy(draft.template), version = draft.version;
    draft.saving = true; draft.error = ''; refresh();
    try {
      await persist(state => {
        (state.journalTitles ??= {})[day] = doc.title;
        (state.journalBlocks ??= {})[day] = doc.blocks || [];
        (state.journal ??= {})[day] = doc.text;
        if (template) state.settings.reflectionTemplate = template;
      });
      if (version === draft.version) {
        draft.base = signature(doc); draft.dirty = false; draft.template = undefined;
        draft.queue = draft.queue.catch(() => {}).then(() => AsyncStorage.removeItem(key)).catch(() => {});
        await draft.queue;
      }
    } catch { draft.error = 'Could not save · draft retained'; }
    finally { draft.saving = false; refresh(); }
  }
  const status = draft.error || (draft.saving ? 'Saving…' : draft.dirty ? (draft.cached ? 'Local draft · Save journal to sync' : 'Draft in memory · save before closing') : 'Saved on device');
  return { data, update, save, dirty: draft.dirty, saving: draft.saving, status };
}
