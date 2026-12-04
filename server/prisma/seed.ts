import seedData from "../src/i18n/seed.zh-CN.json";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import { copyFile, mkdir } from "node:fs/promises";
import { basename, join } from "node:path";

import { adminPermissions } from "../src/validation";

const db = new PrismaClient();
const daysFromNow = (days: number) => new Date(Date.now() + days * 86400000);

async function seed() {
  const passwordHash = await argon2.hash("Demo@12345", {
    type: argon2.argon2id,
  });
  const accounts = seedData.accounts;
  const schoolId = 1; // Original demo competitions and accounts belong to AHNU.
  if (process.env.SUPER_ADMIN_PASSWORD) {
    const studentId = "20260000";
    const where = { schoolId_studentId: { schoolId, studentId } };
    const existing = await db.user.findUnique({ where });
    if (existing && existing.role !== "SUPER_ADMIN")
      throw new Error(
        "Super administrator student ID already belongs to another account",
      );
    if (!existing) {
      const password = process.env.SUPER_ADMIN_PASSWORD;
      if (password.length < 12 || password.length > 128)
        throw new Error(
          "SUPER_ADMIN_PASSWORD must contain 12 to 128 characters",
        );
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
  }
  const users = [];
  for (const account of accounts) {
    users.push(
      await db.user.upsert({
        where: {
          schoolId_studentId: { schoolId, studentId: account.studentId },
        },
        update: {},
        create: {
          ...account,
          sharedDemo: true,
          schoolId,
          passwordHash,
          college:
            account.studentId === "20250003"
              ? seedData.copy.artCollege
              : seedData.copy.computerCollege,
          grade: "2025",
          permissions:
            account.studentId === "20259999" ? [...adminPermissions] : [],
          role: account.studentId === "20259999" ? "ADMIN" : "STUDENT",
        },
      }),
    );
  }
  const competitions = seedData.competitions;
  const admin = accounts.find((account) => account.studentId === "20259999")!;
  for (const otherSchoolId of [2, 3]) {
    await db.user.upsert({
      where: {
        schoolId_studentId: {
          schoolId: otherSchoolId,
          studentId: admin.studentId,
        },
      },
      update: {},
      create: {
        ...admin,
        sharedDemo: true,
        schoolId: otherSchoolId,
        passwordHash,
        grade: "2025",
        college: seedData.copy.computerCollege,
        permissions: [...adminPermissions],
        role: "ADMIN",
      },
    });
  }
  for (const entry of competitions) {
    const existing = await db.competition.findFirst({
      where: { name: entry.name, submitterId: users[3].id },
    });
    const { days, ...data } = entry;
    if (entry.poster) {
      const directory = join(__dirname, "../uploads/demo");
      await mkdir(directory, { recursive: true });
      const filename = basename(entry.poster);
      await copyFile(
        join(__dirname, "posters", filename),
        join(directory, filename),
      );
    }
    const event =
      existing ??
      (await db.competition.create({
        data: {
          ...data,
          schoolId,
          level: data.level as "SCHOOL" | "PROVINCE" | "NATIONAL",
          signEnd: daysFromNow(days),
          contestStart: daysFromNow(days + 7),
          status: "APPROVED",
          submitterId: users[3].id,
        },
      }));
    const leader = entry.type === "DESIGN" ? users[2] : users[1];
    const name =
      entry.type === "PROGRAMMING"
        ? seedData.copy.programmingTeam
        : entry.type === "DESIGN"
          ? seedData.copy.designTeam
          : entry.type === "INNOVATION"
            ? seedData.copy.innovationTeam
            : seedData.copy.academicTeam;
    if (
      !(await db.team.findFirst({
        where: { competitionId: event.id, leaderId: leader.id },
      }))
    ) {
      await db.team.create({
        data: {
          competitionId: event.id,
          leaderId: leader.id,
          name,
          maxMember: entry.type === "PROGRAMMING" ? 3 : 5,
          description:
            entry.type === "DESIGN"
              ? seedData.copy.designDescription
              : seedData.copy.teamDescription,
          needMajor: [],
          needSkills:
            entry.type === "DESIGN"
              ? [seedData.copy.uiSkill, seedData.copy.frontendSkill]
              : entry.type === "PROGRAMMING"
                ? ["C++", "Python"]
                : [seedData.copy.dataSkill, seedData.copy.planningSkill],
          requireText: seedData.copy.requirements,
          members: { create: { userId: leader.id } },
          recruit: {
            create: { reviewStatus: "APPROVED", reviewedAt: new Date() },
          },
        },
      });
    }
  }
  console.log(
    "Seed ready. Student 20250001 / leader 20250002 / admin 20259999. Password Demo@12345",
  );
}
seed().finally(() => db.$disconnect());
