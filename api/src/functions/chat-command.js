function parseTrendsCommand(message) {
  const match = message.trim().match(/^\/trends(?:\s+([\s\S]*))?$/i);
  return match ? { topic: (match[1] || '').trim() } : null;
}

module.exports = { parseTrendsCommand };
