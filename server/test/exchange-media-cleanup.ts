import "reflect-metadata";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { ConflictException, Logger, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { ExchangeUpload } from "../src/exchange-media";

test("exchange publication keeps its HTTP outcome when Windows locks upload files", async (t) => {
  const previousCwd = process.cwd();
  const originalTmp = tmpdir();
  const workspace = await fs.mkdtemp(join(originalTmp, "ccc-media-cleanup-"));
  const tempVariables = ["TMP", "TEMP", "TMPDIR"];
  const previousEnv = tempVariables.map((key) => process.env[key]);
  process.chdir(workspace);
  for (const key of tempVariables) process.env[key] = workspace;
  t.after(async () => {
    process.chdir(previousCwd);
    tempVariables.forEach((key, i) => {
      if (previousEnv[i] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[i];
    });
    assert.equal(dirname(resolve(workspace)), resolve(originalTmp));
    await fs.rm(workspace, { recursive: true, force: true });
  });

  // Load the real controller after selecting isolated storage for Multer and permanent media.
  const { ExchangeController } =
    require("../src/exchange.controller") as typeof import("../src/exchange.controller");
  const { ExchangeService } =
    require("../src/exchange.service") as typeof import("../src/exchange.service");
  const { exchangeMediaRoot } =
    require("../src/exchange-media") as typeof import("../src/exchange-media");
  const staging = join(workspace, "ccc-exchange-uploads");
  const created: ExchangeUpload[][] = [];
  @Module({
    controllers: [ExchangeController],
    providers: [
      {
        provide: ExchangeService,
        useValue: {
          create: (
            _req: unknown,
            data: { title: string },
            media: ExchangeUpload[],
          ) => {
            if (data.title === "conflict")
              throw new ConflictException("original publish failure");
            created.push(media);
            return { id: created.length, media };
          },
        },
      },
    ],
  })
  class TestModule {}
  const app = await NestFactory.create(TestModule, { logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    async function post(title: string) {
      const input = new FormData();
      input.set("title", title);
      input.set("durationMinutes", "10");
      input.append("media", new Blob(["A sample document"]), "sample.txt");
      return fetch((await app.getUrl()) + "/exchanges", {
        method: "POST",
        body: input,
      });
    }
    const originalRm = fs.rm.bind(fs);
    const cases = [
      {
        name: "temporary lock clears on retry",
        title: "retry",
        status: 201,
        tempFailures: 2,
        rollbackFailures: 0,
      },
      {
        name: "persistent temporary lock after commit",
        title: "committed",
        status: 201,
        tempFailures: Infinity,
        rollbackFailures: 0,
      },
      {
        name: "validation failure rolls back despite a locked staging file",
        title: "",
        status: 400,
        tempFailures: Infinity,
        rollbackFailures: 1,
      },
      {
        name: "publication conflict survives both cleanup failures",
        title: "conflict",
        status: 409,
        tempFailures: Infinity,
        rollbackFailures: Infinity,
      },
    ];
    for (const scenario of cases)
      await t.test(scenario.name, async (sub) => {
        const before = created.length;
        let temporary = "",
          rollback = "";
        let tempAttempts = 0,
          rollbackAttempts = 0;
        const warning = sub.mock.method(Logger.prototype, "warn", () => {});
        sub.mock.method(
          fs,
          "rm",
          async (path: string, options: Parameters<typeof fs.rm>[1]) => {
            const isTemp = dirname(resolve(path)) === resolve(staging);
            if (
              isTemp ||
              dirname(resolve(path)) === resolve(exchangeMediaRoot)
            ) {
              if (isTemp) temporary = path;
              else rollback = path;
              const tries = isTemp ? ++tempAttempts : ++rollbackAttempts;
              if (
                tries <=
                (isTemp ? scenario.tempFailures : scenario.rollbackFailures)
              ) {
                throw Object.assign(new Error("simulated file lock"), {
                  code: "EBUSY",
                });
              }
            }
            return originalRm(path, options);
          },
        );
        const response = await post(scenario.title);
        const result = await response.json();
        assert.equal(response.status, scenario.status, JSON.stringify(result));
        assert.equal(tempAttempts, Math.min(scenario.tempFailures + 1, 4));
        if (scenario.tempFailures === Infinity) {
          assert.ok(await fs.stat(temporary));
          assert.ok(
            warning.mock.calls.some(
              (c) =>
                String(c.arguments[0]).includes(temporary) &&
                String(c.arguments[0]).includes("EBUSY"),
            ),
          );
        } else await assert.rejects(fs.stat(temporary), { code: "ENOENT" });
        if (scenario.status === 201) {
          assert.equal(created.length, before + 1);
          assert.equal(result.id, created.length);
          assert.equal(result.media.length, 1);
          assert.equal(rollbackAttempts, 0);
          assert.equal(
            await fs.readFile(
              join(exchangeMediaRoot, result.media[0].filename),
              "utf8",
            ),
            "A sample document",
          );
        } else {
          assert.equal(created.length, before);
          assert.equal(
            rollbackAttempts,
            Math.min(scenario.rollbackFailures + 1, 4),
          );
          if (scenario.status === 400) {
            assert.equal(result.code, "validation.invalid");
            assert.ok(
              result.issues.some(
                (issue: { field: string }) => issue.field === "title",
              ),
            );
            await assert.rejects(fs.stat(rollback), { code: "ENOENT" });
          } else {
            assert.equal(result.message, "original publish failure");
            assert.ok(
              warning.mock.calls.some((c) =>
                String(c.arguments[0]).includes(rollback),
              ),
            );
          }
        }
      });
  } finally {
    await app.close();
  }
});
