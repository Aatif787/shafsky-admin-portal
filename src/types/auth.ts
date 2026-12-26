import type { Permission } from "../auth/access";

export type Role =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "OPERATIONS_MANAGER"
  | "DUTY_OFFICER"
  | "MEET_AND_ASSIST_STAFF"
  | "DRIVER"
  | "CONCIERGE_TEAM"
  | "CUSTOMER_SUPPORT"
  | "DISPATCHER"
  | "FINANCE"
  | "CUSTOMER"
  | string;

export interface StaffAccess {
  pages: string[];
  /** null: bookings of every service. */
  services: string[] | null;
}

export interface MyAccess {
  name: string | null;
  job: string | null;
  access: StaffAccess | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName?: string;
  isVerified?: boolean;
  job?: string | null;
  /** null or missing: everything the role allows. */
  access?: StaffAccess | null;
}

export interface AuthResponseData {
  accessToken?: string;
  refreshToken?: string | null;
  user?: AuthUser;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  details?: any;
}

export interface AuthState {
  user: AuthUser | null;
  role: Role | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthContextType extends AuthState {
  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string; role?: string }>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
  setAccess: (mine: MyAccess) => void;
  refreshSession: () => Promise<boolean>;
}
