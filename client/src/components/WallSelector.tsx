import { useEffect, useMemo, useState } from "react";
import { Archive, CheckCircle2, Crosshair, Pencil, Plus, Save, Trash2, X } from "lucide-react";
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

type WallQuickForm = { name: string; pit: string; phase: string; sector: string };
const emptyQuickForm: WallQuickForm = { name: "", pit: "", phase: "", sector: "" };

export default function WallSelector() {
  const utils = trpc.useUtils();
  const { data: walls = [] } = trpc.wallDatabase.list.useQuery();
  const [selected, setSelected] = useState(() => localStorage.getItem(ACTIVE_WALL_KEY) ?? "");
  const [quickForm, setQuickForm] = useState<WallQuickForm>(emptyQuickForm);
  const [editing, setEditing] = useState(false);
  const selectedWall = useMemo(() => walls.find(wall => String(wall.id) === selected), [walls, selected]);

  const select = (value: string) => {
    setSelected(value);
    setEditing(false);
    if (value) localStorage.setItem(ACTIVE_WALL_KEY, value);
    else localStorage.removeItem(ACTIVE_WALL_KEY);
    window.dispatchEvent(new Event("opgeotech-wall-change"));
  };

  const createWall = trpc.wallDatabase.create.useMutation({
    onSuccess: async result => {
      await utils.wallDatabase.list.invalidate();
      setQuickForm(emptyQuickForm);
      select(String(result.id));
      toast.success("Wall saved to Wall Database and selected");
    },
    onError: error => toast.error(error.message),
  });
  const updateWall = trpc.wallDatabase.update.useMutation({
    onSuccess: async () => {
      await utils.wallDatabase.list.invalidate();
      setEditing(false);
      toast.success("Wall details updated");
    },
    onError: error => toast.error(error.message),
  });
  const deleteWall = trpc.wallDatabase.delete.useMutation({
    onSuccess: async () => {
      await utils.wallDatabase.list.invalidate();
      select("");
      setQuickForm(emptyQuickForm);
      toast.success("Wall deleted from Wall Database");
    },
    onError: error => toast.error(error.message),
  });

  const submitNewWall = (event: React.FormEvent) => {
    event.preventDefault();
    const name = quickForm.name.trim();
    if (!name) return toast.error("Wall name is required");
    createWall.mutate({
      name,
      pit: quickForm.pit.trim() || undefined,
      phase: quickForm.phase.trim() || undefined,
      sector: quickForm.sector.trim() || undefined,
    });
  };

  const startEditing = () => {
    if (!selectedWall) return;
    setQuickForm({
      name: selectedWall.name,
      pit: selectedWall.pit ?? "",
      phase: selectedWall.phase ?? "",
      sector: selectedWall.sector ?? "",
    });
    setEditing(true);
  };

  const saveEdits = () => {
    if (!selectedWall || !quickForm.name.trim()) return toast.error("Wall name is required");
    updateWall.mutate({
      id: selectedWall.id,
      name: quickForm.name.trim(),
      pit: quickForm.pit.trim() || undefined,
      phase: quickForm.phase.trim() || undefined,
      sector: quickForm.sector.trim() || undefined,
      changeSummary: "Updated from Active wall selector",
    });
  };

  const archiveWall = () => {
    if (!selectedWall) return;
    if (!window.confirm(`Archive ${selectedWall.name}? It will remain in Wall Database with status Closed.`)) return;
    updateWall.mutate({
      id: selectedWall.id,
      name: selectedWall.name,
      pit: selectedWall.pit ?? undefined,
      phase: selectedWall.phase ?? undefined,
      sector: selectedWall.sector ?? undefined,
      status: "Closed",
      changeSummary: "Archived from Active wall selector",
    });
  };

  const removeWall = () => {
    if (!selectedWall) return;
    if (!window.confirm(`Delete ${selectedWall.name} and its linked records from Wall Database? This action cannot be undone.`)) return;
    deleteWall.mutate({ id: selectedWall.id });
  };

  const isSaving = createWall.isPending || updateWall.isPending || deleteWall.isPending;
  const associatedLabel = selectedWall
    ? `Associated with: ${selectedWall.name} · ${selectedWall.status} · Risk: ${selectedWall.riskLevel}`
    : "No wall association";

  return (
    <div className="rounded-lg border bg-background/80 px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Crosshair className="h-4 w-4 text-primary" />
        <Label htmlFor="active-wall" className="text-xs font-semibold whitespace-nowrap">Active wall</Label>
        <select
          id="active-wall"
          value={selected}
          onChange={event => select(event.target.value)}
          className="h-8 min-w-36 max-w-56 rounded-md border bg-background px-2 text-xs"
        >
          <option value="">No wall selected</option>
          {walls.map(wall => (
            <option key={wall.id} value={wall.id}>
              {wall.name}{wall.pit ? ` · ${wall.pit}` : ""} · {wall.status} · Risk: {wall.riskLevel}
            </option>
          ))}
        </select>
        {selectedWall && !editing && (
          <>
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={startEditing} disabled={isSaving}>
              <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs text-destructive" onClick={archiveWall} disabled={isSaving || selectedWall.status === "Closed"}>
              <Archive className="mr-1 h-3.5 w-3.5" /> {selectedWall.status === "Closed" ? "Archived" : "Archive"}
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs text-destructive" onClick={removeWall} disabled={isSaving}>
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
            </Button>
          </>
        )}
      </div>

      <div className={`mt-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${selectedWall ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>{associatedLabel}</span>
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {(["name", "pit", "phase", "sector"] as const).map(field => (
              <Input
                key={field}
                value={quickForm[field]}
                onChange={event => setQuickForm(current => ({ ...current, [field]: event.target.value }))}
                placeholder={field === "name" ? "Wall name" : field[0].toUpperCase() + field.slice(1)}
                aria-label={field === "name" ? "Wall name" : field[0].toUpperCase() + field.slice(1)}
                className="h-8 text-xs"
                disabled={isSaving}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" className="h-8 text-xs" onClick={saveEdits} disabled={isSaving}>
              <Save className="mr-1 h-3.5 w-3.5" /> {isSaving ? "Saving..." : "Save changes"}
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setEditing(false)} disabled={isSaving}>
              <X className="mr-1 h-3.5 w-3.5" /> Cancel
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submitNewWall} className="mt-2 space-y-2">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {(["name", "pit", "phase", "sector"] as const).map(field => (
              <Input
                key={field}
                value={quickForm[field]}
                onChange={event => setQuickForm(current => ({ ...current, [field]: event.target.value }))}
                placeholder={field === "name" ? "New wall name" : field[0].toUpperCase() + field.slice(1)}
                aria-label={field === "name" ? "New wall name" : field[0].toUpperCase() + field.slice(1)}
                className="h-8 text-xs"
                disabled={isSaving}
              />
            ))}
          </div>
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={isSaving}>
            <Plus className="mr-1 h-3.5 w-3.5" /> {createWall.isPending ? "Saving..." : "Save wall"}
          </Button>
        </form>
      )}
      <p className="mt-1 text-[10px] text-muted-foreground">
        Save or edit a wall here to keep Wall Database current across all modules.
      </p>
    </div>
  );
}
