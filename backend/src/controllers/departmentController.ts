import { z } from 'zod';
import { mergeDepartmentRules } from '../utils/departmentRules.js';
import type { Request, Response } from 'express';
import prisma from '../config/prisma.js';
import { hashPassword } from '../shared/password.js';
import { BadRequestError, NotFoundError, ConflictError } from '../shared/errors.js';

export async function getAllDepartments(_req: Request, res: Response) {
  const departments = await prisma.department.findMany({ select: { id: true, name: true } });
  return res.json(departments);
}

export async function getDepartmentChair(req: Request, res: Response) {
  const departmentId = Number(req.params.departmentId);

  const chairRole = await prisma.role.findUnique({ where: { name: 'Commission Chair' } });
  if (!chairRole) return res.json(null);

  const chair = await prisma.user.findFirst({
    where: { departmentId, roleId: chairRole.id },
    select: { id: true, name: true, email: true },
  });
  return res.json(chair);
}

export async function createCommissionChair(req: Request, res: Response) {
  const { departmentId, firstName, lastName, email, temporaryPassword } = req.body;

  if (!departmentId || !firstName || !lastName || !email || !temporaryPassword) {
    throw new BadRequestError('Tüm alanlar zorunludur.');
  }

  const chairRole = await prisma.role.findUnique({ where: { name: 'Commission Chair' } });
  if (!chairRole) throw new NotFoundError('Commission Chair rolü bulunamadı.');

  const username = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const fullName = `${firstName} ${lastName}`;
  const hashedPassword = await hashPassword(temporaryPassword);

  try {
    // Roll back the deletion if creating the replacement fails.
    const newChair = await prisma.$transaction(async tx => {
      const existingChair = await tx.user.findFirst({ where: { departmentId, roleId: chairRole.id } });
      if (existingChair) {
        await tx.user.delete({ where: { id: existingChair.id } });
      }
      return tx.user.create({
        data: { name: fullName, username, email, password: hashedPassword, roleId: chairRole.id, departmentId, requiresPasswordChange: true },
        select: { id: true, name: true, email: true, role: true, department: true },
      });
    }, { isolationLevel: 'Serializable' });

    return res.json({ message: 'Komisyon başkanı başarıyla oluşturuldu.', user: newChair });
  } catch (error: any) {
    if (error?.code === 'P2002') throw new BadRequestError('Bu e-posta veya kullanıcı adı zaten kullanılıyor.');
    throw error;
  }
}

export async function removeCommissionChair(req: Request, res: Response) {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId) || userId < 1 || userId > 2147483647) {
    throw new NotFoundError('Komisyon başkanı bulunamadı.');
  }

  // Apply the role condition to the deletion itself so another account type cannot be removed.
  const removed = await prisma.user.deleteMany({ where: { id: userId, role: { name: 'Commission Chair' } } });
  if (removed.count !== 1) throw new NotFoundError('Komisyon başkanı bulunamadı.');

  return res.json({ message: 'Komisyon başkanı başarıyla kaldırıldı.' });
}

export async function getCommissionChairs(_req: Request, res: Response) {
  const chairRole = await prisma.role.findUnique({ where: { name: 'Commission Chair' } });
  if (!chairRole) throw new NotFoundError('Commission Chair rolü bulunamadı.');

  const chairs = await prisma.user.findMany({
    where: { roleId: chairRole.id },
    select: { id: true, username: true, email: true, department: { select: { id: true, name: true } } },
  });
  return res.json(chairs);
}

export async function assignCommissionChair(req: Request, res: Response) {
  const { userId, departmentId } = req.body;
  if (!userId || !departmentId) {
    throw new BadRequestError('Kullanıcı ID ve Bölüm ID gereklidir.');
  }

  try {
    // Check occupancy and move the chair in one transaction to prevent competing assignments.
    const user = await prisma.$transaction(async tx => {
      const target = await tx.user.findUnique({ where: { id: userId }, include: { role: true } });
      if (!target || target.role?.name !== 'Commission Chair') {
        throw new NotFoundError('Komisyon başkanı bulunamadı.');
      }
      const existingChair = await tx.user.findFirst({ where: { departmentId, roleId: target.roleId, id: { not: userId } } });
      if (existingChair) {
        throw new ConflictError('Bu bölümde zaten bir komisyon başkanı var.');
      }
      return tx.user.update({
        where: { id: userId },
        data: { departmentId },
        // Account responses must never include the stored password hash.
        omit: { password: true },
        include: { role: true, department: true },
      });
    }, { isolationLevel: 'Serializable' });

    return res.json({ message: 'Komisyon başkanı başarıyla atandı.', user });
  } catch (error: any) {
    if (error?.code === 'P2034') throw new ConflictError('Başkan ataması değişti. Listeyi yenileyip tekrar deneyiniz.');
    throw error;
  }
}

