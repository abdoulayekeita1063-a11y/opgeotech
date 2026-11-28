import { useMemo } from "react";
import { Activity, AlertTriangle, BarChart3, Crosshair } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type LinkedResult = {
  sourceType: string;
  sourceId: number;
  title: string;
  createdAt: unknown;
  metrics: Record<string, unknown>;
};

type ChartPoint = { date: string; timestamp: number; value: number; label: string };

function numeric(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function resultDate(result: LinkedResult) {
  const timestamp = new Date(result.createdAt as string | Date).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatDate(timestamp: number) {
  return timestamp ? new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Unknown date";
}

function extractKinematicFactor(resultJson: unknown) {
  if (typeof resultJson !== "string") return null;
  try {
    const parsed = JSON.parse(resultJson) as unknown;
    const values: number[] = [];
    const visit = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) return value.forEach(visit);
      const object = value as Record<string, unknown>;
      const fs = numeric(object.factorOfSafety);
      if (fs !== null) values.push(fs);
      Object.values(object).forEach(visit);
    };
    visit(parsed);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  } catch {
    return null;
  }
}

function ChartCard({ title, subtitle, icon, color, data, unit, emptyMessage }: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  data: ChartPoint[];
  unit: string;
  emptyMessage: string;
}) {
  return <Card className="overflow-hidden">
    <CardHeader className="pb-2">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2"><span className="mt-0.5 text-primary">{icon}</span><div><CardTitle className="text-base">{title}</CardTitle><p className="text-xs text-muted-foreground mt-1">{subtitle}</p></div></div>
        <Badge variant="outline">{data.length} points</Badge>
      </div>
    </CardHeader>
    <CardContent className="pt-2">
      {data.length ? <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={28} />
        <YAxis tick={{ fontSize: 11 }} width={42} />
        <Tooltip formatter={(value: number) => [`${value} ${unit}`, title]} labelFormatter={label => `Date: ${label}`} />
        <Legend />
        <Line type="monotone" dataKey="value" name={unit ? `${title} (${unit})` : title} stroke={color} strokeWidth={2.5} dot={{ r: 3, fill: color }} activeDot={{ r: 6 }} />
      </LineChart></ResponsiveContainer></div> : <div className="h-64 rounded-lg border border-dashed flex items-center justify-center text-center px-6 text-sm text-muted-foreground">{emptyMessage}</div>}
    </CardContent>
  </Card>;
}

export function WallTrendCharts({ results }: { results: LinkedResult[] }) {
  const ordered = useMemo(() => [...results].sort((a, b) => resultDate(a) - resultDate(b)), [results]);
  const series = useMemo(() => {
    const make = (filter: (result: LinkedResult) => boolean, value: (result: LinkedResult) => number | null): ChartPoint[] => ordered.filter(filter).flatMap(result => {
      const parsed = value(result);
      if (parsed === null) return [];
      const timestamp = resultDate(result);
      return [{ timestamp, date: formatDate(timestamp), value: Number(parsed.toFixed(3)), label: result.title }];
    });
    return {
      rmr: make(result => result.sourceType === "rock_classification" && result.metrics.system === "RMR", result => numeric(result.metrics.score)),
      blast: make(result => result.sourceType === "blast_assessment", result => numeric(result.metrics.qualityScore)),
      kinematic: make(result => result.sourceType === "kinematic_analysis", result => extractKinematicFactor(result.metrics.resultJson)),
      risk: make(result => result.sourceType === "monitoring", result => numeric(result.metrics.riskScore)),
    };
  }, [ordered]);

  return <section className="space-y-4 mt-6" aria-label="Wall trend charts">
    <div className="flex items-center justify-between gap-3"><div><div className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">Engineering trends</h2></div><p className="text-sm text-muted-foreground mt-1">Interactive chronological trends from calculations linked to this wall.</p></div><Badge variant="secondary">Linked records only</Badge></div>
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <ChartCard title="RMR evolution" subtitle="Rock Mass Rating by saved classification" icon={<Activity className="h-4 w-4" />} color="#2563eb" data={series.rmr} unit="score" emptyMessage="No linked RMR classifications are available for this wall yet." />
      <ChartCard title="Blast quality evolution" subtitle="Quality score by saved post-blast assessment" icon={<BarChart3 className="h-4 w-4" />} color="#d97706" data={series.blast} unit="/ 100" emptyMessage="No linked blast assessments are available for this wall yet." />
      <ChartCard title="Kinematic analysis evolution" subtitle="Average factor of safety from each saved analysis" icon={<Crosshair className="h-4 w-4" />} color="#7c3aed" data={series.kinematic} unit="FS" emptyMessage="No linked kinematic analysis with a factor of safety is available yet." />
      <ChartCard title="Risk score evolution" subtitle="Persisted wall risk score by monitoring record" icon={<AlertTriangle className="h-4 w-4" />} color="#dc2626" data={series.risk} unit="score" emptyMessage="No linked monitoring risk scores are available for this wall yet." />
    </div>
  </section>;
}
