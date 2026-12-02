import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { pool } from "../../db";
import config from "../../config";
import AppError from "../../utils/AppError";
import type { ILoginUser, IUser } from "./auth.interface";

const registerUserIntoDB = async (payload: IUser) => {
  const { name, email, password, role } = payload;

  const existingUser = await pool.query(`SELECT id FROM users WHERE email=$1`, [
    email,
  ]);

  if (existingUser.rowCount) {
    throw new AppError(409, "Email is already registered");
  }

  const hashPassword = await bcrypt.hash(password, config.salt_rounds);

  const result = await pool.query(
    `
    INSERT INTO users (name,email,password,role) VALUES
    ($1,$2,$3,COALESCE($4,'attendee'))
    RETURNING id,name,email,role,created_at,updated_at
      `,
    [name, email, hashPassword, role ?? null],
  );

  return result.rows[0];
};

const loginUserFromDB = async (payload: ILoginUser) => {
  const { email, password } = payload;

  const user = await pool.query(`SELECT * FROM users WHERE email=$1`, [email]);

  if (user.rowCount === 0) {
    throw new AppError(401, "Invalid email or password");
  }

  const matchPassword = await bcrypt.compare(password, user.rows[0].password);

  if (!matchPassword) {
    throw new AppError(401, "Invalid email or password");
  }

  const jwtPayload = {
    id: user.rows[0].id,
    role: user.rows[0].role,
  };

  const token = jwt.sign(jwtPayload, config.jwt_secret, {
    expiresIn: config.jwt_expires_in as NonNullable<SignOptions["expiresIn"]>,
  });

  return {
    token,
    user: {
      id: user.rows[0].id,
      name: user.rows[0].name,
      email: user.rows[0].email,
      role: user.rows[0].role,
    },
  };
};

export const authService = {
  registerUserIntoDB,
  loginUserFromDB,
};
