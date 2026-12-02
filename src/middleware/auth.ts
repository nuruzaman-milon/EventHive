import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config";
import AppError from "../utils/AppError";
import type { Role } from "../types";

const auth = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {

      const header = req.headers.authorization;
      if (!header) {
        throw new AppError(401, "Unauthorized access!!");
      }

      const token = header.startsWith("Bearer ")
        ? header.slice(7).trim()
        : header.trim();

      if (!token) {
        throw new AppError(401, "Unauthorized access!!");
      }

      const decode = jwt.verify(token, config.jwt_secret) as JwtPayload;

      if (roles.length && !roles.includes(decode.role)) {
        throw new AppError(403, "Forbidden!! You do not have permission.");
      }

      req.user = decode;

      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
