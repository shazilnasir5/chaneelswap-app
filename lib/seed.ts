// Clean handover seed — the marketplace ships EMPTY, like a fresh launch.
// No demo accounts, listings, services, reviews or blog posts. Real users
// sign up through Supabase Auth (email or Google — see DEPLOYMENT.md);
// the client team adds channels from the admin panel ("Add Channel") or
// sellers list their own.

import type { DbState, User } from "./types";
import { defaultFeeTiers, defaultMinFee } from "./config";

function makeUser(base: Partial<User> & Pick<User, "id" | "name" | "email" | "password" | "role" | "country" | "createdAt">): User {
  return {
    username: base.email.split("@")[0].replace(/[^a-z0-9]+/gi, "").toLowerCase(),
    kycStatus: "not_submitted",
    avatarSeed: base.id,
    rating: 0,
    ratingScore: 0,
    reviewCount: 0,
    badges: [],
    dealsClosed: 0,
    channelsSold: 0,
    servicesSold: 0,
    memberSince: base.createdAt,
    avgResponseHours: 24,
    onTimeDelivery: 100,
    lastActive: base.createdAt,
    online: false,
    description: "",
    balance: 0,
    ...base,
  };
}

export function seedState(): DbState {
  return {
    version: 4,
    sessionUserId: null,
    settings: {
      feeTiers: defaultFeeTiers,
      minFee: defaultMinFee,
      announcement: "",
      supportEmail: "support@chaneelswap.com",
    },
    users: [
      // Admin-owned seller profile (structure only — NOT a login account:
      // the password below is a disabled marker no sign-in can match).
      // Channels the client team adds from the admin panel can be
      // assigned to this profile.
      makeUser({
        id: "u-official-seller",
        name: "ChaneelSwap Official",
        username: "chaneelswap",
        email: "official@chaneelswap.example",
        password: "!disabled-no-login!",
        role: "seller",
        country: "Pakistan",
        kycStatus: "approved",
        createdAt: "2026-12-01T09:00:00Z",
        badges: ["verified_seller"],
        avgResponseHours: 4,
        online: false,
        lastActive: "2026-12-01T09:00:00Z",
      }),
    ],
    // Clean marketplace: everything below starts empty. The client team
    // adds channels via Admin \u2192 Add Channel; sellers can list their own.
    listings: [],
    services: [],
    deals: [],
    messages: [],
    notifications: [],
    reviews: [],
    favourites: [],
    savedSearches: [],
    promotions: [],
    dueDiligenceRequests: [],
    blogPosts: [],
  };
}
