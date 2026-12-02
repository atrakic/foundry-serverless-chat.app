const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTrendsCommand } = require('./chat-command');

test('parseTrendsCommand accepts /trends with an optional topic', () => {
  assert.deepEqual(parseTrendsCommand('/trends'), { topic: '' });
  assert.deepEqual(parseTrendsCommand('  /TRENDS  AI agents  '), { topic: 'AI agents' });
  assert.equal(parseTrendsCommand('/trending AI agents'), null);
});
