'use strict';

function jinContext(state, now) {
  const { key, due } = dayInfo(state, now);
  const quests = (state.days[key]?.quests ?? []).map(id => state.quests.find(quest => quest.id === id));
  const open = quests.filter(quest => !quest.completed);
  return {
    open, due,
    done: quests.length - open.length,
    active: state.quests.find(quest => quest.id === state.timer?.quest && !quest.completed),
    backlog: state.quests.find(quest => !quest.completed),
    penance: state.quests.find(quest => quest.penance && !quest.penance.cleared)
  };
}

function jinGreeting(context) {
  const quest = context.active ?? context.open[0];
  if (quest) return `Come, sit a moment. “${quest.title}” is on your path today. How is it going?`;
  if (context.done) return 'You kept your commitments today. Tell me what helped you see them through.';
  return 'Come, sit by the fire. What would you like to work on today?';
}

function jinReply(context, message, previous) {
  const text = message.trim().toLowerCase();
  const words = pattern => pattern.test(text);
  const namedQuest = [context.active, ...context.open, context.backlog].find(quest =>
    quest && text.includes(quest.title.toLowerCase()));
  const quest = namedQuest ?? context.active ?? context.open[0] ?? context.backlog;
  const subject = quest ? `“${quest.title}”` : 'the work in front of you';
  const reason = message.replace(/[.!?]+$/, '').slice(0, 150);
  const reply = (kind, text, choices = ['Help me start', 'Review my day', 'Talk about a Penance']) => ({ kind, text, choices });

  if (words(/\b(penance|ran long|over target)\b/)) {
    if (!context.penance) return reply('penance', 'You have no open Penance. Is there a quest that took longer than you expected? We can look at what slowed you down.');
    return reply('penance', `“${context.penance.title}” ran past its focus target. Think back to the moment you slowed down. Was the next action unclear, or did something interrupt you?`, ['The next step was unclear', 'I got distracted', 'It took more work than I thought']);
  }
  if (words(/\b(review|recap|progress|how did i do|how many|cutoff|missed|xp)\b/)) {
    const status = context.open.length
      ? `${context.open.length} still open. ${context.open.length * MISS_XP} XP is at stake at ${new Date(context.due).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
      : context.done ? 'Every commitment is complete.' : 'The board is open for a new commitment.';
    return reply('review', `Today’s quest board shows ${context.done} complete. ${status} What helped most, or what got in your way?`);
  }
  if (words(/\b(tired|exhausted|sleep|low energy|burnt|burned|rest)\b/)) {
    return reply('energy', `You sound worn out. For ${subject}, choose a five-minute version you can actually finish. If you need a pause first, take the break. What would the smaller version look like?`);
  }
  if (words(/\b(distract\w*|interrupt\w*|phone|scroll\w*|notifications?)\b/)) {
    return reply('distraction', `Something keeps pulling you away. Before your next interval on ${subject}, remove one distraction and write the action you’ll return to if you lose your place. What can you set aside?`);
  }
  if (words(/\b(unclear|confused|overwhelm\w*|too big|more work|underestimated|complicated)\b/)) {
    return reply('clarity', `Let’s make ${subject} smaller. Pick the first step that would leave something you can see or check. Tell me what that step is, in one sentence.`);
  }
  if (words(/\b(start|stuck|begin|avoid\w*|procrastinat\w*)\b/)) {
    return reply('start', quest
      ? `Let’s take ${subject}. If you had five minutes and only needed to make a start, what would you do first?`
      : 'Think of one thing you’d like to move forward. Tell me what it is, and we can turn it into a small first step.',
    ['I’m low on energy', 'The next step is unclear', 'I keep getting distracted']);
  }
  if (words(/^(yes|okay|ok|sure|ready|i can do that)[.! ]*$/)) {
    return reply('ready', quest ? `Good. Start a focus interval on ${subject} when you’re ready. Work until you reach the small step you chose, then check how it went.`
      : 'Good. Put the step on your quest board so you have a clear place to start.');
  }
  if (words(/^(hi|hey|hello|good (morning|evening))[.! ]*$/)) {
    return reply('greeting', 'Hello. Come sit for a moment. How’s your day going?');
  }
  if (words(/^how are you(?: doing)?[?!. ]*$/)) {
    return reply('greeting', 'I’m glad for a quiet moment by the fire. How are you doing today?');
  }
  if (words(/^(thanks|thank you)[.! ]*$/)) {
    return reply('thanks', 'Anytime. Come back to the fire when you need to think something through.');
  }
  if (['start', 'energy', 'clarity', 'distraction'].includes(previous)) {
    return reply('ready', `I heard you. Put “${reason}” in your own words as one action you can check off. Would you like to start there?`, ['I’m ready', 'The next step is still unclear', 'Review my day']);
  }
  if (previous === 'review') {
    return reply('reflection', `You mentioned “${reason}.” Save a line about that in your Field Journal and choose one thing to repeat or change tomorrow.`);
  }
  return reply('clarify', `Tell me a little more about “${reason}.” Are you looking for a first step, trying to recover after a rough session, or looking back on the day?`);
}

if (typeof module !== 'undefined') module.exports = { jinGreeting, jinReply };

