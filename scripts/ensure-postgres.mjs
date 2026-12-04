import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

function runDocker(args, { quiet = false } = {}) {
  const result = spawnSync("docker", ["compose", ...args], {
    encoding: "utf8",
    stdio: quiet ? "ignore" : "inherit",
  });

  if (result.error) {
    throw new Error(
      "Docker Compose is required by `pnpm dev`. Start Docker Desktop and retry.",
    );
  }
  return result.status === 0;
}

if (!runDocker(["up", "-d", "postgres"])) {
  throw new Error(
    "Could not start the local PostgreSQL service. Check Docker Desktop and `docker compose` output.",
  );
}

const deadline = Date.now() + 60_000;
while (Date.now() < deadline) {
  if (
    runDocker(
      [
        "exec",
        "-T",
        "postgres",
        "pg_isready",
        "-U",
        process.env.POSTGRES_USER ?? "formflow",
        "-d",
        process.env.POSTGRES_DB ?? "formflow",
      ],
      { quiet: true },
    )
  ) {
    console.log("Local PostgreSQL is ready.");
    process.exit(0);
  }
  await delay(1_000);
}

throw new Error(
  "Local PostgreSQL did not become ready within 60 seconds. Check `docker compose ps` and container logs.",
);
