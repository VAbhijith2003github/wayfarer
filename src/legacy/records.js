'use strict';
const rewardContextRules = typeof module !== 'undefined' ? require('./rewards') : rewards;

const stopWords = new Set('about after again also and are before can could did does for from had have how into its jin last me mine more much my not now our over please said should some tell than that the their them then there these they this through today too was were what when where which who will with would yesterday you your journals journal entry entries wrote write task tasks quest quests time spent focus projects project minutes days week month'.split(' '));

function searchTerms(text) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => word.length > 2 && !stopWords.has(word)))];
}

function localDay(time, offset = 0) {
  const date = new Date(time);
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

function requestedDates(text, now) {
  const dates = [...new Set(text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [])].sort();
  if (dates.length) return [dates[0], dates.at(-1)];
  if (/\byesterday\b/i.test(text)) return [localDay(now, -1), localDay(now, -1)];
  if (/\btoday\b/i.test(text)) return [localDay(now), localDay(now)];
  const weekday = (new Date(now).getDay() + 6) % 7;
  if (/\blast week\b/i.test(text)) return [localDay(now, -weekday - 7), localDay(now, -weekday - 1)];
  if (/\bthis week\b/i.test(text)) return [localDay(now, -weekday), localDay(now)];
  if (/\b(?:past|last) (?:seven|7) days\b/i.test(text)) return [localDay(now, -6), localDay(now)];
  if (/\b(?:this|last) month\b/i.test(text)) {
    const date = new Date(now);
    const last = /\blast month\b/i.test(text);
    const first = new Date(date.getFullYear(), date.getMonth() - Number(last), 1);
    const end = last ? new Date(date.getFullYear(), date.getMonth(), 0) : date;
    return [localDay(first), localDay(end)];
  }
  return null;
}

const compact = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const clip = (text, max) => text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…';

function excerpt(text, terms) {
  const clean = compact(text);
  const lower = clean.toLowerCase();
  const hits = terms.map(term => lower.indexOf(term)).filter(index => index >= 0);
  const start = hits.length ? Math.max(0, Math.min(...hits) - 65) : 0;
  return (start ? '…' : '') + clip(clean.slice(start), 225);
}

function aiConversation(turns) {
  return (turns ?? []).filter(turn => turn.speaker === 'you' || (turn.speaker === 'jin' && turn.kind === 'ai'));
}

function wayfarerContext(state, message, now = Date.now()) {
  if (/^(hi|hello|hey|good morning|good evening|how are you(?: doing)?)[?! .]*$/i.test(message.trim())) return '';
  const earlier = (state.conversation ?? []).filter(turn => turn.speaker === 'you').slice(-4).reverse();
  const followUp = /^(?:and\b|what about\b|how about\b|can you expand\b|why\b|tell me more\b)/i.test(message.trim()) ||
    /\b(?:that|those|them|the same)\b/i.test(message);
  const prior = followUp ? earlier[0]?.text ?? '' : '';
  const dateRange = requestedDates(message, now) ?? (followUp ? requestedDates(prior, now) : null);
  const within = date => !dateRange || (date && date >= dateRange[0] && date <= dateRange[1]);
  const terms = searchTerms(message);
  const priorTerms = searchTerms(prior);
  const query = message + ' ' + prior;
  const preferences = {
    reward: /\b(coins?|rewards?|armor|emblems?|titles?|memories|memory|seals?|sanctuary|celebrat\w*)\b/i.test(query),
    habit: /\b(habits?|routines?|check.ins?|streaks?)\b/i.test(query),
    journal: /\b(journal|entr(?:y|ies)|wrote|reflect\w*|diary|feel|felt|notes?)\b/i.test(query),
    quest: /\b(quests?|tasks?|completed|commit\w*|unfinished|backlog|todo|to-do|penance)\b/i.test(query),
    project: /\b(projects?|pomodoro|focus|spent|hours?|minutes?|breaks?|sessions?|time)\b/i.test(query),
    xp: /\b(xp|ranks?|level\w*|disciplines?|promot\w*|demot\w*)\b/i.test(query),
    chat: /\b(chat|conversation|we discussed|we talked|i told you|you said)\b/i.test(query)
  };
  const filtered = Object.values(preferences).some(Boolean);
  const records = [];
  const add = (type, date, title, text = '') => {
    if (within(date)) records.push({ type, date, title: compact(title), text: compact(text) });
  };

  const journalDates = new Set([...Object.keys(state.journal), ...Object.keys(state.journalBlocks ?? {}), ...Object.keys(state.journalTitles ?? {})]);
  for (const date of journalDates) {
    const blocks = state.journalBlocks?.[date];
    const title = state.journalTitles?.[date];
    if (title) add('journal', date, 'Journal page', title);
    if (blocks) {
      let heading = '';
      for (const block of blocks) {
        if (!compact(block.text)) continue;
        if (block.type === 'heading') heading = block.text;
        add('journal', date, 'Journal' + (heading ? ' / ' + heading : ''),
          (block.type === 'check' ? (block.checked ? '[done] ' : '[open] ') : '') + block.text);
      }
    } else if (compact(state.journal[date])) {
      for (const section of state.journal[date].match(/[\s\S]{1,500}/g) ?? []) add('journal', date, 'Journal', section);
    }
  }
  for (const [month, habits] of Object.entries(state.habitMonths ?? {})) {
    const first = month + '-01';
    const date = new Date(first + 'T12:00:00');
    const last = localDay(new Date(date.getFullYear(), date.getMonth() + 1, 0));
    if (dateRange && (last < dateRange[0] || first > dateRange[1])) continue;
    for (const habit of habits) {
      const checked = Object.keys(habit.checked ?? {}).filter(day =>
        habit.checked[day] && day >= first && day <= last && within(day)).sort();
      add('habit', dateRange ? (first > dateRange[0] ? first : dateRange[0]) : first,
        'Habit ' + habit.name + ' / ' + month,
        checked.length + ' check-ins in this period. Checked on: ' + (checked.join(', ') || 'none') + '.');
    }
  }
  if (state.rewards) {
    const r=state.rewards;const wallet=rewardContextRules.wallet(state);
    add('reward',localDay(now),'Current coin wallet',wallet.balance+' spendable coins, '+wallet.earned+' earned including welcome coins, '+wallet.spent+' spent, '+wallet.debt+' remaining correction shortfall.');
    add('reward',localDay(now),'Current equipped rewards',JSON.stringify(r.equipped));
    add('reward',localDay(now),'Current reward collection',r.owned.map(id=>rewardContextRules.catalog.find(item=>item.id===id)?.name??id).join(', ')||'No purchased rewards yet.');
    add('reward',localDay(now),'Unlocked titles and character appearances','Titles: '+r.titles.map(id=>rewardContextRules.titleCatalog.find(t=>t.id===id)?.name??id).join(', ')+'. Appearance tiers: '+rewardContextRules.tiers.filter(t=>t.rank<=r.bestRank).map(t=>t.name).join(', ')+'.');
    for(const [week,goal]of Object.entries(r.goals))add('reward',week,'Weekly reward goals',goal.quests+' quests, '+goal.focus+' focus minutes, '+goal.habits+' habit check-ins.');
    for(const spend of r.spends)add('reward',localDay(spend.at),'Coins spent on '+spend.label,spend.cost+' coins.'+(spend.refundedAt?' Returned and refunded.':''));
    for(const id of r.owned){const item=rewardContextRules.catalog.find(i=>i.id===id);const purchase=[...r.spends].reverse().find(t=>!t.refundedAt&&(t.itemId===id||t.id==='shop:'+id));if(item)add('reward',purchase?localDay(purchase.at):localDay(now),'Owned reward '+item.name,item.description+(r.placed.includes(id)?' Placed in camp.':''))}
    for(const item of r.personal)add('reward',localDay(now),'Personal reward '+item.name,item.description+'; price '+item.cost+' coins.');
    for(const item of r.redemptions)add('reward',localDay(item.at),'Redeemed reward '+item.name,item.cost+' coins; '+(item.enjoyed?'marked enjoyed':'ready to enjoy')+'.');
    for(const [id,memory]of Object.entries(r.memories))add('reward',localDay(memory.at),'Memory '+(rewardContextRules.memoryCatalog.find(m=>m.id===id)?.name??id),memory.reflection||'Collected; no AI reflection requested yet.');
    for(const seal of Object.values(r.seals))add('reward',seal.week,'Weekly seal '+seal.type,'Earned for the week of '+seal.week+'.');
  }
  const commitments = new Map();
  for (const [date, day] of Object.entries(state.days)) {
    for (const id of day.quests) {
      if (!commitments.has(id)) commitments.set(id, []);
      commitments.get(id).push(date);
    }
  }
  const areaById = new Map(state.areas.map(area => [area.id, area]));
  const projectById = new Map(state.projects.map(project => [project.id, project]));
  const questById = new Map(state.quests.map(quest => [quest.id, quest]));
  const min = duration => Math.round((duration || 0) / 60000);
  for (const quest of state.quests) {
    if (quest.deletedAt || quest.recurrenceHidden) continue;
    const dates = commitments.get(quest.id) ?? [];
    const done = quest.completed ? localDay(quest.completed) : '';
    const planned = /^\d{4}-\d{2}-\d{2}$/.test(quest.plannedDate ?? '') ? quest.plannedDate : '';
    const relevantDate = planned && within(planned) ? planned : done && within(done) ? done : dates.filter(within).sort().at(-1);
    const group = [areaById.get(quest.area)?.name, projectById.get(quest.project)?.name].filter(Boolean).join(' / ');
    add('quest', relevantDate, 'Task ' + quest.title,
      [group, quest.description, planned ? 'planned ' + planned : '', done ? 'completed ' + done : quest.inProgress ? 'in progress' : 'open',
        min(quest.focus) + ' min lifetime focus, ' + quest.target + ' min target'].filter(Boolean).join('; '));
    if (quest.penance) add('quest', quest.penance.cleared ? localDay(quest.penance.cleared) : relevantDate,
      'Penance for ' + quest.title, quest.penance.note || 'Reflection still open');
  }

  const start = dateRange ? +new Date(dateRange[0] + 'T00:00:00') : -Infinity;
  const endDate = dateRange ? new Date(dateRange[1] + 'T00:00:00') : null;
  if (endDate) endDate.setDate(endDate.getDate() + 1);
  const totals = new Map();
  const taskTotals = new Map();
  let focus = 0;
  let breaks = 0;
  for (const session of state.sessions) {
    const duration = Math.max(0, Math.min(session.start + session.duration, endDate ? +endDate : Infinity) - Math.max(session.start, start));
    if (!duration) continue;
    if (session.mode === 'rest') {
      breaks += duration;
      continue;
    }
    focus += duration;
    const quest = questById.get(session.quest);
    const project = projectById.get(quest?.project);
    const key = project?.name ?? quest?.title ?? 'Unassigned';
    totals.set(key, (totals.get(key) ?? 0) + duration);
    if (project && quest) taskTotals.set(quest.title, (taskTotals.get(quest.title) ?? 0) + duration);
  }
  const topTotals = [...totals].sort((a, b) => b[1] - a[1]);
  for (const [name, duration] of topTotals) {
    records.push({ type: 'project', title: name, text: min(duration) + ' min focus in requested period' });
  }
  for (const [name, duration] of taskTotals) {
    if (terms.some(term => name.toLowerCase().includes(term))) {
      records.push({ type: 'project', title: 'Task focus / ' + name, text: min(duration) + ' min focus in requested period' });
    }
  }
  if (!dateRange) {
    for (const area of state.areas) add('xp', null, 'Discipline ' + area.name,
      area.xp + ' XP; level ' + (Math.floor(area.xp / 100) + 1));
  }
  let xp = 0;
  for (const entry of state.ledger) {
    xp = Math.max(0, xp + entry.amount);
    add('xp', localDay(entry.at), 'XP ' + entry.label, (entry.amount >= 0 ? '+' : '') + entry.amount + ' XP');
  }
  if (preferences.chat) {
    for (const turn of aiConversation(state.conversation)) add('chat', turn.at ? localDay(turn.at) : null,
      turn.speaker === 'you' ? 'Earlier chat (you)' : 'Earlier chat (Jin)', turn.text);
  }

  function score(record) {
    const title = record.title.toLowerCase();
    const text = record.text.toLowerCase();
    const priority = preferences.reward && record.type === 'reward' && ['Current coin wallet','Current reward collection','Current equipped rewards','Unlocked titles and character appearances'].includes(record.title) ? 16 : 0;
    return priority + Number(preferences[record.type]) * 4 + terms.reduce((sum, term) =>
      sum + (title.includes(term) ? 8 : text.includes(term) ? 5 : 0), 0) +
      priorTerms.reduce((sum, term) => sum + Number(title.includes(term) || text.includes(term)) * 2, 0);
  }
  const relevant = records.filter(record => !filtered || score(record) > 0)
    .map(record => ({ record, score: score(record) }))
    .sort((a, b) => b.score - a.score || (b.record.date ?? '').localeCompare(a.record.date ?? ''));

  const scope = dateRange ? dateRange.join(' to ') : 'all saved dates';
  const finished = state.quests.filter(quest => !quest.deletedAt && quest.completed && within(localDay(quest.completed))).length;
  const lines = ['Scope: ' + scope + '.'];
  if (preferences.project) lines.push('Totals: ' + min(focus) + ' focus min; ' + min(breaks) + ' break min.');
  if (preferences.quest) lines.push('Completed tasks: ' + finished + '.');
  if (preferences.xp) lines.push('Current overall XP: ' + xp + '.');
  const included = new Set();
  for (const { record } of relevant) {
    const title = clip(record.title, 100);
    const line = (record.date ? record.date + ' ' : '') + title + ': ' + excerpt(record.text, [...terms, ...priorTerms]);
    if (included.has(line)) continue;
    if (lines.join('\n').length + line.length + 1 > 1200) continue;
    included.add(line);
    lines.push(line);
    if (included.size === 6) break;
  }
  if (!included.size) lines.push('No matching saved records found.');
  return lines.join('\n');
}

if (typeof module !== 'undefined') module.exports = { wayfarerContext };












