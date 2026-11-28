import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_CONFIG,
  isLoopbackAddress,
  isLoopbackRequest,
  resolveConfig,
} from '../lib/pure.js';

const req = (remoteAddress, host) => ({ socket: { remoteAddress }, headers: host === undefined ? {} : { host } });

test('isLoopbackAddress accepts the loopback forms only', () => {
  for (const address of ['127.0.0.1', '127.1.2.3', '::1', '::ffff:127.0.0.1', '::FFFF:127.0.0.1']) {
    assert.equal(isLoopbackAddress(address), true, address);
  }
  for (const address of ['10.0.0.5', '192.168.1.20', '::ffff:10.0.0.5', 'localhost', '', null, undefined, 42]) {
    assert.equal(isLoopbackAddress(address), false, String(address));
  }
});

test('isLoopbackRequest requires both a loopback peer and a loopback Host', () => {
  assert.equal(isLoopbackRequest(req('127.0.0.1', '127.0.0.1:8080')), true);
  assert.equal(isLoopbackRequest(req('::1', '[::1]:8080')), true);
  assert.equal(isLoopbackRequest(req('127.0.0.1', 'localhost:8080')), true);

  // A rebinding page connects from loopback but sends its own name as Host.
  assert.equal(isLoopbackRequest(req('127.0.0.1', 'evil.example.com')), false);
  // A LAN client can claim any Host it likes; the peer check still rejects it.
  assert.equal(isLoopbackRequest(req('192.168.1.20', '127.0.0.1:8080')), false);
  // Missing or empty Host fails closed.
  assert.equal(isLoopbackRequest(req('127.0.0.1', '')), false);
  assert.equal(isLoopbackRequest(req('127.0.0.1')), false);
  // Malformed input never throws.
  assert.equal(isLoopbackRequest(null), false);
  assert.equal(isLoopbackRequest({}), false);
});

test('resolveConfig keeps valid values', () => {
  assert.deepEqual(resolveConfig({ refreshMinutes: 30, clickAction: 'topup', showBonus: false }), {
    refreshMinutes: 30,
    clickAction: 'topup',
    showBonus: false,
  });
});

test('resolveConfig falls back on out-of-range and malformed values', () => {
  for (const minutes of [0, -5, 241, 'abc', null, undefined, NaN, Infinity]) {
    assert.equal(resolveConfig({ refreshMinutes: minutes }).refreshMinutes, DEFAULT_CONFIG.refreshMinutes, String(minutes));
  }
  for (const action of ['', 'TOPUP', 'open', null, 1]) {
    assert.equal(resolveConfig({ clickAction: action }).clickAction, DEFAULT_CONFIG.clickAction, String(action));
  }
  for (const flag of ['true', 0, null]) {
    assert.equal(resolveConfig({ showBonus: flag }).showBonus, DEFAULT_CONFIG.showBonus, String(flag));
  }
});

test('resolveConfig rounds fractional minutes and survives junk input', () => {
  assert.equal(resolveConfig({ refreshMinutes: 2.6 }).refreshMinutes, 3);
  assert.deepEqual(resolveConfig(null), DEFAULT_CONFIG);
  assert.deepEqual(resolveConfig([]), DEFAULT_CONFIG);
  assert.deepEqual(resolveConfig('nope'), DEFAULT_CONFIG);
});
