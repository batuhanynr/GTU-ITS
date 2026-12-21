import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { context, prisma } from '../helpers/database.js';
after(() => prisma.$disconnect());

async function docText(bytes) {
    const zip = await JSZip.loadAsync(bytes);
    return zip.file('word/document.xml').async('string');
}

// Issue #78 / #124: a commission evaluation report records grades, so it must leave out
// ungraded internships; only an explicit selection or grade filter may include them.
test('commission report excludes ungraded internships', { timeout: 20000 }, async t => {
    const c = await context(t);
    const chair = await c.user();
    const term = await c.term();
    const body = c.body(term.id);

    // Graded Staj 1, then an ungraded Staj 2 (different company) for the same student.
    let r = await c.request(chair, '/internship/create', body);
    const gradedId = r.data.internship.id;
    await c.request(chair, '/grade-internship', { internshipId: gradedId, grade: 'S' });
    const companyB = `${body.companyName}B`; c.companies.push(companyB);
    r = await c.request(chair, '/internship/create', { ...body, internshipType: 'STAJ2', companyName: companyB });
    const ungradedId = r.data.internship.id;

    // Commission report: no selection, default grade filter.
    const report = await c.request(chair, '/internship/generate-report', {
        termId: term.id, departmentId: c.department.id,
    });
    assert.equal(report.status, 200);
    const xml = await docText(report.bytes);

    const pending = await c.request(chair, '/internship/generate-report', {
        termId: term.id, departmentId: c.department.id, gradeFilter: 'ungraded',
    });
    assert.equal(pending.status, 200);
    assert.ok(xml.includes(body.companyName), 'graded internship is present');
    assert.ok(!xml.includes(companyB), 'ungraded internship is excluded');

    assert.equal((await prisma.internship.findUnique({ where: { id: gradedId } })).isReported, true);
    assert.equal((await prisma.internship.findUnique({ where: { id: ungradedId } })).isReported, false);
});
