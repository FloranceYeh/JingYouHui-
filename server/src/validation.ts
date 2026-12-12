import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { t } from "./i18n";

const text = z.string().trim().min(1).max(120);
const longText = z.string().trim().min(1).max(10000);
const tags = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .transform((values) => [...new Set(values)]);
const profile = z.object({
  name: text,
  college: text,
  major: text,
  grade: z.string().regex(/^20\d{2}$/, "validation.grade"),
  skillTags: tags.default([]),
});

export const registerSchema = profile
  .extend({
    schoolId: z.number().int().positive(),
    studentId: z.string().regex(/^\d{6,20}$/, "validation.studentId"),
    password: z.string().min(8).max(128),
    skillTags: tags.refine((values) => values.length > 0, "validation.skills"),
    competitionExperience: z.string().trim().min(1).max(5000),
    teamworkAnswer: z.string().trim().min(1).max(5000),
  })
  .strict();
export const loginSchema = registerSchema.pick({
  schoolId: true,
  studentId: true,
  password: true,
});
export const basicProfileSchema = profile.strict();
export const changePasswordSchema = z
  .object({
    currentPassword: registerSchema.shape.password,
    newPassword: registerSchema.shape.password,
    confirmPassword: registerSchema.shape.password,
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordConfirmation",
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "validation.passwordUnchanged",
  });
const portfolioText = z
  .string()
  .trim()
  .max(5000)
  .transform((value) => value || null)
  .optional();
const contactValue = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[^\p{Cc}]+$/u);
const contactMethod = z.union([
  z.strictObject({
    type: z.enum(["phone", "qq", "wechat", "github"]),
    value: contactValue,
  }),
  z.strictObject({
    type: z.literal("custom"),
    label: z
      .string()
      .trim()
      .min(1)
      .max(30)
      .regex(/^[^\p{Cc}]+$/u),
    value: contactValue,
  }),
]);
export const profileSchema = basicProfileSchema.extend({
  achievements: portfolioText,
  experience: portfolioText,
  contactMethods: z.array(contactMethod).max(12).optional(),
});
export const admissionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});
export const admissionAuditSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((data) => data.decision === "APPROVE" || !!data.reason, {
    message: "validation.rejectReason",
    path: ["reason"],
  });
export const adminPermissions = [
  "ADMISSIONS",
  "COMPETITION_REVIEW",
  "COMPETITION_EDIT",
  "RECRUITS",
  "TEAMS",
  "USER_PROFILE",
  "USER_ACCESS",
] as const;
export type AdminPermission = (typeof adminPermissions)[number];
export const permissionSchema = z
  .object({
    permissions: z
      .array(z.enum(adminPermissions))
      .max(adminPermissions.length)
      .transform((values) => [...new Set(values)]),
  })
  .strict();
export const accessSchema = z.object({ disabled: z.boolean() }).strict();
export const competitionEditSchema = z
  .object({
    name: text,
    organizer: text,
    level: z.enum(["SCHOOL", "PROVINCE", "NATIONAL"]),
    type: text,
    signEnd: z.iso.datetime({ offset: true }),
    contestStart: z.iso.datetime({ offset: true }),
    description: longText,
  })
  .strict()
  .refine((data) => new Date(data.signEnd) <= new Date(data.contestStart), {
    message: "validation.signEndOrder",
    path: ["signEnd"],
  });
export const adminCompetitionEditSchema = competitionEditSchema.safeExtend({
  removePoster: z.literal("true").optional(),
});
export const competitionSchema = competitionEditSchema.refine(
  (data) => new Date(data.signEnd) > new Date(),
  {
    message: "validation.signEndFuture",
    path: ["signEnd"],
  },
);
export const teamFields = z.object({
  name: text,
  description: longText,
  needMajor: tags.default([]),
  needSkills: tags.default([]),
  requireText: z.string().trim().max(5000).default(""),
  maxMember: z.number().int().min(1).max(30),
});
export const teamSchema = teamFields
  .extend({ competitionId: z.number().int().positive() })
  .strict();
export const teamEditSchema = teamFields.strict();
export const applicationSchema = z
  .object({
    teamId: z.number().int().positive(),
    intro: longText,
    advantage: z.string().trim().max(5000).default(""),
    contact: z.string().trim().min(1).max(200),
  })
  .strict();
export const decisionSchema = z
  .object({
    status: z.enum(["ACCEPTED", "REJECTED"]),
    rejectReason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((data) => data.status !== "REJECTED" || !!data.rejectReason, {
    message: "validation.rejectReason",
    path: ["rejectReason"],
  });
export const auditSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT", "OFFLINE"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((data) => data.decision === "APPROVE" || !!data.reason, {
    message: "validation.auditReason",
    path: ["reason"],
  });
export const commentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, "validation.commentBody")
      .max(500, "validation.commentBody"),
  })
  .strict();
export const commentCursorSchema = z
  .object({
    before: z.coerce.number().int().positive().max(2147483647).optional(),
  })
  .strict();
export const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  keyword: z.string().trim().max(100).optional(),
  matchField: z
    .enum(["team", "leader", "member", "competition", "school"])
    .optional(),
  level: z.enum(["SCHOOL", "PROVINCE", "NATIONAL"]).optional(),
  type: z.string().max(100).optional(),
  competitionId: z.coerce.number().int().positive().optional(),
  major: z.string().max(100).optional(),
  skill: z.string().max(40).optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "OFFLINE"]).optional(),
  reviewStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});
export const notificationQuerySchema = z.object({
  since: z.coerce.number().int().min(0).optional(),
});
export const messageBatchSchema = z.object({
  ids: z.array(z.number().int().positive().max(2147483647)).min(1).max(50),
  action: z.enum(["read", "delete"]),
});
export type ListQuery = z.infer<typeof querySchema>;
export type TeamInput = z.infer<typeof teamSchema>;
export type TeamEditInput = z.infer<typeof teamEditSchema>;
export type AuditInput = z.infer<typeof auditSchema>;
export type ApplicationDecision = z.infer<typeof decisionSchema>;

export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      code: issue.message.startsWith("validation.")
        ? issue.message
        : "validation.invalid",
    }));
    throw new BadRequestException({
      code: "validation.invalid",
      message: t("validation.invalid"),
      issues: issues.map((issue) => ({ ...issue, message: t(issue.code) })),
    });
  }
  return result.data;
}
