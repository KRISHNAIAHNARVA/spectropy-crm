import assert from 'node:assert/strict';
import { initials, pageHead, phoneMenu, statLook } from '../src/theme.mjs';

const keys = ['dash', 'leads', 'fu', 'tracker', 'chat', 'inv', 'team'];
assert.deepEqual(phoneMenu(keys, 'dash'), ['dash', 'leads', 'fu', 'tracker']);
assert.deepEqual(phoneMenu(keys, 'team'), ['dash', 'leads', 'fu', 'team'], 'the open page keeps a place');
assert.deepEqual(phoneMenu(keys.slice(0, 4), 'fu'), keys.slice(0, 4));

assert.equal(initials('Priya (calling)'), 'PC');
assert.equal(initials(''), '?');

assert.equal(statLook('overdue follow-ups').hue, 'red');
assert.equal(statLook('fees collected').hue, 'green');
assert.equal(statLook('contract value won').hue, 'violet');

/* Print rules use .report-section:first-of-type, so the heading must not be a <section>. */
assert.ok(pageHead('rep', 'Reports').startsWith('<div class="page-head"'));
console.log('theme tests passed');
