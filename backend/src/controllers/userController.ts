import type { Request, Response } from 'express';
import prisma from '../config/prisma.js';
import { hashPassword } from '../shared/password.js';
import { BadRequestError } from '../shared/errors.js';

export async function createUser(req: Request, res: Response) {
  const { name, email, username, password, roleId } = req.body;

  if (!email || !username || !password) {
    throw new BadRequestError('Email, username ve password zorunludur.');
  }

  // `name` is required by the schema; fall back to the username if not given.
  const finalName = name || username;
  const hashedPassword = await hashPassword(password);

  // Require an explicit role so missing input cannot create an admin.
  const role = roleId && await prisma.role.findUnique({ where: { id: Number(roleId) } });
  if (!role) {
    throw new BadRequestError('Geçerli bir rol seçilmelidir.');
  }

  try {
    const newUser = await prisma.user.create({
      data: {
        name: finalName,
        email,
        username,
        password: hashedPassword,
        roleId: role.id,
      },
      include: { role: true, department: true },
    });
    const { password: _ignored, ...safeUser } = newUser;
    return res.json(safeUser);
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new BadRequestError('Bu e-posta adresi veya kullanıcı adı zaten kullanılıyor.');
    }
    throw error;
  }
}

export async function getAllUsers(_req: Request, res: Response) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      username: true,
      role: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
  return res.json(users);
}
