import { Pool } from "pg";
import config from "../config";

const isLocal =
  config.connection_string?.includes("localhost") ||
  config.connection_string?.includes("127.0.0.1");

export const pool = new Pool({
  connectionString: config.connection_string,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

export const initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee',

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT users_role_check CHECK (role IN ('attendee','organizer'))
      );
      `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS events(
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INT NOT NULL,
      available_seats INT NOT NULL,
      price NUMERIC(10,2) NOT NULL,
      organizer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT events_total_seats_check CHECK (total_seats > 0),
      CONSTRAINT events_price_check CHECK (price >= 0),
      CONSTRAINT events_available_seats_check CHECK (available_seats >= 0 AND available_seats <= total_seats)
      );
      `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings(
      id SERIAL PRIMARY KEY,
      event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tickets_booked INT NOT NULL,
      total_price NUMERIC(10,2) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed',

      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

      CONSTRAINT bookings_tickets_booked_check CHECK (tickets_booked > 0),
      CONSTRAINT bookings_total_price_check CHECK (total_price >= 0),
      CONSTRAINT bookings_status_check CHECK (status IN ('confirmed','cancelled'))
      );
      `);

    console.log("Database connected!!");
  } catch (error) {
    console.log(error);
  }
};
