// Service helpers wired to the real data layer (db.services).
// Service detail route: /services/[category]/[slug] where [category] is the
// slugified category name ("Video Editing" -> "video-editing",
// "SEO & Optimization" -> "seo-optimization", "Voice Over" -> "voice-over").

import { SERVICE_CATEGORIES } from "@/lib/config";
import type { DbState, Service } from "@/lib/types";
import { slugify } from "../buy/ui";

export { SERVICE_CATEGORIES };

export interface ServiceX extends Service {
  categorySlug: string;
}

export function serviceHref(s: Service): string {
  return `/services/${slugify(s.category)}/${s.slug}`;
}

export function getServiceList(db: DbState): ServiceX[] {
  return db.services
    .filter((s) => s.status === "live")
    .map((s) => ({ ...s, categorySlug: slugify(s.category) }));
}
