import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isNewer, versionIn } from '../../src/version.ts'

test('versions like 1.4.2 only ever move forward', () => {
  assert.equal(isNewer('1.4.3', '1.4.2'), true)
  assert.equal(isNewer('1.10.0', '1.9.9'), true)
  assert.equal(isNewer('v2.0.0', '1.9.9'), true)
  assert.equal(isNewer('1.4.2', '1.4.2'), false)
  assert.equal(isNewer('1.4.1', '1.4.2'), false, 'an old copy of the version file must not pull a tab back')
})

test('any other kind of version is new when it differs', () => {
  assert.equal(isNewer('9f31c2a', '0b7d1e4'), true)
  assert.equal(isNewer('0b7d1e4', '0b7d1e4'), false)
  assert.equal(isNewer('1.4.2-beta.2', '1.4.2-beta.1'), true)
  assert.equal(isNewer('2026-12-22T21:00', '2026-12-22T22:00'), true)
})

test('a version file is only read when it is one', () => {
  assert.equal(versionIn('{"version": "1.4.2"}'), '1.4.2')
  assert.equal(versionIn('{"version": " 1.4.2\\n"}'), '1.4.2')
  assert.equal(versionIn('{"version": 7}'), '7')
  const others = ['', '<!doctype html>', '{"version": "1.4', 'null', '[]', '{}', '{"version": ""}', '{"version": null}']
  for (const other of [...others, JSON.stringify({ version: 'x'.repeat(300) })]) assert.equal(versionIn(other), null)
})
