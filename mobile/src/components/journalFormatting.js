const journalCommands = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'];
const journalFontSize = type => ['heading', 'subheading'].includes(type) ? 16 : 14;
module.exports = { journalCommands, journalFontSize };
