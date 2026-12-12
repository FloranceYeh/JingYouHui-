import type { Prisma } from "@prisma/client";
import { t } from "./i18n";
import type { AdminPermission } from "./validation";

const reviewPermissions = {
  admissionReview: "ADMISSIONS",
  competitionReview: "COMPETITION_REVIEW",
  recruitReview: "RECRUITS",
} satisfies Record<string, AdminPermission>;

export async function notifyReviewers(
  tx: Prisma.TransactionClient,
  schoolId: number,
  targetType: keyof typeof reviewPermissions,
  relatedId: number,
  templateParams: Record<string, string>,
) {
  const reviewers = await tx.user.findMany({
    where: {
      disabled: false,
      OR: [
        { role: "SUPER_ADMIN" },
        {
          role: "ADMIN",
          schoolId,
          permissions: { array_contains: reviewPermissions[targetType] },
        },
      ],
    },
    select: { id: true },
  });
  if (!reviewers.length) return;

  const templateKey = "notifications." + targetType;
  await tx.message.createMany({
    data: reviewers.map(({ id }) => ({
      userId: id,
      schoolId,
      type: "SYSTEM",
      title: t(templateKey + ".title"),
      content: t(templateKey + ".content", templateParams),
      targetType,
      relatedId,
      templateKey,
      templateParams,
    })),
  });
}
