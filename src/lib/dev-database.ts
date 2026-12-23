// Sample data and resets wipe tables, so they may only touch the project's own
// development MySQL: on this machine (127.0.0.1 or localhost) AND on the dev port
// 3308 (npm run db:up). Production on Hostinger can also be "localhost", but on
// port 3306, so the port is what tells them apart.
export const DEV_DATABASE_PORT = "3308";

export function devDatabaseProblem(url: string | undefined, nodeEnv: string | undefined): string | null {
  if (nodeEnv === "production") return "NODE_ENV is production.";
  let parsed: URL;
  try {
    parsed = new URL(url ?? "");
  } catch {
    return "DATABASE_URL is missing or not a valid URL.";
  }
  if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") return `the database host is ${parsed.hostname}, not this machine.`;
  if (parsed.port !== DEV_DATABASE_PORT) return `the database port is ${parsed.port || "the default"}, not the dev port ${DEV_DATABASE_PORT}.`;
  return null;
}

export function assertDevDatabase(what: string) {
  const problem = devDatabaseProblem(process.env.DATABASE_URL, process.env.NODE_ENV);
  if (problem) throw new Error(`${what} only runs against the local development database (127.0.0.1:${DEV_DATABASE_PORT}): ${problem}`);
}
