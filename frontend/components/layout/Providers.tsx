"use client";

import type { Currency, MapProvider } from "@/lib/api/types";
import { AuthProvider } from "@/lib/auth";
import { CurrencyProvider } from "@/lib/currency";
import { useMapsLocaleGuard } from "@/lib/maps/google";
import { MapProviderContext } from "@/lib/maps/provider";
import { NationalityProvider } from "@/lib/nationality";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function Providers({ currencies, mapProvider, children }: { currencies: Currency[]; mapProvider: MapProvider; children: ReactNode }) {
  useMapsLocaleGuard();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <NationalityProvider>
          <CurrencyProvider currencies={currencies}>
            <MapProviderContext value={mapProvider}>{children}</MapProviderContext>
          </CurrencyProvider>
        </NationalityProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
