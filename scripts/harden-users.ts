import crypto from 'node:crypto';
import { prisma } from '../src/lib/prisma';
import { hashPassword, verifyPassword } from '../src/lib/security';

const DEV_PASSWORD = 'Stafford@2026!';

async function main() {
  const args = new Set(process.argv.slice(2));
  const deactivate = args.has('--deactivate');
  const rotate = args.has('--rotate');

  const users = await prisma.user.findMany({
    select: { id: true, email: true, passwordHash: true, isActive: true },
  });

  const flagged: typeof users = [];
  for (const u of users) {
    if (await verifyPassword(DEV_PASSWORD, u.passwordHash)) {
      flagged.push(u);
    }
  }

  console.log(`Ditemukan ${flagged.length} akun menggunakan kata sandi development.`);
  if (!deactivate && !rotate) return;

  for (const u of flagged) {
    if (deactivate) {
      await prisma.user.update({
        where: { id: u.id },
        data: { isActive: false, minTokenIat: BigInt(Date.now()) },
      });
      console.log(`Dinonaktifkan: ${u.email}`);
    } else if (rotate) {
      const randomPass = crypto.randomBytes(24).toString('hex');
      const { passwordHash, pwdSig } = await hashPassword(randomPass);
      await prisma.user.update({
        where: { id: u.id },
        data: { passwordHash, pwdSig, minTokenIat: BigInt(Date.now()) },
      });
      console.log(`Sandi dirotasi: ${u.email}`);
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
