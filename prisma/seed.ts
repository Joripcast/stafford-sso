import { PrismaClient, type CanonicalRole, type DivisionCode, type FleetApp } from '@prisma/client';
import { hashPassword, hashScryptPassword } from '../src/lib/security';
import { mapCanonicalToNativeRole } from '../src/lib/canonical-rbac';

const prisma = new PrismaClient();

async function main() {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_DEV_SEED !== 'true'
  ) {
    throw new Error(
      'SEED_ABORTED: prisma/seed.ts ditolak di NODE_ENV=production tanpa ALLOW_DEV_SEED=true.'
    );
  }

  const bcryptCreds = await hashPassword('Stafford@2026!');
  const scryptCreds = hashScryptPassword('Stafford@2026!');

  const seedUsers: Array<{
    email: string;
    fullName: string;
    nrp: string;
    canonicalRole: CanonicalRole;
    divisionCode: DivisionCode | null;
    badgeHex: string;
    useScrypt?: boolean;
  }> = [
      {
        email: 'admin@gsi.co.id',
        fullName: 'IT Administrator GSI (Super Admin)',
        nrp: 'GSI-0001',
        canonicalRole: 'SYSTEM_ADMIN',
        divisionCode: 'DS',
        badgeHex: '#4338CA',
      },
      {
        email: 'darmawan.bod@gsi.co.id',
        fullName: 'Darmawan (Executive BOD)',
        nrp: 'GSI-0002',
        canonicalRole: 'EXECUTIVE_BOD',
        divisionCode: null,
        badgeHex: '#0F172A',
        useScrypt: true,
      },
      {
        email: 'staff.hc@gsi.co.id',
        fullName: 'Sari Wijaya (Head Dept HCGA)',
        nrp: 'GSI-0003',
        canonicalRole: 'HC_OFFICER',
        divisionCode: 'HCGA',
        badgeHex: '#0A7B83',
      },
      {
        email: 'mentor.digital@gsi.co.id',
        fullName: 'Andi Pratama (Mentor DS)',
        nrp: 'GSI-0004',
        canonicalRole: 'DIVISION_MENTOR',
        divisionCode: 'DS',
        badgeHex: '#D9810D',
      },
      {
        email: 'employee.ops@gsi.co.id',
        fullName: 'Rizal Hidayat (Karyawan Reguler MS)',
        nrp: 'GSI-0005',
        canonicalRole: 'DIV_STAFF',
        divisionCode: 'MS',
        badgeHex: '#0084D1',
      },
      {
        email: 'aulia.rahmawati@itb.ac.id',
        fullName: 'Aulia Rahmawati (Intern DS)',
        nrp: 'INT-2026-001',
        canonicalRole: 'INTERN',
        divisionCode: 'DS',
        badgeHex: '#0D9488',
      },
    ];

  const fleetApps: FleetApp[] = ['STAFFORD', 'RAHMA', 'PRESTON', 'DERBY'];

  for (const u of seedUsers) {
    const creds = u.useScrypt ? scryptCreds : bcryptCreds;
    const saved = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        fullName: u.fullName,
        nrp: u.nrp,
        canonicalRole: u.canonicalRole,
        divisionCode: u.divisionCode,
        badgeHex: u.badgeHex,
      },
      create: {
        email: u.email,
        fullName: u.fullName,
        nrp: u.nrp,
        passwordHash: creds.passwordHash,
        pwdSig: creds.pwdSig,
        canonicalRole: u.canonicalRole,
        divisionCode: u.divisionCode,
        badgeHex: u.badgeHex,
        isActive: true,
      },
    });

    for (const app of fleetApps) {
      await prisma.userRoleMapping.upsert({
        where: { userId_targetApp: { userId: saved.id, targetApp: app } },
        update: {
          canonicalRole: u.canonicalRole,
          nativeRole: mapCanonicalToNativeRole(
            u.canonicalRole,
            app,
            u.divisionCode
          ),
          divisionCode: u.divisionCode,
        },
        create: {
          userId: saved.id,
          targetApp: app,
          canonicalRole: u.canonicalRole,
          nativeRole: mapCanonicalToNativeRole(
            u.canonicalRole,
            app,
            u.divisionCode
          ),
          divisionCode: u.divisionCode,
        },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
