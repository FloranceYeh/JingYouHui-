import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import * as argon2 from "argon2";
import type { z } from "zod";
import { PrismaService } from "./prisma.service";
import type { Account } from "./auth";
import { notifyReviewers } from "./review-notifications";
import {
  admissionAuditSchema,
  admissionQuerySchema,
  registerSchema,
} from "./validation";

const receiptSelect = {
  id: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AdmissionApplicationSelect;
const reviewSelect = {
  ...receiptSelect,
  studentId: true,
  name: true,
  college: true,
  grade: true,
  major: true,
  skillTags: true,
  competitionExperience: true,
  teamworkAnswer: true,
  rejectReason: true,
  reviewedAt: true,
} satisfies Prisma.AdmissionApplicationSelect;

@Injectable()
export class AdmissionService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async submit(data: z.infer<typeof registerSchema>) {
    const { password, ...profile } = data;
    if (!(await this.db.school.findUnique({ where: { id: data.schoolId } }))) {
      throw new BadRequestException("errors.schoolRequired");
    }
    const where = {
      schoolId_studentId: {
        schoolId: data.schoolId,
        studentId: data.studentId,
      },
    };
    if (await this.db.user.findUnique({ where })) {
      throw new ConflictException("errors.studentIdExists");
    }
    const existing = await this.db.admissionApplication.findUnique({
      where,
    });
    if (existing) {
      if (!(await argon2.verify(existing.passwordHash, password))) {
        throw new UnauthorizedException("errors.invalidCredentials");
      }
      if (existing.status !== "REJECTED") {
        throw new ConflictException(
          existing.status === "PENDING"
            ? "errors.admissionPending"
            : "errors.studentIdExists",
        );
      }
      return this.db.$transaction(async (tx) => {
        const result = await tx.admissionApplication.updateMany({
          where: { id: existing.id, status: "REJECTED" },
          data: {
            ...profile,
            status: "PENDING",
            rejectReason: null,
            reviewedAt: null,
          },
        });
        if (!result.count)
          throw new ConflictException("errors.admissionProcessed");
        await notifyReviewers(
          tx,
          profile.schoolId,
          "admissionReview",
          existing.id,
          { name: profile.name, teamworkAnswer: profile.teamworkAnswer },
        );
        return tx.admissionApplication.findUniqueOrThrow({
          where: { id: existing.id },
          select: receiptSelect,
        });
      });
    }
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    return this.db.$transaction(async (tx) => {
      const application = await tx.admissionApplication.create({
        data: { ...profile, passwordHash },
        select: receiptSelect,
      });
      await notifyReviewers(
        tx,
        profile.schoolId,
        "admissionReview",
        application.id,
        { name: profile.name, teamworkAnswer: profile.teamworkAnswer },
      );
      return application;
    });
  }

  async list(schoolId: number, query: z.infer<typeof admissionQuerySchema>) {
    const { page, pageSize, status } = query;
    const where = { schoolId, status };
    const [items, total] = await this.db.$transaction([
      this.db.admissionApplication.findMany({
        where,
        select: reviewSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.admissionApplication.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async review(
    id: number,
    actor: Account,
    schoolId: number,
    data: z.infer<typeof admissionAuditSchema>,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM AdmissionApplication WHERE id = ${id} AND schoolId = ${schoolId} FOR UPDATE`;
      const application = await tx.admissionApplication.findUnique({
        where: { id, schoolId },
      });
      if (!application) throw new NotFoundException("errors.admissionMissing");
      if (application.status !== "PENDING") {
        throw new ConflictException("errors.admissionProcessed");
      }
      if (data.decision === "APPROVE") {
        await tx.user.create({
          data: {
            schoolId: application.schoolId,
            studentId: application.studentId,
            passwordHash: application.passwordHash,
            name: application.name,
            college: application.college,
            grade: application.grade,
            major: application.major,
            skillTags: application.skillTags as Prisma.InputJsonValue,
          },
        });
      }
      const result = await tx.admissionApplication.update({
        where: { id },
        data: {
          status: data.decision === "APPROVE" ? "APPROVED" : "REJECTED",
          rejectReason: data.decision === "REJECT" ? data.reason : null,
          reviewedAt: new Date(),
        },
        select: reviewSelect,
      });
      await tx.auditLog.create({
        data: {
          targetType: "ADMISSION",
          targetId: id,
          actorId: actor.id,
          decision: data.decision,
          reason: data.reason,
        },
      });
      return result;
    });
  }
}
