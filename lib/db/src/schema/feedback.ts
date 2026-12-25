import { sql } from "drizzle-orm";
import {
  integer,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Tester feedback submitted from inside the app.
 * Guests may submit without an account; contact is optional and only
 * stored when the tester chooses to provide it.
 */
export const feedbackTable = pgTable("feedback_submissions", {
  id: varchar("id").primaryKey(),
  category: varchar("category", { length: 32 }).notNull(),
  rating: integer("rating"),
  message: text("message").notNull(),
  contact: varchar("contact", { length: 254 }),
  isGuest: varchar("is_guest", { length: 8 }).notNull().default("false"),
  userId: varchar("user_id"),
  platform: varchar("platform", { length: 32 }),
  screen: varchar("screen", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});
