/** Database handle types shared by the admin's server code. */
import type { Database } from "@/data/load";

export type { Database };
/** A transaction handle: same query API as the database. */
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Db = Database | Tx;
