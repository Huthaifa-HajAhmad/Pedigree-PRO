import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { localProfilesTable } from "./schema_sqlite_local_profiles";

/**
 * Device-only table — never synced, never leaves the device.
 *
 * Holds a profile's private key when the OS keychain cannot store it (for example,
 * Linux without a Secret Service). The whole database is encrypted at rest, so the
 * key is encrypted too. Keys stored in the keychain are not kept here.
 */
export const profileKeyFallbackTable = sqliteTable("profile_key_fallback", {
  profileId: text("profile_id").primaryKey().references(() => localProfilesTable.id, { onDelete: "cascade" }),
  privateKey: text("private_key").notNull(),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});
