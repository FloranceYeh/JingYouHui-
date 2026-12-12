import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { ensureSuperAdmin } from "../src/bootstrap-admin";
import { seedDemo } from "../src/seed-demo";
import { adminPermissions } from "../src/validation";

const db = new PrismaClient();

async function seed() {
  if (process.env.SUPER_ADMIN_PASSWORD) {
    await ensureSuperAdmin(db, process.env.SUPER_ADMIN_PASSWORD);
  }
  await seedDemo(db, adminPermissions);
}

seed().finally(() => db.$disconnect());
