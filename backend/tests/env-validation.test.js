import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv, EnvError } from '../src/config/env.js';

const base = { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/db', JWT_SECRET: 'a'.repeat(16) };

test('accepts a valid environment and returns the parsed values', () => {
    const env = validateEnv({ ...base });
    assert.equal(env.JWT_SECRET, 'a'.repeat(16));
});

test('rejects a missing database url', () => {
    assert.throws(() => validateEnv({ JWT_SECRET: base.JWT_SECRET }), EnvError);
});

test('rejects a missing or short jwt secret', () => {
    assert.throws(() => validateEnv({ DATABASE_URL: base.DATABASE_URL }), EnvError);
    assert.throws(() => validateEnv({ ...base, JWT_SECRET: 'short' }), EnvError);
});

test('requires a stronger secret in production', () => {
    assert.throws(() => validateEnv({ ...base, NODE_ENV: 'production' }), EnvError);
    assert.doesNotThrow(() => validateEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'z'.repeat(32) }));
});
