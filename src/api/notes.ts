import { parseBody } from "@/core/plugins/parser";
import type { BunRequest } from "bun";
import {  WriteNoteSchema } from "./schemas";
import { getSession } from "@/core/auth";
import { prisma } from "@/core/plugins/prisma";
import { appLogger } from "@/core/plugins/logger";

const logger = appLogger("NotesAPI");

export const notesRoutes = {

  "/api/notes": {
    async GET(req: BunRequest<"/api/notes">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

      const notes = await prisma.note.findUnique({ where: { ownerId: session.userId } });

      return Response.json({ content: notes?.content, editedAt: notes?.editedAt });
    },

    // Overwrites notes with the value provided in body
    async PUT(req: BunRequest<"/api/notes">) {
      const session = await getSession(req);
      if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
      
      const body = await parseBody(req, WriteNoteSchema);
      
      const notes = await prisma.note.upsert({
        where: { ownerId: session.userId },
        update: { content: body.note, editedAt: new Date() },
        create: { ownerId: session.userId, content: body.note },
      });

      logger.debug(`Saved note for ${session.userId}`);

      return Response.json({ content: notes.content, editedAt: notes.editedAt });
    },
  },
}