import { useEffect, useState } from "react";
import { Crosshair } from "lucide-react";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

export const ACTIVE_WALL_KEY = "opgeotech-active-wall-id";
export function getActiveWallId() { const value = Number(localStorage.getItem(ACTIVE_WALL_KEY)); return Number.isFinite(value) && value > 0 ? value : undefined; }

export function useActiveWallId() {
  const [wallId, setWallId] = useState<number | null>(() => {
    const saved = localStorage.getItem(ACTIVE_WALL_KEY);
    return saved ? Number(saved) : null;
  });
  useEffect(() => {
    const onChange = () => { const saved = localStorage.getItem(ACTIVE_WALL_KEY); setWallId(saved ? Number(saved) : null); };
    window.addEventListener("opgeotech-wall-change", onChange);
    return () => window.removeEventListener("opgeotech-wall-change", onChange);
  }, []);
  return wallId;
}

export default function WallSelector() {
  const { data: walls = [] } = trpc.wallDatabase.list.useQuery();
  const [selected, setSelected] = useState(() => localStorage.getItem(ACTIVE_WALL_KEY) ?? "");
  const select = (value: string) => {
    setSelected(value);
    if (value) localStorage.setItem(ACTIVE_WALL_KEY, value); else localStorage.removeItem(ACTIVE_WALL_KEY);
    window.dispatchEvent(new Event("opgeotech-wall-change"));
  };
  return <div className="rounded-lg border bg-background/80 px-3 py-2 shadow-sm"><div className="flex items-center gap-2"><Crosshair className="h-4 w-4 text-primary" /><Label htmlFor="active-wall" className="text-xs font-semibold whitespace-nowrap">Active wall</Label><select id="active-wall" value={selected} onChange={e => select(e.target.value)} className="h-8 min-w-36 max-w-56 rounded-md border bg-background px-2 text-xs"><option value="">No wall selected</option>{walls.map(wall => <option key={wall.id} value={wall.id}>{wall.name}{wall.pit ? ` · ${wall.pit}` : ""}</option>)}</select></div><p className="text-[10px] text-muted-foreground mt-1">New module records can be associated with this wall.</p></div>;
}
