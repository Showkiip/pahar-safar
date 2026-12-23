// Stops a command chain unless DATABASE_URL is the local development database.
// Used before destructive scripts such as `npm run db:reset`.
import { assertDevDatabase } from "../src/lib/dev-database";

try {
  assertDevDatabase(process.argv[2] ?? "This command");
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
