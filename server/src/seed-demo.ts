import { type Level, PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";
import { constants, copyFile, mkdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { seedExchangeRooms } from "./seed-exchanges";
import seedData from "./i18n/seed.zh-CN.json";
import type { AdminPermission } from "./validation";

export async function seedDemo(
  db: PrismaClient,
  permissions: readonly AdminPermission[] = [],
) {
  const passwordHash = await argon2.hash("Demo@12345", {
    type: argon2.argon2id,
  });
  const uploads = join(process.cwd(), "uploads", "demo");
  await mkdir(uploads, { recursive: true });
  for (const { poster } of seedData.competitions) {
    if (!poster) continue;
    const filename = basename(poster);
    try {
      await copyFile(
        join(__dirname, "../prisma/posters", filename),
        join(uploads, filename),
        constants.COPYFILE_EXCL,
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }

  await db.$transaction(
    async (tx) => {
      for (const schoolId of new Set(
        seedData.competitions.map((entry) => entry.schoolId),
      )) {
        await tx.$queryRaw`SELECT id FROM School WHERE id = ${schoolId} FOR UPDATE`;
        const users = new Map<string, number>();
        for (const account of seedData.accounts) {
          const { studentId } = account;
          const where = { schoolId_studentId: { schoolId, studentId } };
          const existing = await tx.user.findUnique({
            where,
            select: { id: true, sharedDemo: true },
          });
          if (
            (existing && !existing.sharedDemo) ||
            (!existing &&
              (await tx.admissionApplication.findUnique({
                where,
                select: { id: true },
              })))
          ) {
            throw new Error(
              `School ${schoolId}: demo ID ${studentId} is in use`,
            );
          }
          const admin = studentId === "20259999";
          const user =
            existing ??
            (await tx.user.create({
              data: {
                ...account,
                schoolId,
                passwordHash,
                sharedDemo: true,
                grade: "2025",
                college:
                  studentId === "20250003"
                    ? seedData.copy.artCollege
                    : seedData.copy.computerCollege,
                role: admin ? "ADMIN" : "STUDENT",
                permissions: admin ? [...permissions] : [],
              },
              select: { id: true },
            }));
          users.set(studentId, user.id);
        }

        const submitterId = users.get("20259999")!;
        let sampleCompetitionId: number | undefined;
        for (const entry of seedData.competitions.filter(
          (entry) => entry.schoolId === schoolId,
        )) {
          const { days, team, skills, level, ...fields } = entry;
          const existing = await tx.competition.findFirst({
            where: { schoolId, name: entry.name, submitterId },
            select: { id: true },
          });
          const now = Date.now();
          const event =
            existing ??
            (await tx.competition.create({
              data: {
                ...fields,
                submitterId,
                level: level as Level,
                status: "APPROVED",
                signEnd: new Date(now + days * 86400000),
                contestStart: new Date(now + (days + 7) * 86400000),
              },
              select: { id: true },
            }));
          // Only backfill a missing illustration on the matching published demo fixture.
          if (existing && entry.poster && entry.schoolId !== 1) {
            await tx.competition.updateMany({
              where: {
                id: event.id,
                schoolId,
                submitterId,
                name: entry.name,
                organizer: entry.organizer,
                description: entry.description,
                type: entry.type,
                status: "APPROVED",
                poster: null,
              },
              data: { poster: entry.poster },
            });
          }
          if (!sampleCompetitionId || (entry.type === "DESIGN" && entry.poster))
            sampleCompetitionId = event.id;
          const design = entry.type === "DESIGN";
          const leaderId = users.get(design ? "20250003" : "20250002")!;
          const where = { competitionId: event.id, leaderId };
          if (await tx.team.findFirst({ where, select: { id: true } }))
            continue;
          await tx.team.create({
            data: {
              ...where,
              name: team,
              maxMember: entry.type === "PROGRAMMING" ? 3 : 5,
              description: design
                ? seedData.copy.designDescription
                : seedData.copy.teamDescription,
              needMajor: [],
              needSkills: skills,
              requireText: seedData.copy.requirements,
              members: { create: { userId: leaderId } },
              recruit: {
                create: { reviewStatus: "APPROVED", reviewedAt: new Date() },
              },
            },
          });
          await tx.competitionActivity.create({
            data: { competitionId: event.id, userId: leaderId, kind: "JOIN" },
          });
        }
        if (sampleCompetitionId)
          await seedExchangeRooms(tx, schoolId, users, sampleCompetitionId);
      }
    },
    { timeout: 30000 },
  );
  console.log("Demo accounts, competitions and recruits are ready.");
}

if (require.main === module) {
  const db = new PrismaClient();
  seedDemo(db)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
