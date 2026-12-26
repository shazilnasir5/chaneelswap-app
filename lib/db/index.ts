// Data-access layer barrel (Phase 2 Stage A).
// Demo mode (no Supabase env vars): reads return []/null or
// config defaults, writes throw DbNotConfiguredError, and the
// UI keeps using the localStorage store untouched.
export * from "./client";
export * from "./mappers";
export * from "./profiles";
export * from "./listings";
export * from "./services";
export * from "./deals";
export * from "./ledger";
export * from "./chats";
export * from "./notifications";
export * from "./reviews";
export * from "./blog";
export * from "./settings";
export type * from "./rows";
