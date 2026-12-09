import { seedDatabase } from "@/db/seed";
import { connect, run } from "./lib/db";

run(async () => {
  const { db, close } = connect();
  try {
    await seedDatabase(db);
    console.log("✔ seed complete");
  } finally {
    await close();
  }
});
