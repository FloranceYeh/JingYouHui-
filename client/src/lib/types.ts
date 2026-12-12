import i18n from "../i18n";
export interface School {
  id: number;
  name: string;
}
export interface PublicUser {
  school: School;
  schoolId: number;
  id: number;
  name: string;
  college: string;
  major: string;
  grade: string;
  avatar: string | null;
  skillTags: string[] | null;
}
export type PortfolioSection = "achievements" | "experience";
export interface PortfolioImage {
  id: number;
  section: PortfolioSection;
}
export interface ProfilePortfolio {
  portfolioImages: PortfolioImage[];
  achievements: string | null;
  experience: string | null;
  contactMethods: ContactMethod[] | null;
}
export const contactTypes = [
  "phone",
  "qq",
  "wechat",
  "github",
  "custom",
] as const;
export type ContactType = (typeof contactTypes)[number];
export interface ContactMethod {
  type: ContactType;
  value: string;
  label?: string;
}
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
export function canManage(
  user: Account | null,
  ...permissions: AdminPermission[]
) {
  return (
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "ADMIN" &&
      permissions.some((permission) => user.permissions?.includes(permission)))
  );
}
export interface Account extends PublicUser, Partial<ProfilePortfolio> {
  sharedDemo: boolean;
  studentId: string;
  role: "STUDENT" | "ADMIN" | "SUPER_ADMIN";
  permissions: AdminPermission[] | null;
}
export interface AdmissionApplication {
  id: number;
  studentId: string;
  name: string;
  college: string;
  grade: string;
  major: string;
  skillTags: string[];
  competitionExperience: string;
  teamworkAnswer: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
export interface Competition {
  isFollowing?: boolean;
  id: number;
  poster: string | null;
  name: string;
  organizer: string;
  level: "SCHOOL" | "PROVINCE" | "NATIONAL";
  type: string;
  signEnd: string;
  contestStart: string;
  description: string;
  status: string;
  rejectReason: string | null;
  submitterId: number;
}
export interface Recruit {
  id: number;
  teamId: number;
  reviewStatus: string;
  rejectReason: string | null;
}
export interface Team {
  id: number;
  competitionId: number;
  competition: Competition;
  name: string;
  leaderId: number;
  leader: PublicUser;
  description: string;
  requireText: string | null;
  needMajor: string[] | null;
  needSkills: string[] | null;
  maxMember: number;
  status: string;
  recruit: Recruit | null;
  members: { id: number; userId: number; user: PublicUser }[];
}
export function hasPublicRecruitment(team: Team) {
  return (
    team.competition.status === "APPROVED" &&
    new Date(team.competition.signEnd) > new Date() &&
    team.recruit?.reviewStatus === "APPROVED" &&
    team.status === "OPEN"
  );
}
export interface Application {
  id: number;
  teamId: number;
  userId: number;
  user: PublicUser;
  team: Team;
  intro: string;
  advantage: string | null;
  contact: string | null;
  status: string;
  endReason: "DISSOLVED" | "EXPIRED" | null;
  rejectReason: string | null;
}
export interface Message {
  relatedId: number | null;
  id: number;
  type: string;
  title: string;
  content: string;
  templateKey: string | null;
  templateParams: Record<string, string | number> | null;
  targetType: string | null;
  isRead: boolean;
  createdAt: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export const levels = {
  SCHOOL: "types.school",
  PROVINCE: "types.province",
  NATIONAL: "types.national",
};
export const eventTypes = {
  PROGRAMMING: "types.programming",
  INNOVATION: "types.innovation",
  ACADEMIC: "types.academic",
  DESIGN: "types.design",
};
export const statuses: Record<string, string> = {
  PENDING: "types.pending",
  APPROVED: "types.approved",
  REJECTED: "types.rejected",
  OFFLINE: "types.offline",
  OPEN: "types.open",
  FULL: "types.full",
  CLOSED: "types.closed",
  DISSOLVED: "types.dissolved",
  EXPIRED: "types.expired",
  ACCEPTED: "types.accepted",
};
export function date(value: string) {
  return new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    month: "long",
    day: "numeric",
  }).format(new Date(value));
}
export function splitTags(value: FormDataEntryValue | null): string[] {
  return [
    ...new Set(
      String(value ?? "")
        .split(/[,，、\n]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
