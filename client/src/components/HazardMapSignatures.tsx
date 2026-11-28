import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileSignature, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { ACTIVE_WALL_KEY, getActiveWallId } from "@/components/WallSelector";

export const HAZARD_MAP_SIGNATORY_ROLES = [
  "Mining Manager",
  "Chief Engineer",
  "Chief Geologist",
  "Chief Surveyor",
  "Geotechnical Superintendent",
  "Senior Pit Superintendent",
] as const;

type Props = { wallId: number | null };

export function HazardMapSignatures({ wallId }: Props) {
  const [activeWallId, setActiveWallId] = useState<number | null>(wallId ?? getActiveWallId() ?? null);
  useEffect(() => {
    const onWallChange = () => setActiveWallId(getActiveWallId() ?? null);
    const onStorage = (event: StorageEvent) => { if (event.key === ACTIVE_WALL_KEY) onWallChange(); };
    window.addEventListener("opgeotech-wall-change", onWallChange);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("opgeotech-wall-change", onWallChange); window.removeEventListener("storage", onStorage); };
  }, []);
  useEffect(() => { if (wallId !== undefined) setActiveWallId(wallId); }, [wallId]);
  const detail = trpc.wallDatabase.get.useQuery({ id: activeWallId! }, { enabled: Boolean(activeWallId) });
  const utils = trpc.useUtils();
  const [role, setRole] = useState<(typeof HAZARD_MAP_SIGNATORY_ROLES)[number]>(HAZARD_MAP_SIGNATORY_ROLES[0]);
  const [signerName, setSignerName] = useState("");
  const [comment, setComment] = useState("");
  const sign = trpc.wallDatabase.signHazardMap.useMutation({ onSuccess: () => { toast.success("Hazard Map signature saved"); setSignerName(""); setComment(""); detail.refetch(); utils.wallDatabase.invalidate(); } });
  const remove = trpc.wallDatabase.deleteHazardMapSignature.useMutation({ onSuccess: () => { toast.success("Signature removed"); detail.refetch(); } });
  const signatures = detail.data?.signatures ?? [];
  const signedRoles = useMemo(() => new Set(signatures.map(signature => signature.role)), [signatures]);

  return <Card className="mt-8 overflow-hidden border-slate-200 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
    <CardHeader className="border-b border-slate-100 bg-slate-50/80">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><FileSignature className="h-5 w-5 text-[#d71920]" /><CardTitle className="text-lg">Hazard Map approval signatures</CardTitle></div><p className="mt-1 text-sm text-slate-500">Sign-off workflow for the geotechnical hazard map attached to the active wall.</p></div><Badge variant="outline">{signatures.length}/{HAZARD_MAP_SIGNATORY_ROLES.length} signed</Badge></div>
    </CardHeader>
    <CardContent className="space-y-5 p-5">
      {!activeWallId ? <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Select an Active wall before recording Hazard Map signatures.</div> : <>
        <div className="grid gap-3 md:grid-cols-[1.1fr_1fr_1.5fr_auto] md:items-end"><div className="space-y-1.5"><Label>Approval role</Label><select value={role} onChange={event => setRole(event.target.value as (typeof HAZARD_MAP_SIGNATORY_ROLES)[number])} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm">{HAZARD_MAP_SIGNATORY_ROLES.map(item => <option key={item}>{item}</option>)}</select></div><div className="space-y-1.5"><Label>Signer name</Label><Input value={signerName} onChange={event => setSignerName(event.target.value)} placeholder="Full name" /></div><div className="space-y-1.5"><Label>Comment / approval note</Label><Textarea value={comment} onChange={event => setComment(event.target.value)} rows={1} placeholder="Optional approval note" /></div><Button className="h-10 bg-[#d71920] hover:bg-[#b3131a]" disabled={!signerName.trim() || sign.isPending} onClick={() => sign.mutate({ wallId: activeWallId!, role, signerName: signerName.trim(), comment: comment.trim() || undefined })}><ShieldCheck className="mr-2 h-4 w-4" />Sign Hazard Map</Button></div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{HAZARD_MAP_SIGNATORY_ROLES.map(item => { const signature = signatures.find(entry => entry.role === item); return <div key={item} className={`rounded-xl border p-4 ${signature ? "border-emerald-200 bg-emerald-50/70" : "border-slate-200 bg-white"}`}><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold text-slate-900">{item}</p>{signature ? <><p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{signature.signerName}</p><p className="mt-1 text-xs text-slate-500">Signed {new Date(signature.signedAt).toLocaleString()}</p>{signature.comment && <p className="mt-2 text-xs italic text-slate-600">“{signature.comment}”</p>}</> : <p className="mt-2 text-xs text-slate-500">Pending signature</p>}</div>{signature && <Button variant="ghost" size="icon" className="text-slate-500 hover:text-red-700" aria-label={`Remove ${item} signature`} onClick={() => remove.mutate({ id: signature.id })}><Trash2 className="h-4 w-4" /></Button>}</div></div>; })}</div>
      </>}
    </CardContent>
  </Card>;
}