export async function getCommissionStatus(_req: Request, res: Response) {
  const chairRole = await prisma.role.findUnique({ where: { name: 'Commission Chair' } });
  const memberRole = await prisma.role.findUnique({ where: { name: 'Commission Member' } });
  if (!chairRole && !memberRole) return res.json([]);

  const departments = await prisma.department.findMany({
    include: {
      users: {
        where: { OR: [{ roleId: chairRole?.id }, { roleId: memberRole?.id }] },
        select: { id: true, name: true, email: true, roleId: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  const commissionStatus = departments.map(dept => {
    const chair = dept.users.find(u => u.roleId === chairRole?.id);
    const members = dept.users.filter(u => u.roleId === memberRole?.id);
    return {
      departmentName: dept.name,
      chairName: chair ? chair.name : null,
      member1: members[0] ? members[0].name : null,
      member2: members[1] ? members[1].name : null,
    };
  }).filter(item => item.chairName || item.member1 || item.member2);

  return res.json(commissionStatus);
}

export async function getDepartmentMembers(req: Request, res: Response) {
  const departmentId = Number(req.params.departmentId);

  const memberRole = await prisma.role.findUnique({ where: { name: 'Commission Member' } });
  if (!memberRole) return res.json([]);

  const members = await prisma.user.findMany({
    where: { departmentId, roleId: memberRole.id },
    select: { id: true, name: true, email: true, username: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  return res.json(members);
}

export async function createCommissionMember(req: Request, res: Response) {
  const { departmentId, firstName, lastName, email, temporaryPassword } = req.body;

  if (!departmentId || !firstName || !lastName || !email || !temporaryPassword) {
    throw new BadRequestError('Tüm alanlar zorunludur.');
  }

  const memberRole = await prisma.role.findUnique({ where: { name: 'Commission Member' } });
  if (!memberRole) throw new NotFoundError('Commission Member rolü bulunamadı.');

  const username = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const fullName = `${firstName} ${lastName}`;
  const hashedPassword = await hashPassword(temporaryPassword);

  let newMember;
  try {
    // Serialize the slot check and insert so concurrent requests cannot add a third member.
    newMember = await prisma.$transaction(async tx => {
      const count = await tx.user.count({ where: { departmentId, roleId: memberRole.id } });
      if (count >= 2) return null;
      return tx.user.create({
        data: { name: fullName, username, email, password: hashedPassword, roleId: memberRole.id, departmentId, requiresPasswordChange: true },
        // Keep the hash in storage while returning the fields used by the member screen.
        omit: { password: true },
        include: { role: true, department: true },
      });
    }, { isolationLevel: 'Serializable' });
  } catch (error: any) {
    if (error?.code === 'P2034') throw new ConflictError('Komisyon üyeleri değişti. Listeyi yenileyip tekrar deneyiniz.');
    if (error?.code === 'P2002') throw new BadRequestError('Bu e-posta veya kullanıcı adı zaten kullanılıyor.');
    throw error;
  }
  if (!newMember) throw new BadRequestError('Bu bölümde zaten 2 komisyon üyesi bulunmaktadır.');

  return res.json({ message: 'Komisyon üyesi başarıyla oluşturuldu.', user: newMember });
}

export async function removeCommissionMember(req: Request, res: Response) {
  const userId = Number(req.params.userId);
  await prisma.user.delete({ where: { id: userId } });
  return res.json({ message: 'Komisyon üyesi başarıyla kaldırıldı.' });
}

async function departmentRules(req: Request) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequestError('Geçerli bir bölüm seçin.');
  const department = await prisma.department.findUnique({ where: { id }, select: { id: true, rules: true } });
  if (!department) throw new NotFoundError('Bölüm bulunamadı.');
  return department;
}

export async function getRules(req: Request, res: Response) {
  const { rules } = await departmentRules(req);
  res.json(mergeDepartmentRules(rules).ectsThreshold);
}

const credits = z.number().int().positive().safe();
export async function saveRules(req: Request, res: Response) {
  const input = z.object({ STAJ1: credits, STAJ2: credits }).strict().safeParse(req.body);
  if (!input.success) throw new BadRequestError('AKTS değerlerini pozitif tam sayı olarak girin.');
  const { id, rules } = await departmentRules(req);
  const previous = rules && typeof rules === 'object' && !Array.isArray(rules) ? rules : {};
  await prisma.department.update({
    where: { id }, data: { rules: { ...previous, ectsThreshold: input.data } },
  });
  res.json(input.data);
}
