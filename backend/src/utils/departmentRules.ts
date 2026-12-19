import { z } from 'zod';
import db from '../config/prisma.js';
import { ELIGIBILITY_CONFIG, type EligibilityConfig } from './eligibility.js';

// A department may override the eligibility thresholds; anything it leaves out uses the
// university defaults. Admins edit these rules (issue #121); applications apply them (#120).
const rulesSchema = z
  .object({
    ectsThreshold: z
      .object({ STAJ1: z.number().int().positive(), STAJ2: z.number().int().positive() })
      .partial(),
  })
  .partial();

export function mergeDepartmentRules(rules: unknown): EligibilityConfig {
  const parsed = rulesSchema.safeParse(rules ?? {});
  const overrides = parsed.success ? parsed.data : {};
  return {
    ...ELIGIBILITY_CONFIG,
    ectsThreshold: { ...ELIGIBILITY_CONFIG.ectsThreshold, ...(overrides.ectsThreshold ?? {}) },
  };
}

export async function getDepartmentConfig(departmentId: number): Promise<EligibilityConfig> {
  const department = await db.department.findUnique({
    where: { id: departmentId },
    select: { rules: true },
  });
  return mergeDepartmentRules(department?.rules);
}
