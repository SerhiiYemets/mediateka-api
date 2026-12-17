import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../app.ts";

const OPENAPI_FILE = new URL("../../docs/openapi.yaml", import.meta.url);
const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

type Layer = {
  rawPath?: unknown;
  route?: { path: unknown; methods: Record<string, boolean> };
  handle: { stack?: Layer[] };
};

function collectRoutes(stack: Layer[], prefix: string): string[] {
  return stack.flatMap((layer) => {
    if (layer.route !== undefined) {
      const routePath = `${prefix}${String(layer.route.path)}`
        .replace(/\/$/, "")
        .replace(/:(\w+)/g, "{$1}");
      return Object.keys(layer.route.methods).map(
        (method) => `${method.toUpperCase()} ${routePath}`,
      );
    }
    if (layer.handle.stack !== undefined) {
      return collectRoutes(
        layer.handle.stack,
        `${prefix}${String(layer.rawPath)}`,
      );
    }
    return [];
  });
}

function appEndpoints(): string[] {
  const { stack } = app.router as unknown as { stack: Layer[] };
  return collectRoutes(stack, "")
    .filter((endpoint) => !endpoint.split(" ")[1]?.startsWith("/docs"))
    .sort();
}

function documentedEndpoints(): string[] {
  const document = parse(readFileSync(OPENAPI_FILE, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  return Object.entries(document.paths)
    .flatMap(([routePath, operations]) =>
      Object.keys(operations)
        .filter((key) => HTTP_METHODS.includes(key))
        .map((method) => `${method.toUpperCase()} ${routePath}`),
    )
    .sort();
}

describe("GET /docs", () => {
  it.each(["/docs", "/docs/"])(
    "returns the Swagger UI page at %s",
    async (url) => {
      const res = await request(app).get(url);

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/^text\/html/);
      expect(res.text).toContain('id="swagger-ui"');
    },
  );

  it("loads the page files only from this server", async () => {
    const res = await request(app).get("/docs");

    expect(res.text).not.toMatch(/(src|href|url)\s*[=:]\s*["']https?:/);
  });

  it.each(["/docs/swagger-ui.css", "/docs/swagger-ui-bundle.js"])(
    "serves %s",
    async (url) => {
      const res = await request(app).get(url);

      expect(res.status).toBe(200);
    },
  );

  it("returns the OpenAPI document", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.text).toBe(readFileSync(OPENAPI_FILE, "utf8"));
  });

  it("returns 404 for any other path under /docs", async () => {
    const res = await request(app).get("/docs/index.html");

    expect(res.status).toBe(404);
  });
});

describe("OpenAPI document", () => {
  it("finds the API endpoints in the app", () => {
    expect(appEndpoints()).toHaveLength(9);
  });

  it("describes every endpoint of the app", () => {
    const documented = documentedEndpoints();

    const missing = appEndpoints().filter((e) => !documented.includes(e));

    expect(missing, "missing from the description").toEqual([]);
  });

  it("describes no endpoint the app does not have", () => {
    const actual = appEndpoints();

    const extra = documentedEndpoints().filter((e) => !actual.includes(e));

    expect(extra, "not in the app").toEqual([]);
  });
});
