import { createClient } from "@/lib/supabase/server";
import type { SignalWithStrategy } from "@/types/domain";

export type SignalsFilter = "all" | "open" | "partial" | "closed";

const STRATEGY_EMBED = "id, name, slug, symbol, timeframe";

/** La señal más reciente (cualquier estado) — el panel destacado de
 * /signals (ver wireframes/Signal.dc.html .feature). */
export async function getFeaturedSignal(): Promise<SignalWithStrategy | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signals")
    .select(`*, strategy:strategies(${STRATEGY_EMBED})`)
    .order("opened_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as SignalWithStrategy | null;
}

export async function getSignalsList(
  filter: SignalsFilter = "all",
  limit = 50
): Promise<SignalWithStrategy[]> {
  const supabase = await createClient();
  let query = supabase
    .from("signals")
    .select(`*, strategy:strategies(${STRATEGY_EMBED})`)
    .order("opened_at", { ascending: false })
    .limit(limit);

  if (filter !== "all") {
    query = query.eq("status", filter);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as SignalWithStrategy[];
}

export async function getSignalById(id: string): Promise<SignalWithStrategy | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signals")
    .select(`*, strategy:strategies(${STRATEGY_EMBED})`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as SignalWithStrategy | null;
}
