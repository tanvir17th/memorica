import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connect, run } from "./lib/db";

run(async () => {
  const { pool, close } = connect();
  try {
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
    console.log("✔ migrations applied");
  } finally {
    await close();
  }
});
