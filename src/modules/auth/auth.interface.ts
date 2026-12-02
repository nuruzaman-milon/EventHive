import type { Role } from "../../types";

export interface IUser {
  name: string;
  email: string;
  password: string;
  role?: Role;
}

export interface ILoginUser {
  email: string;
  password: string;
}
