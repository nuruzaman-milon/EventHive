import { z } from "zod";

const isValidDate = (value: string) => !Number.isNaN(Date.parse(value));

const title = z
  .string({ error: "Title is required" })
  .trim()
  .min(1, "Title is required")
  .max(255, "Title must be at most 255 characters");

const description = z
  .string({ error: "Description is required" })
  .trim()
  .min(1, "Description is required");

const category = z
  .string({ error: "Category is required" })
  .trim()
  .min(1, "Category is required")
  .max(100, "Category must be at most 100 characters");

const date = z
  .string({ error: "Date is required" })
  .refine(isValidDate, "Date must be a valid ISO date string");

const location = z
  .string({ error: "Location is required" })
  .trim()
  .min(1, "Location is required")
  .max(255, "Location must be at most 255 characters");

const total_seats = z
  .number({ error: "Total seats is required" })
  .int("Total seats must be an integer")
  .positive("Total seats must be greater than 0");

const price = z
  .number({ error: "Price is required" })
  .nonnegative("Price must be 0 or greater");

const createEventSchema = z.object({
  title,
  description,
  category,
  date,
  location,
  total_seats,
  price,
});

const updateEventSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    category: category.optional(),
    date: date.optional(),
    location: location.optional(),
    total_seats: total_seats.optional(),
    price: price.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    error: "At least one updatable field must be provided",
  });

export const eventValidation = {
  createEventSchema,
  updateEventSchema,
};
