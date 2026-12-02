import { pool } from "../../db";
import AppError from "../../utils/AppError";
import type { IEvent, IUpdateEvent } from "./event.interface";

const getOwnedEvent = async (id: number, userId: number) => {
  const event = await pool.query(`SELECT * FROM events WHERE id=$1`, [id]);

  if (event.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  if (event.rows[0].organizer_id !== userId) {
    throw new AppError(403, "You can only manage events you have organized");
  }

  return event.rows[0];
};

const createEventIntoDB = async (payload: IEvent, organizerId: number) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  const result = await pool.query(
    `
    INSERT INTO events (title,description,category,date,location,total_seats,available_seats,price,organizer_id)
    VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8) RETURNING *
      `,
    [title, description, category, date, location, total_seats, price, organizerId],
  );

  return result.rows[0];
};

const getAllEventsFromDB = async (search?: string) => {
  if (search && search.trim()) {
    const result = await pool.query(
      `
      SELECT * FROM events
      WHERE title ILIKE $1 OR description ILIKE $1
      ORDER BY created_at DESC
        `,
      [`%${search.trim()}%`],
    );

    return result.rows;
  }

  const result = await pool.query(`SELECT * FROM events ORDER BY created_at DESC`);

  return result.rows;
};

const getSingleEventFromDB = async (id: number) => {
  const result = await pool.query(
    `
    SELECT e.*, u.name AS organizer_name, u.email AS organizer_email
    FROM events e
    JOIN users u ON u.id = e.organizer_id
    WHERE e.id=$1
      `,
    [id],
  );

  if (result.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const row = result.rows[0];

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

const updateEventIntoDB = async (
  payload: IUpdateEvent,
  id: number,
  userId: number,
) => {
  await getOwnedEvent(id, userId);

  const { title, description, category, date, location, total_seats, price } =
    payload;

  let available_seats: number | null = null;

  if (total_seats !== undefined) {
    const sold = await pool.query(
      `
      SELECT COALESCE(SUM(tickets_booked),0) AS sold
      FROM bookings WHERE event_id=$1 AND status='confirmed'
        `,
      [id],
    );

    const soldTickets = Number(sold.rows[0].sold);
    available_seats = total_seats - soldTickets;

    if (available_seats < 0) {
      throw new AppError(
        400,
        `Total seats cannot be less than the ${soldTickets} tickets already sold`,
      );
    }
  }

  const result = await pool.query(
    `
    UPDATE events
    SET
    title = COALESCE($1, title),
    description = COALESCE($2, description),
    category = COALESCE($3, category),
    date = COALESCE($4::timestamptz, date),
    location = COALESCE($5, location),
    total_seats = COALESCE($6::int, total_seats),
    available_seats = COALESCE($7::int, available_seats),
    price = COALESCE($8::numeric, price),
    updated_at = NOW()
    WHERE id=$9 RETURNING *
      `,
    [
      title ?? null,
      description ?? null,
      category ?? null,
      date ?? null,
      location ?? null,
      total_seats ?? null,
      available_seats,
      price ?? null,
      id,
    ],
  );

  return result.rows[0];
};

const deleteEventFromDB = async (id: number, userId: number) => {
  await getOwnedEvent(id, userId);

  const confirmed = await pool.query(
    `SELECT COUNT(*) AS total FROM bookings WHERE event_id=$1 AND status='confirmed'`,
    [id],
  );

  if (Number(confirmed.rows[0].total) > 0) {
    throw new AppError(
      400,
      "Event cannot be deleted because it has confirmed bookings",
    );
  }

  await pool.query(`DELETE FROM events WHERE id=$1`, [id]);

  return null;
};

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventIntoDB,
  deleteEventFromDB,
};
