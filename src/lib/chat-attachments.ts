import { z } from "zod";

const attachmentSchema = z.object({ key: z.string(), name: z.string(), type: z.string(), size: z.number() });
export type StoredAttachment = z.infer<typeof attachmentSchema>;

export function asChatAttachments(value: unknown): StoredAttachment[] {
  const parsed = z.array(attachmentSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}
