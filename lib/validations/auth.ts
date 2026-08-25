import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "El correo es obligatorio.")
    .email("Ingresá un correo válido."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Ingresá tu nombre completo.")
      .max(100, "Máximo 100 caracteres."),
    email: z
      .string()
      .trim()
      .min(1, "El correo es obligatorio.")
      .email("Ingresá un correo válido."),
    password: z
      .string()
      .min(8, "Mínimo 8 caracteres.")
      .max(72, "Máximo 72 caracteres.")
      .regex(/[a-z]/, "Incluí al menos una minúscula.")
      .regex(/[A-Z]/, "Incluí al menos una mayúscula.")
      .regex(/[0-9]/, "Incluí al menos un número."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
