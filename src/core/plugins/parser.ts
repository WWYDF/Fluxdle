import * as v from "valibot";
import { HttpError } from "../functions/utilities";

export async function parseBody<S extends v.GenericSchema>(req: Request, schema: S): Promise<v.InferOutput<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }

  const result = v.safeParse(schema, json);
  if (!result.success) { throw new HttpError(400, result.issues[0].message) };
  
  return result.output;
}