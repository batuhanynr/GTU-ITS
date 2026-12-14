import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePdfSignature } from '../src/middlewares/pdfUpload.js';

test('rejects an upload whose bytes are not a PDF, even with a pdf mimetype', () => {
    let err;
    validatePdfSignature({ file: { mimetype: 'application/pdf', buffer: Buffer.from('<html>not a pdf') } }, {}, e => { err = e; });
    assert.equal(err?.statusCode, 400);
});

test('accepts an upload that starts with the PDF signature', () => {
    let called = false, err;
    validatePdfSignature({ file: { buffer: Buffer.from('%PDF-1.7\n...') } }, {}, e => { called = true; err = e; });
    assert.ok(called);
    assert.equal(err, undefined);
});

test('passes through when no file is attached', () => {
    let called = false, err;
    validatePdfSignature({}, {}, e => { called = true; err = e; });
    assert.ok(called);
    assert.equal(err, undefined);
});
