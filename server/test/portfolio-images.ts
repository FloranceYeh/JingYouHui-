import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

export async function checkPortfolioImages(
  origin: string,
  ownerId: number,
  ownerToken: string,
  peerToken: string,
) {
  const profile = origin + "/users/" + ownerId;
  const edit = origin + "/users/profile/images/";
  const bearer = (token: string) => ({ Authorization: "Bearer " + token });
  const school = { "X-School-Id": "1" };
  const created = new Set<number>();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMwCaswCatggFAAGzYECdrSN2wAAAAASUVORK5CYII=",
    "base64",
  );
  const upload = async (section: string, blob: Blob, token = ownerToken) => {
    const form = new FormData();
    form.set("file", blob, "portfolio.png");
    const response = await fetch(edit + section, {
      method: "POST",
      headers: token ? bearer(token) : {},
      body: form,
    });
    const data = await response.json();
    if (response.ok) created.add(data.id);
    return { status: response.status, data };
  };
  const remove = (id: number, token: string) =>
    fetch(edit + id, { method: "DELETE", headers: bearer(token) });
  try {
    const picture = new Blob([png], { type: "image/png" });
    assert.equal((await upload("experience", picture, "")).status, 401);
    assert.equal((await upload("other", picture)).status, 400);
    assert.equal(
      (await upload("achievements", new Blob(["text"], { type: "image/png" })))
        .data.code,
      "errors.portfolioFileType",
    );
    const large = await upload(
      "achievements",
      new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]),
    );
    assert.equal(large.status, 413);
    assert.equal(large.data.code, "errors.portfolioTooLarge");

    const first = await upload("achievements", picture);
    assert.equal(first.status, 201);
    const webp = await readFile("prisma/posters/campus-design.webp");
    const second = await upload(
      "experience",
      new Blob([new Uint8Array(webp)], { type: "image/webp" }),
    );
    assert.equal(second.status, 201);
    const jpeg = await sharp({
      create: { width: 24, height: 12, channels: 3, background: "#345678" },
    })
      .jpeg()
      .toBuffer();
    const third = await upload(
      "experience",
      new Blob([jpeg], { type: "image/jpeg" }),
    );
    assert.equal(third.status, 201);
    const metadata = await (await fetch(profile, { headers: school })).json();
    assert.equal(metadata.achievements, null);
    assert.equal(metadata.experience, null);
    assert.deepEqual(metadata.portfolioImages, [
      { id: first.data.id, section: "achievements" },
      { id: second.data.id, section: "experience" },
      { id: third.data.id, section: "experience" },
    ]);
    const me = await (
      await fetch(origin + "/auth/me", { headers: bearer(ownerToken) })
    ).json();
    assert.deepEqual(me.portfolioImages, metadata.portfolioImages);
    for (const [item, bytes] of [
      [first, png],
      [second, webp],
      [third, jpeg],
    ] as const) {
      const url = profile + "/images/" + item.data.id;
      const result = await fetch(url, { headers: school });
      assert.equal(result.status, 200);
      assert.equal(result.headers.get("content-type"), "image/webp");
      const encoded = await sharp(
        Buffer.from(await result.arrayBuffer()),
      ).metadata();
      const input = await sharp(bytes).metadata();
      assert.equal(encoded.format, "webp");
      assert.equal(encoded.width, input.width);
      assert.equal(encoded.height, input.height);
      assert.equal((await fetch(url)).status, 400);
      assert.equal(
        (await fetch(url, { headers: { "X-School-Id": "2" } })).status,
        404,
      );
      assert.equal(
        (await fetch(url, { headers: bearer(peerToken) })).status,
        200,
      );
      assert.equal((await remove(item.data.id, peerToken)).status, 404);
    }
    for (let index = 1; index < 5; index++) {
      assert.equal((await upload("achievements", picture)).status, 201);
    }
    const race = await Promise.all([
      upload("achievements", picture),
      upload("achievements", picture),
    ]);
    assert.deepEqual(race.map((result) => result.status).sort(), [201, 400]);
    assert.equal(
      race.find((result) => result.status === 400)?.data.code,
      "errors.portfolioLimit",
    );
    assert.equal((await remove(first.data.id, ownerToken)).status, 200);
    created.delete(first.data.id);
    assert.equal(
      (await fetch(profile + "/images/" + first.data.id, { headers: school }))
        .status,
      404,
    );
    assert.equal((await upload("achievements", picture)).status, 201);
  } finally {
    for (const id of created) await remove(id, ownerToken);
  }
}
