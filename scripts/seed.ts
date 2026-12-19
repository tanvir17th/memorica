/** npm run db:seed — imports legacy/ into DATABASE_URL (once; later runs are a no-op). */
import { config } from "dotenv";
import { seedDatabase } from "../src/seed/seed";

config({ path: ".env.local", quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (see .env.example)");
  process.exit(1);
}
seedDatabase(url)
  .then((r) => {
    if (r.skipped) console.log("Already seeded; nothing changed.");
    else for (const [k, v] of Object.entries(r.counts)) console.log(`${k.padEnd(20)} ${v}`);
  })
  .catch((e) => {
    console.error((e as Error).message);
    process.exit(1);
  });
