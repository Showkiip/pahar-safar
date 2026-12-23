import { cp, stat } from "node:fs/promises";

// The standalone server does not include static files, so copy them next to it.
// See node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md
const exists = (p) => stat(p).then(() => true, () => false);

if (await exists(".next/standalone")) {
  await cp(".next/static", ".next/standalone/.next/static", { recursive: true });
  if (await exists("public")) await cp("public", ".next/standalone/public", { recursive: true });
  console.log("Copied static files into .next/standalone");
}
