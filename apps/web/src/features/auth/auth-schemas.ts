import { z } from 'zod';

export const signInSchema = z.object({
  email: z.email({ message: 'auth.validation.emailInvalid' }),
  password: z.string().min(1, { message: 'auth.validation.passwordRequired' }),
});

export const signUpSchema = z
  .object({
    email: z.email({ message: 'auth.validation.emailInvalid' }),
    password: z.string().min(6, { message: 'auth.validation.passwordMin' }),
    confirmPassword: z.string().min(1, { message: 'auth.validation.passwordRequired' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'auth.validation.passwordsMismatch',
    path: ['confirmPassword'],
  });

export const resetPasswordSchema = z.object({
  email: z.email({ message: 'auth.validation.emailInvalid' }),
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
