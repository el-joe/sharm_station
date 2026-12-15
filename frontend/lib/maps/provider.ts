"use client";

import type { MapProvider } from "@/lib/api/types";
import { createContext, useContext } from "react";

/** Website map provider from admin Settings; the free OpenStreetMap map unless Google Maps is chosen. */
export const MapProviderContext = createContext<MapProvider>("osm");

export const useMapProvider = (): MapProvider => useContext(MapProviderContext);
