import { z } from "zod";

const signupSchema = z.object({
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .email("A valid email address is required")
    .max(255, "Email must be at most 255 characters"),
  password: z
    .string({ error: "Password is required" })
    .min(6, "Password must be at least 6 characters"),
  role: z
    .enum(["attendee", "organizer"], {
      error: "Role must be either attendee or organizer",
    })
    .optional(),
});

const loginSchema = z.object({
  email: z.email("A valid email address is required"),
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export const authValidation = {
  signupSchema,
  loginSchema,
};
