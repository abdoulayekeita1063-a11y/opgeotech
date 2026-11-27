import { useEffect, useState } from "react";
import { Crosshair, Plus } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export const ACTIVE_WALL_KEY = "opgeotech-active-wall-id";

export function getActiveWallId() {
  const value = Number(localStorage.getItem(ACTIVE_WALL_KEY));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export function useActiveWallId() {
  const [wallId, setWallId] = useState<number | null>(() => {
    const saved = localStorage.getItem(ACTIVE_WALL_KEY);
    return saved ? Number(saved) : null;
  });

  useEffect(() => {
    const onChange = () => {
      const saved = localStorage.getItem(ACTIVE_WALL_KEY);
      setWallId(saved ? Number(saved) : null);
    };
    window.addEventListener("opgeotech-wall-change", onChange);
    return () => window.removeEventListener("opgeotech-wall-change", onChange);
  }, []);

  return wallId;
}

export default function WallSelector() {
  const utils = trpc.useUtils();
  const { data: walls = [] } = trpc.wallDatabase.list.useQuery();
  const [selected, setSelected] = useState(
    () => localStorage.getItem(ACTIVE_WALL_KEY) ?? ""
  );
  const [newWallName, setNewWallName] = useState("");
  const createWall = trpc.wallDatabase.create.useMutation({
    onSuccess: async result => {
      await utils.wallDatabase.list.invalidate();
      setNewWallName("");
      select(String(result.id));
      toast.success("Wall saved to Wall Database and selected");
    },
    onError: error => toast.error(error.message),
  });

  const select = (value: string) => {
    setSelected(value);
    if (value) localStorage.setItem(ACTIVE_WALL_KEY, value);
    else localStorage.removeItem(ACTIVE_WALL_KEY);
    window.dispatchEvent(new Event("opgeotech-wall-change"));
  };

  const submitNewWall = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newWallName.trim();
    if (!name) {
      toast.error("Wall name is required");
      return;
    }
    createWall.mutate({ name });
  };

  return (
    <div className="rounded-lg border bg-background/80 px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Crosshair className="h-4 w-4 text-primary" />
        <Label htmlFor="active-wall" className="text-xs font-semibold whitespace-nowrap">
          Active wall
        </Label>
        <select
          id="active-wall"
          value={selected}
          onChange={event => select(event.target.value)}
          className="h-8 min-w-36 max-w-56 rounded-md border bg-background px-2 text-xs"
        >
          <option value="">No wall selected</option>
          {walls.map(wall => (
            <option key={wall.id} value={wall.id}>
              {wall.name}{wall.pit ? ` · ${wall.pit}` : ""}
            </option>
          ))}
        </select>
      </div>
      <form onSubmit={submitNewWall} className="mt-2 flex items-center gap-2">
        <Input
          value={newWallName}
          onChange={event => setNewWallName(event.target.value)}
          placeholder="New wall name"
          aria-label="New wall name"
          className="h-8 min-w-40 text-xs"
          disabled={createWall.isPending}
        />
        <Button
          type="submit"
          size="sm"
          className="h-8 whitespace-nowrap text-xs"
          disabled={createWall.isPending}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          {createWall.isPending ? "Saving..." : "Save wall"}
        </Button>
      </form>
      <p className="mt-1 text-[10px] text-muted-foreground">
        Save a wall here to add it to Wall Database and use it across modules.
      </p>
    </div>
  );
}
