import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { randomInt } from 'node:crypto';
import prisma from '../config/prisma.js';
import { hashPassword } from '../shared/password.js';
import { AppError, BadRequestError, UnauthorizedError, NotFoundError } from '../shared/errors.js';

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email },
    include: { role: true, department: true },
  });
  // Generic message for both missing user and wrong password (no enumeration via login).
  if (!user) throw new UnauthorizedError('Geçersiz e-posta veya şifre.');

  const isPasswordValid = await bcrypt.compare(password ?? '', user.password);
  if (!isPasswordValid) throw new UnauthorizedError('Geçersiz e-posta veya şifre.');

  const token = jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET as string,
    { expiresIn: process.env.JWT_EXPIRE || '7d' } as jwt.SignOptions,
  );

  return res.json({
    message: 'Giriş başarılı!',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      department: user.department,
      requiresPasswordChange: user.requiresPasswordChange,
    },
  });
}

// 1. Step: Request a password reset code.
export async function forgotPassword(req: Request, res: Response) {
  const { email } = req.body;

  // Read mail settings at request time, after the application loads its environment.
  if (!process.env.EMAIL_USER?.trim() || !process.env.EMAIL_PASS?.trim()) {
    throw new AppError('Şifre sıfırlama e-postası yapılandırılmamış. Sistem yöneticinizle iletişime geçiniz.', 503);
  }
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new NotFoundError('Bu e-posta adresi ile kayıtlı kullanıcı bulunamadı.');

  const code = randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.passwordResetToken.deleteMany({ where: { email } });
  await prisma.passwordResetToken.create({ data: { email, token: code, expiresAt } });

  try {
    const result = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'ITS Şifre Sıfırlama Kodu',
      text: `Şifre sıfırlama kodunuz: ${code}\n\nBu kod 15 dakika süreyle geçerlidir.`,
    });
    // nodemailer 10 types `accepted` as a plain list of recipient addresses.
    const delivered = result.accepted?.some(r => r === email);
    if (!delivered) throw new Error('Recipient not accepted');
  } catch {
    // Remove only the failed request's code, leaving concurrent requests untouched.
    await prisma.passwordResetToken.deleteMany({ where: { email, token: code } });
    throw new AppError('E-posta gönderilemedi. Lütfen tekrar deneyin veya sistem yöneticinize başvurun.', 502);
  }

  return res.json({ message: 'Doğrulama kodu e-posta adresinize gönderildi.' });
}

// Max wrong-code attempts before the reset code is locked and must be re-requested.
const MAX_RESET_ATTEMPTS = 5;

// Look up the active code for an email and enforce the attempt limit; throws on failure.
async function checkResetCode(email: unknown, code: unknown) {
  // Reject missing/invalid filters before Prisma can query or update another account's token.
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    throw new BadRequestError('Geçerli e-posta adresi ve altı haneli kod gereklidir.');
  }
  const record = await prisma.passwordResetToken.findFirst({
    where: { email, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!record) throw new BadRequestError('Geçersiz veya süresi dolmuş kod.');
  if (record.attempts >= MAX_RESET_ATTEMPTS) {
    await prisma.passwordResetToken.deleteMany({ where: { id: record.id } });
    throw new AppError('Çok fazla hatalı deneme. Lütfen yeni kod isteyin.', 429);
  }
  if (record.token !== code) {
    // Count the wrong try so the code can be locked after too many attempts.
    await prisma.passwordResetToken.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
    throw new BadRequestError('Geçersiz veya süresi dolmuş kod.');
  }
  return record;
}

// 2. Step: Verify the code.
export async function verifyResetCode(req: Request, res: Response) {
  const { email, code } = req.body || {};
  await checkResetCode(email, code);
  return res.json({ message: 'Kod doğrulandı.', valid: true });
}

// 3. Step: Set a new password.
export async function resetPasswordWithCode(req: Request, res: Response) {
  const { email, code, newPassword } = req.body || {};

  // Enforce a minimum password length (matches the client rule).
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    throw new BadRequestError('Şifre en az 6 karakter olmalıdır.');
  }

  const record = await checkResetCode(email, code);
  const hashedPassword = await hashPassword(newPassword);

  // Claim the code and update the password together so concurrent resets have one winner.
  const changed = await prisma.$transaction(async tx => {
    const consumed = await tx.passwordResetToken.deleteMany({
      where: { id: record.id, email, token: code, attempts: { lt: MAX_RESET_ATTEMPTS }, expiresAt: { gt: new Date() } },
    });
    if (consumed.count !== 1) return false;
    await tx.user.update({ where: { email }, data: { password: hashedPassword } });
    return true;
  });
  if (!changed) throw new BadRequestError('Geçersiz veya süresi dolmuş kod.');

  return res.json({ message: 'Şifreniz başarıyla güncellendi.' });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new BadRequestError('Tüm alanlar zorunludur.');
  }
  if (newPassword.length < 6) {
    throw new BadRequestError('Şifre en az 6 karakter olmalıdır.');
  }

  // Identify the user from the authenticated token, not the request body.
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user) throw new NotFoundError('Kullanıcı bulunamadı.');

  const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
  if (!isPasswordValid) throw new UnauthorizedError('Mevcut şifre yanlış.');

  const hashedNewPassword = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedNewPassword, requiresPasswordChange: false },
  });

  return res.json({ message: 'Şifre başarıyla değiştirildi.' });
}
