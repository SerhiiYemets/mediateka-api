import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  async function addItem(title: string, rating?: number) {
    await agent
      .post("/media")
      .send({ title, type: "book", status: "completed", rating });
  }

  it("lists the highest rating first when no order is given", async () => {
    await addItem("Three", 3);
    await addItem("Five", 5);
    await addItem("One", 1);

    const res = await agent.get("/media?sort=rating");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [{ title: "Five" }, { title: "Three" }, { title: "One" }],
    });
  });

  it("lists the highest rating first with order=desc", async () => {
    await addItem("Three", 3);
    await addItem("Five", 5);
    await addItem("One", 1);

    const res = await agent.get("/media?sort=rating&order=desc");

    expect(res.body).toMatchObject({
      items: [{ title: "Five" }, { title: "Three" }, { title: "One" }],
    });
  });

  it("lists the lowest rating first with order=asc", async () => {
    await addItem("Three", 3);
    await addItem("Five", 5);
    await addItem("One", 1);

    const res = await agent.get("/media?sort=rating&order=asc");

    expect(res.body).toMatchObject({
      items: [{ title: "One" }, { title: "Three" }, { title: "Five" }],
    });
  });

  it.each([
    ["desc", ["Four", "Two", "Planned", "Unrated"]],
    ["asc", ["Two", "Four", "Planned", "Unrated"]],
  ])(
    "puts items without a rating last, newest first, with order=%s",
    async (order, titles) => {
      await addItem("Unrated");
      await agent.post("/media").send({ title: "Planned", type: "book" });
      await addItem("Two", 2);
      await addItem("Four", 4);

      const res = await agent.get(`/media?sort=rating&order=${order}`);

      expect(res.body).toMatchObject({
        items: titles.map((title) => ({ title })),
      });
    },
  );

  it.each(["asc", "desc"])(
    "lists items with the same rating newest first with order=%s",
    async (order) => {
      await addItem("Older", 3);
      await addItem("Newer", 3);

      const res = await agent.get(`/media?sort=rating&order=${order}`);

      expect(res.body).toMatchObject({
        items: [{ title: "Newer" }, { title: "Older" }],
      });
    },
  );

  it("orders items with the same rating and createdAt by id, in both directions", async () => {
    const user = await prisma.user.findFirstOrThrow();
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    const ids: number[] = [];
    for (const title of ["A", "B", "C"]) {
      const item = await prisma.mediaItem.create({
        data: {
          title,
          type: "book",
          status: "completed",
          rating: 4,
          completedAt: createdAt,
          createdAt,
          userId: user.id,
        },
      });
      ids.push(item.id);
    }
    const expected = ids.toReversed();

    for (const order of ["asc", "desc"]) {
      const res = await agent.get(`/media?sort=rating&order=${order}`);

      expect(res.body).toMatchObject({
        items: expected.map((id) => ({ id })),
      });
    }
  });

  it("sorts the filtered list before it takes the page", async () => {
    await addItem("Five", 5);
    await addItem("Unrated");
    await addItem("Three", 3);
    await agent.post("/media").send({ title: "Planned", type: "book" });

    const firstPage = await agent.get(
      "/media?status=completed&sort=rating&order=asc&perPage=2",
    );
    const secondPage = await agent.get(
      "/media?status=completed&sort=rating&order=asc&perPage=2&page=2",
    );

    expect(firstPage.body).toMatchObject({
      items: [{ title: "Three" }, { title: "Five" }],
      page: 1,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(secondPage.body).toMatchObject({
      items: [{ title: "Unrated" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("ignores unknown query parameters", async () => {
    await addItem("One", 1);
    await addItem("Five", 5);

    const res = await agent.get("/media?sort=rating&foo=bar");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [{ title: "Five" }, { title: "One" }],
    });
  });

  it.each([
    ["sort=title", "sort"],
    ["sort=Rating", "sort"],
    ["sort=", "sort"],
    ["sort=rating&sort=rating", "sort"],
    ["sort=rating&order=up", "order"],
    ["sort=rating&order=DESC", "order"],
    ["sort=rating&order=", "order"],
    ["sort=rating&order=desc&order=desc", "order"],
    ["order=asc", "order"],
  ])("rejects ?%s with an error for %s", async (query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    const body = res.body as { message: string; errors: object };
    expect(body.message).toEqual(expect.any(String));
    expect(Object.keys(body.errors)).toEqual([field]);
  });
});

describe("GET /media filtered by type", () => {
  async function addItem(
    title: string,
    type: string,
    status = "planned",
    rating?: number,
  ) {
    await agent.post("/media").send({ title, type, status, rating });
  }

  it("lists only the items of the requested type", async () => {
    await addItem("Dune", "book");
    await addItem("Hades", "game");
    await addItem("Arrival", "movie");

    const res = await agent.get("/media?type=game");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [{ title: "Hades", type: "game" }],
      totalItems: 1,
      totalPages: 1,
    });
  });

  it("combines the type filter with the status filter", async () => {
    await addItem("Dune", "book", "completed");
    await addItem("Emma", "book", "planned");
    await addItem("Hades", "game", "completed");

    const res = await agent.get("/media?type=book&status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("filters before it sorts by rating and takes the page", async () => {
    await addItem("Five", "book", "completed", 5);
    await addItem("Two", "book", "completed", 2);
    await addItem("Planned", "book");
    await addItem("Game", "game", "completed", 1);

    const firstPage = await agent.get(
      "/media?type=book&status=completed&sort=rating&order=asc&perPage=1",
    );
    const secondPage = await agent.get(
      "/media?type=book&status=completed&sort=rating&order=asc&perPage=1&page=2",
    );

    expect(firstPage.body).toMatchObject({
      items: [{ title: "Two" }],
      page: 1,
      perPage: 1,
      totalItems: 2,
      totalPages: 2,
    });
    expect(secondPage.body).toMatchObject({
      items: [{ title: "Five" }],
      page: 2,
      perPage: 1,
      totalItems: 2,
      totalPages: 2,
    });
  });

  it("returns an empty page when no item matches", async () => {
    await addItem("Dune", "book");

    const res = await agent.get("/media?type=series");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [],
      page: 1,
      perPage: 20,
      totalItems: 0,
      totalPages: 0,
    });
  });

  it.each([
    "type=podcast",
    "type=Book",
    "type=BOOK",
    "type=",
    "type=book&type=book",
    "type=book&type=game",
  ])("rejects ?%s with an error for type", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    const body = res.body as { message: string; errors: object };
    expect(body.message).toEqual(expect.any(String));
    expect(Object.keys(body.errors)).toEqual(["type"]);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when sorted by rating", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?sort=rating");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when filtered by type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });
});
