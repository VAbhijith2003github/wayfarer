const primarySections = ['Overview', 'Tasks', 'Journal', 'Habit tracker', 'More'];
function mobileSection(section) {
  if (['Planner', 'Recurring', 'Archived'].includes(section)) return 'Tasks';
  return primarySections.includes(section) ? section : 'More';
}
module.exports = { primarySections, mobileSection };
