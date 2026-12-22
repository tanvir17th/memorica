/** Every admin API endpoint, in one table (see src/server/http.ts). */
import type { Route } from "../http";
import { adminRoutes } from "./admin";
import { authRoutes } from "./auth";
import { contentRoutes } from "./content";
import { mediaRoutes } from "./media";
import { requestRoutes } from "./requests";

export const ROUTES: Route[] = [...authRoutes, ...adminRoutes, ...contentRoutes, ...mediaRoutes, ...requestRoutes];
