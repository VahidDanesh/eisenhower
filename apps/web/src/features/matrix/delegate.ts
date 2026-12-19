import { z } from 'zod';

export const delegateSchema = z.object({
  email: z.email({ message: 'matrix.delegateEmailInvalid' }),
  message: z.string().trim().min(1, { message: 'matrix.delegateMessageRequired' }).max(2000),
});
export type DelegateValues = z.infer<typeof delegateSchema>;

export function buildDelegationLinks(email: string, taskTitle: string, message: string) {
  const mailtoParams = new URLSearchParams({ subject: taskTitle, body: message });
  const gmailParams = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: email,
    su: taskTitle,
    body: message,
  });

  return {
    mailtoUrl: `mailto:${encodeURIComponent(email)}?${mailtoParams.toString().replace(/\+/g, '%20')}`,
    gmailUrl: `https://mail.google.com/mail/?${gmailParams.toString()}`,
  };
}
