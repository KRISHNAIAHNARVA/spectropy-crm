import assert from 'node:assert/strict';
import test from 'node:test';
import { leadContactMessage, normalizeLeadPhone } from '../src/lead-contact.mjs';

test('normalizes Indian local numbers for calling and WhatsApp', () => {
  assert.deepEqual(normalizeLeadPhone('98765 43210'), {
    tel: '+919876543210',
    whatsapp: '919876543210'
  });
  assert.deepEqual(normalizeLeadPhone('09876543210'), {
    tel: '+919876543210',
    whatsapp: '919876543210'
  });
});

test('preserves explicit international phone numbers', () => {
  assert.deepEqual(normalizeLeadPhone('+44 20 7946 0958'), {
    tel: '+442079460958',
    whatsapp: '442079460958'
  });
  assert.deepEqual(normalizeLeadPhone('0044 20 7946 0958'), {
    tel: '+442079460958',
    whatsapp: '442079460958'
  });
});

test('rejects missing or incomplete phone numbers', () => {
  assert.equal(normalizeLeadPhone(''), null);
  assert.equal(normalizeLeadPhone('12345'), null);
  assert.equal(normalizeLeadPhone('1234567890123456'), null);
});

test('builds a lead-specific contact message with safe fallbacks', () => {
  assert.equal(
    leadContactMessage({ person: 'Ms Rao', school: 'Sunrise School' }),
    'Hello Ms Rao, following up from SPECTROPY regarding Sunrise School programme.'
  );
  assert.equal(
    leadContactMessage({}),
    'Hello, following up from SPECTROPY regarding your school programme.'
  );
});
