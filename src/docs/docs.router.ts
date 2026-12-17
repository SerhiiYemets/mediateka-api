import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";

const OPENAPI_FILE = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);

const SWAGGER_UI_DIR = path.dirname(
  fileURLToPath(import.meta.resolve("swagger-ui-dist/package.json")),
);

const SWAGGER_UI_FILES = ["swagger-ui.css", "swagger-ui-bundle.js"];

const page = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>mediateka-api docs</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: "/docs/openapi.yaml",
        dom_id: "#swagger-ui",
        validatorUrl: null,
      });
    </script>
  </body>
</html>
`;

export const docsRouter = Router();

docsRouter.get("/", (_req, res) => {
  res.type("html").send(page);
});

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.type("application/yaml").sendFile(OPENAPI_FILE);
});

for (const file of SWAGGER_UI_FILES) {
  docsRouter.get(`/${file}`, (_req, res) => {
    res.sendFile(path.join(SWAGGER_UI_DIR, file));
  });
}
