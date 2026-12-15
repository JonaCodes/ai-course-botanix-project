import { z } from 'zod';

// Shape of data/emails.json, checked structurally. Botanical or business
// correctness is not checked here.
export const EmailMessageSchema = z.object({
  message_id: z.string().min(1),
  in_reply_to: z.string().min(1).nullable(),
  sent_at: z.iso.datetime({ offset: true }),
  sender: z.string().regex(/^[^@\s]+@[^@\s]+$/, 'sender must be an address'),
  to: z.array(z.string().regex(/^[^@\s]+@[^@\s]+$/, 'recipient must be an address')).min(1),
  body: z.string().min(1),
});

export const EmailThreadSchema = z.object({
  thread_id: z.string().min(1),
  subject: z.string().min(1),
  messages: z.array(EmailMessageSchema).min(1),
});

export const EmailDatasetSchema = z.array(EmailThreadSchema);

export type EmailMessage = z.infer<typeof EmailMessageSchema>;
export type EmailThread = z.infer<typeof EmailThreadSchema>;
