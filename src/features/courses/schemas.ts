import { z } from "zod";
import { clientNameSchema, commentSchema, consentSchema, phoneSchema } from "@/features/booking/schemas";

export const courseApplicationSchema = z.object({
  courseId: z.uuid("Выберите курс"),
  name: clientNameSchema,
  phone: phoneSchema,
  comment: commentSchema,
  consent: consentSchema,
  website: z.string().max(0).optional(),
});

export type CourseApplicationInput = z.input<typeof courseApplicationSchema>;
export type CourseApplicationValues = z.output<typeof courseApplicationSchema>;
