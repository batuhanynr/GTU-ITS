import type { Request, Response } from 'express';
import prisma from '../config/prisma.js';

// Returns true if the caller may act on the given department; otherwise writes the
// 401/403 response and returns false. Uses the stored role/department, not client input.
export async function departmentAccess(req: Request, res: Response, departmentId: unknown): Promise<boolean> {
  if (!req.user?.userId) {
    res.status(401).json({ error: 'Giriş yapmalısınız.' });
    return false;
  }
  const account = await prisma.user.findUnique({ where: { id: req.user.userId }, include: { role: true } });
  if (!account || !['General Admin', 'Commission Chair', 'Commission Member'].includes(account.role?.name) ||
      (account.role.name !== 'General Admin' && (!account.departmentId || account.departmentId !== Number(departmentId)))) {
    res.status(403).json({ error: 'Bu bölüm için yetkiniz yok.' });
    return false;
  }
  return true;
}
