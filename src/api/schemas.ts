// Not an API route itself! Just a place to store valibot schemas for actual routes.

import { WORD_LENGTH } from "@/core/wordle";
import * as v from "valibot";
import { FeedbackType } from "../../prisma/client";

export const CastGuessSchema = v.object({
  day: v.pipe(v.number(), v.integer(), v.minValue(0)),
  index: v.pipe(v.number(), v.integer(), v.minValue(0)),
  guess: v.pipe(v.string(), v.trim(), v.minLength(1, "A guess is required"), v.maxLength(WORD_LENGTH)),
});

export const LiveTypingSchema = v.object({
  day: v.pipe(v.number(), v.integer(), v.minValue(0)),
  typing: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(WORD_LENGTH)),
});

export const WriteNoteSchema = v.object({
  note: v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(2048))),
});

export const UpdateAccountSchema = v.object({
  // null (or empty, which the client sends as null) unlinks the account from a server
  serverId: v.nullable(v.pipe(v.string(), v.trim(), v.regex(/^[\w-]{1,64}$/, "That doesn't look like a server ID"))),
})

export const SubmitFeedbackSchema = v.object({
  subject: v.pipe(v.string(), v.trim(), v.minLength(1, "A subject is required"), v.maxLength(128)),
  content: v.pipe(v.string(), v.trim(), v.minLength(1, "Content body is required"), v.maxLength(4000)),
  type: v.enum(FeedbackType, "Pick BUG or SUGGESTION"),
  credit: v.boolean(),
});