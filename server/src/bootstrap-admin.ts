import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import seedData from "./i18n/seed.zh-CN.json";

export async function ensureSuperAdmin(db: PrismaClient, password: string) {
  const schoolId = 1;
  const studentId = "20260000";
  const where = { schoolId_studentId: { schoolId, studentId } };
  const existing = await db.user.findUnique({ where });
  if (existing) {
    if (existing.role !== "SUPER_ADMIN")
      throw new Error(
        "Super administrator student ID already belongs to another account",
      );
    return;
  }
  if (password.length < 12 || password.length > 128)
    throw new Error("SUPER_ADMIN_PASSWORD must contain 12 to 128 characters");
  await db.user.create({
    data: {
      studentId,
      schoolId,
      role: "SUPER_ADMIN",
      name: seedData.copy.superAdmin,
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      college: seedData.copy.siteManagement,
      major: seedData.copy.siteManagement,
      grade: "2026",
    },
  });
}

if (require.main === module) {
  const db = new PrismaClient();
  ensureSuperAdmin(db, process.env.SUPER_ADMIN_PASSWORD ?? "")
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
