import type { Role } from "@prisma/client";

// Who may do what. Every admin page and action checks one of these, so giving a role
// more or less access is a change to this table only.
export const PERMISSIONS = [
  "admin.access", // open the admin area at all
  "analytics.view",
  "kyc.review",
  "vendors.manage",
  "listings.review",
  "bookings.view",
  "bookings.manage", // cancel a booking on someone's behalf
  "requests.view",
  "requests.manage", // close a trip request, such as spam
  "disputes.manage", // read the chat of a reported trip and resolve it
  "reports.manage", // read and close reports about listings and vendors
  "reviews.moderate",
  "blog.manage",
  "users.view",
  "users.manageRoles",
  "users.manage", // edit, suspend and delete accounts
  "records.delete", // delete listings and reviews for good
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MODERATOR: Permission[] = [
  "admin.access",
  "kyc.review",
  "listings.review",
  "bookings.view",
  "requests.view",
  "requests.manage",
  "disputes.manage",
  "reports.manage",
  "reviews.moderate",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  TOURIST: [],
  VENDOR: [],
  MODERATOR,
  ADMIN: PERMISSIONS,
};

export function can(role: Role | null | undefined, permission: Permission) {
  return Boolean(role && ROLE_PERMISSIONS[role].includes(permission));
}

export function isStaff(role: Role | null | undefined) {
  return can(role, "admin.access");
}

// Roles an admin can give from the users page. Vendor accounts are made by the person
// themselves, because they come with a business profile.
export const ASSIGNABLE_ROLES: Role[] = ["TOURIST", "MODERATOR", "ADMIN"];

// The page each role lands on, used after sign-in and for the "Dashboard" link.
export function homeFor(role: Role) {
  if (role === "VENDOR") return "/vendor";
  if (isStaff(role)) return "/admin";
  return "/account";
}
