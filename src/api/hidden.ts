import type { BunRequest } from "bun";
import { getSession } from "@/core/auth";
import { prisma } from "@/core/plugins/prisma";

const USER_ID = /^[\w-]{1,64}$/;

export const hiddenRoutes = {
  "/api/hidden/:userId": {
    // Hide that player's board from me
    async PUT(req: BunRequest<"/api/hidden/:userId">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const { userId } = req.params;
      if (!USER_ID.test(userId) || userId === session.userId) {
        return Response.json({ error: "Bad user ID" }, { status: 400 });
      }

      await prisma.hiddenUser.upsert({
        where: { hiddenById_hiddenUserId: { hiddenById: session.userId, hiddenUserId: userId } },
        create: { hiddenById: session.userId, hiddenUserId: userId },
        update: {},
      });
      return new Response(null, { status: 204 });
    },

    // Show it again
    async DELETE(req: BunRequest<"/api/hidden/:userId">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      // deleteMany rather than delete, so unhiding someone who isn't hidden isn't an error.
      await prisma.hiddenUser.deleteMany({ where: { hiddenById: session.userId, hiddenUserId: req.params.userId } });
      return new Response(null, { status: 204 });
    },
  },
};