import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const registerWithLicenseSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  licenseKey: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]+/g, '').toUpperCase())
    .refine((v) => /^[A-Z0-9]{16}$/.test(v), {
      message: 'Invalid license key. License key must be 16 alphanumeric characters.',
    }),
});

export const registerLawyerSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  enrolmentNumber: z
    .string()
    .trim()
    .min(3, 'Bar Council enrolment number is required')
    .max(80, 'Enrolment number is too long')
    .transform((v) => v.toUpperCase()),
});

export const registerCitizenSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  preferredLanguage: z.enum(['en', 'hi']).optional().default('en'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type RegisterWithLicenseInput = z.infer<typeof registerWithLicenseSchema>;
export type RegisterLawyerInput = z.infer<typeof registerLawyerSchema>;
export type RegisterCitizenInput = z.infer<typeof registerCitizenSchema>;
