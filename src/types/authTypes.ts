export type Role = "STUDENT" | "TEACHER" | "SALES" | "ADMIN";

export interface User {
  id: number;
  name: string;
  role: Role;
}