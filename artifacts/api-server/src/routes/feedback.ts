import { randomUUID } from "node:crypto";

import { db, feedbackTable, pool } from "@workspace/db";
import { desc } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";

import { rateLimit } from "../lib/rateLimit";

const router: IRouter = Router();

const FeedbackBody = z.object({
  category: z.enum(["bug", "confusing", "idea", "love", "other"]),
  rating: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(3).max(2000),
  // Optional, only stored when the tester chooses to share it.
  contact: z.string().trim().email().max(254).optional(),
  isGuest: z.boolean().optional(),
  platform: z.string().trim().max(32).optional(),
  screen: z.string().trim().max(64).optional(),
});

let tableReady: Promise<void> | null = null;

/**
 * The feedback table is created on first use so no separate database
 * migration step is needed on Render. CREATE TABLE IF NOT EXISTS is
 * idempotent and matches lib/db/src/schema/feedback.ts.
 */
function ensureFeedbackTable(): Promise<void> {
  if (!tableReady) {
    tableReady = pool
      .query(
        `CREATE TABLE IF NOT EXISTS feedback_submissions (
          id varchar PRIMARY KEY,
          category varchar(32) NOT NULL,
          rating integer,
          message text NOT NULL,
          contact varchar(254),
          is_guest varchar(8) NOT NULL DEFAULT 'false',
          user_id varchar,
          platform varchar(32),
          screen varchar(64),
          created_at timestamptz NOT NULL DEFAULT now()
        )`,
      )
      .then(() => undefined)
      .catch((err) => {
        tableReady = null;
        throw err;
      });
  }
  return tableReady;
}

async function notifyByEmail(summary: {
  category: string;
  rating?: number;
  message: string;
  contact?: string;
  isGuest: boolean;
}): Promise<void> {
  // Optional alert using the already-configured Resend route.
  // Set FEEDBACK_EMAIL on Render to receive these; storage in the
  // database happens either way.
  const to = process.env.FEEDBACK_EMAIL?.trim();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = (
    process.env.SMTP_FROM ||
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM ||
    process.env.MAIL_FROM ||
    ""
  ).trim();
  if (!to || !apiKey || !from) return;

  const text = [
    `Category: ${summary.category}`,
    summary.rating ? `Rating: ${summary.rating}/5` : null,
    `Guest: ${summary.isGuest ? "yes" : "no"}`,
    summary.contact ? `Contact: ${summary.contact}` : "Contact: not provided",
    "",
    summary.message,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `Goalcery tester feedback (${summary.category})`,
      text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend feedback alert failed with HTTP ${res.status}`);
  }
}

router.post(
  "/feedback",
  rateLimit({
    keyPrefix: "feedback",
    windowMs: 60 * 60 * 1000,
    max: 5,
    maxAuthenticated: 10,
    globalMax: 100,
    message:
      "Thanks, that is enough feedback for now. Please try again in a little while.",
  }),
  async (req: Request, res: Response) => {
    const parsed = FeedbackBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error:
          "Please pick a category and write a short message. Contact email is optional.",
      });
      return;
    }

    const { category, rating, message, contact, platform, screen } =
      parsed.data;
    const authenticated = req.isAuthenticated();
    const isGuest = !authenticated && parsed.data.isGuest !== false;

    try {
      await ensureFeedbackTable();
      await db.insert(feedbackTable).values({
        id: randomUUID(),
        category,
        rating: rating ?? null,
        message,
        contact: contact ?? null,
        isGuest: isGuest ? "true" : "false",
        userId: authenticated ? req.user.id : null,
        platform: platform ?? null,
        screen: screen ?? null,
      });
    } catch (err) {
      req.log.error({ err }, "Failed to store tester feedback");
      res.status(500).json({
        error: "Feedback could not be saved right now. Please try again.",
      });
      return;
    }

    // Stored first; the email alert is best-effort and never blocks the
    // tester. The log line also makes feedback visible in Render logs.
    req.log.info(
      { category, rating, isGuest, hasContact: Boolean(contact) },
      "Tester feedback received",
    );
    notifyByEmail({ category, rating, message, contact, isGuest }).catch(
      (err) => req.log.warn({ err }, "Feedback email alert failed"),
    );

    res.status(201).json({ ok: true });
  },
);

/**
 * Read feedback back. Disabled unless FEEDBACK_ADMIN_TOKEN is set on the
 * server; callers must send it as the x-feedback-admin-token header.
 * Feedback is never exposed publicly.
 */
router.get("/feedback", async (req: Request, res: Response) => {
  const token = process.env.FEEDBACK_ADMIN_TOKEN?.trim();
  if (!token) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (req.header("x-feedback-admin-token") !== token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await ensureFeedbackTable();
    const rows = await db
      .select()
      .from(feedbackTable)
      .orderBy(desc(feedbackTable.createdAt))
      .limit(100);
    res.json({ feedback: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to read tester feedback");
    res.status(500).json({ error: "Could not read feedback right now." });
  }
});

export default router;
