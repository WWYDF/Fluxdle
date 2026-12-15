import type { BunRequest } from "bun";
import { getSession } from "@/core/auth";
import { prisma } from "@/core/plugins/prisma";
import { parseBody } from "@/core/plugins/parser";
import { SubmitFeedbackSchema } from "./schemas";
import { HttpError } from "@/core/functions/utilities";

const LIMIT = 5; // submissions per user
const TIME_WINDOW = 3_600_000; // 1 hour

export const feedbackRoutes = {
  "/api/feedback": {
    // Submit feedback
    async POST(req: BunRequest<"/api/feedback">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { subject, content, credit, type } = await parseBody(req, SubmitFeedbackSchema);

      const recent = await prisma.feedback.count({
        where: { userId: session.userId, createdAt: { gt: new Date(Date.now() - TIME_WINDOW) } }
      });
      if (recent > LIMIT) throw new HttpError(429, "You've submitted a lot of feedback recently. Try again in a little bit.");

      const created = await prisma.feedback.create({
        data: { subject, content, credit, type, userId: session.userId },
        select: { id: true },
      });

      return Response.json(created, { status: 201 });
    },
  },
};