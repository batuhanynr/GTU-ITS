import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../helpers/database.js';
after(() => prisma.$disconnect());

// The partial unique index for active internships is created by a raw-SQL migration and
// cannot be expressed in schema.prisma. Guard it so a `prisma migrate dev` cannot silently
// drop it without turning CI red.
test('the active-internship partial unique index exists', async () => {
    const rows = await prisma.$queryRaw`
        SELECT indexname FROM pg_indexes WHERE indexname = 'Internship_active_or_passed_unique'`;
    assert.equal(rows.length, 1, 'Internship_active_or_passed_unique is missing — a migrate dev may have dropped it');
});

// The foreign-key indexes should be present (Postgres does not auto-index FKs).
test('the foreign-key indexes exist', async () => {
    const rows = await prisma.$queryRaw`
        SELECT indexname FROM pg_indexes
        WHERE indexname IN ('Internship_termId_idx','Internship_studentId_idx','Student_departmentId_idx','User_roleId_idx')`;
    assert.equal(rows.length, 4);
});
