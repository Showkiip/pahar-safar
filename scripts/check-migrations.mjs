// A safety net for the live server: stops the build when the database is missing a
// migration this code needs, so new code never starts against an old database.
// It runs only where CHECK_MIGRATIONS=1 is set (on Hostinger); CI and your computer skip it.
import { spawnSync } from "node:child_process";

if (process.env.CHECK_MIGRATIONS !== "1") {
  console.log("check-migrations: skipped (CHECK_MIGRATIONS is not 1).");
  process.exit(0);
}

const result = spawnSync("npx", ["prisma", "migrate", "status"], { stdio: "inherit" });
if (result.status !== 0) {
  console.error(
    "\ncheck-migrations: STOPPED THE BUILD. The database is missing migrations this release needs, " +
      "or it could not be reached. Back up the database, run `npm run db:migrate` against it, then deploy again.",
  );
  process.exit(1);
}
console.log("check-migrations: the database has every migration.");
