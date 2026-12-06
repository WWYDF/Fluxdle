import { parseBody } from "@/core/plugins/parser";
import type { BunRequest } from "bun";
import { CastGuessSchema } from "./schemas";


export const guessRoutes = {
  "/api/guess": {

    // Record Guess
    async POST(req: BunRequest<"/api/guess">) {
      const body = await parseBody(req, CastGuessSchema);

      // recordGuess of src/core/actions.ts
      // TDL: Figure out auth and cookies so we can get the userId from the request
    }
  }
}