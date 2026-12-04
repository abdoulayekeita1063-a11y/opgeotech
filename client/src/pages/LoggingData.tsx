import { useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  BarChart3,
  Download,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModuleHeader, SectionLabel } from "@/components/ModuleHeader";
import LoggingStatistics from "@/components/LoggingStatistics";
import PersistentHorizontalScroll from "@/components/PersistentHorizontalScroll";
import { trpc } from "@/lib/trpc";
import {
  calculateJointSpacing,
  calculateLoggingRmr,
  getRmrQuality,
  getRoughnessProfile,
  roughnessCodes,
  roughnessOptions,
} from "@/lib/loggingRmr";
import { calculateRqdPercentage, findRqdHeaderIndex } from "@/lib/loggingRqd";

type Row = Record<string, string>;
type Metadata = Record<string, string>;
type Column = readonly [string, string];
type CoreConvention = { lineReference: "B" | "T"; measuredCoreEnd: "B" | "T" };
const defaultCoreConvention: CoreConvention = {
  lineReference: "B",
  measuredCoreEnd: "B",
};

const metadataFields = [
  ["projectName", "Project name"],
  ["projectNo", "Project No"],
  ["deposit", "Deposit"],
  ["holeNo", "Hole No"],
  ["easting", "Easting"],
  ["northing", "Northing"],
  ["rl", "R.L."],
  ["preCollarDepth", "Pre collar depth"],
  ["pqDepth", "PQ depth"],
  ["hqDepth", "HQ depth"],
  ["loggedBy", "Logged by"],
  ["dateLogged", "Date logged"],
  ["drillStartDate", "Drill start date"],
  ["completionDate", "Completion date"],
  ["drillingCompany", "Drilling company"],
  ["oriMethod", "ORI method"],
  ["rigNo", "Rig No."],
  ["oriLinePosition", "ORI line position"],
] as const;

const sourceColumns = [
  ["from", "From"],
  ["to", "To"],
  ["stratigraphy", "Stratigraphy"],
  ["recovery", "Recovery (m)"],
  ["rqd", "RQD (>100 mm) (m)"],
  ["rqdPercent", "RQD (%)"],
  ["fractureCount", "Fracture Count"],
  ["structureDepth", "Structure Depth"],
  ["structureType", "Structure Type"],
  ["alphaDip", "Alpha / Dip"],
  ["betaDipDir", "Beta / Dip Dir."],
  ["infillThickness", "Infill Thickness"],
  ["microRoughness", "Roughness profile"],
  ["ucs", "UCS (MPa)"],
  ["waterCondition", "Water Condition (Dry = 15 / Wet = 0)"],
] as const;

const derivedColumns = [
  ["jointSpacing", "Joint Spacing (m)"],
  ["jrc", "JRC"],
  ["roughnessState", "Surface state"],
  ["dip", "Dip"],
  ["dipDirection", "Dip Direction"],
  ["rmr", "RMR"],
] as const;

const holeColumns = [
  ["holeId", "Hole ID"],
  ["holeDip", "Hole Dip"],
  ["holeAzimuth", "Hole Azimuth"],
] as const;
const columns = [
  ...holeColumns,
  ...sourceColumns,
  ...derivedColumns,
] as readonly Column[];
const rockMassColumns = [
  ["holeId", "Hole ID"],
  ["from", "From"],
  ["to", "To"],
  ["stratigraphy", "Stratigraphy"],
  ["recovery", "Recovery (m)"],
  ["rqd", "RQD (>100 mm) (m)"],
  ["rqdPercent", "RQD (%)"],
  ["fractureCount", "Fracture Count"],
  ["infillThickness", "Infill Thickness"],
  ["microRoughness", "Roughness profile"],
  ["ucs", "UCS (MPa)"],
  ["waterCondition", "Water Condition (Dry = 15 / Wet = 0)"],
  ["jointSpacing", "Joint Spacing (m)"],
  ["jrc", "JRC"],
  ["roughnessState", "Surface state"],
  ["rmr", "RMR"],
] as readonly Column[];
const discontinuityColumns = [
  ...holeColumns,
  ["structureDepth", "Structure Depth"],
  ["structureType", "Structure Type"],
  ["alphaDip", "Alpha / Dip"],
  ["betaDipDir", "Beta / Dip Dir."],
  ["dip", "Dip"],
  ["dipDirection", "Dip Direction"],
] as readonly Column[];
const rockSourceColumns = sourceColumns.filter(
  ([key]) =>
    !["structureDepth", "structureType", "alphaDip", "betaDipDir"].includes(key)
);

const discontinuityHeaderAliases: Record<string, string[]> = {
  holeId: ["Hole ID", "HoleID", "HOLEID", "Borehole ID"],
  holeDip: ["Hole Dip", "HoleDip", "Borehole Dip"],
  holeAzimuth: [
    "Hole Azimuth",
    "Hole Azimut",
    "HoleAzimuth",
    "Borehole Azimuth",
  ],
  structureDepth: ["Structure Depth", "Structure Depth (m)", "Discontinuity Depth"],
  structureType: ["Structure Type", "Discontinuity Type", "Joint Type"],
  alphaDip: ["Alpha / Dip", "Alpha/Dip", "Alpha", "Alpha Angle"],
  betaDipDir: [
    "Beta / Dip Dir.",
    "Beta / Dip Direction",
    "Beta/Dip Direction",
    "Beta",
    "Beta Angle",
  ],
  dip: ["Dip", "True Dip", "Discontinuity Dip"],
  dipDirection: [
    "Dip Direction",
    "Dip Dir.",
    "Dip Direction (°)",
    "True Dip Direction",
  ],
};

// Source workbook positions, including the blank separator columns used by HOLEID.
const workbookColumnIndexes = [
  1, 2, 4, 9, 10, 15, 13, 21, 22, 23, 24, 26, 27, 33, 34,
] as const;
const exportColumnIndexes = [
  ...workbookColumnIndexes,
  35,
  36,
  37,
  38,
  39,
  40,
] as const;

const emptyMetadata = (): Metadata =>
  Object.fromEntries(metadataFields.map(([key]) => [key, ""]));
const emptyRow = (): Row =>
  Object.fromEntries(columns.map(([key]) => [key, ""]));
const stringify = (value: unknown) => (value == null ? "" : String(value));
const csvSafeFileName = (value: string) =>
  (value || "HOLEID")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toUpperCase();
const numericValue = (value: string | undefined) => {
  const parsed = Number.parseFloat((value ?? "").replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
};
const downloadWorkbook = (workbook: XLSX.WorkBook, fileName: string) => {
  const workbookBytes = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });
  const blob = new Blob([workbookBytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Converts oriented-core alpha/beta measurements using the same vector and
 * quadrant sequence as Coreorientationconversionsheet_NJVBHNo.NSM002.xls.
 * The application uses the workbook's default B/B convention, for which S = beta.
 */
export function alphaBetaToTrueOrientation(
  alphaText: string,
  betaText: string,
  holeDipText: string,
  holeAzimuthText: string,
  convention: CoreConvention = defaultCoreConvention
) {
  if (
    validateAngleText(alphaText, "Alpha / Dip", 0, 90) ||
    validateAngleText(betaText, "Beta / Dip Dir.", 0, 360) ||
    validateAngleText(holeDipText, "Hole Dip", 0, 90) ||
    validateAngleText(holeAzimuthText, "Hole Azimuth", 0, 360)
  )
    return { dip: "", dipDirection: "" };
  const alpha = numericValue(alphaText);
  const beta = numericValue(betaText);
  const holeDip = numericValue(holeDipText);
  const holeAzimuth = numericValue(holeAzimuthText);
  if (
    alpha === null ||
    beta === null ||
    holeDip === null ||
    holeAzimuth === null
  )
    return { dip: "", dipDirection: "" };

  const rad = Math.PI / 180;
  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));
  const normalizeAzimuth = (value: number) =>
    ((value % 360) + 360) % 360;

  // Workbook column H: S depends on the line position and measured core end.
  const s =
    convention.lineReference === "T" && convention.measuredCoreEnd === "B"
      ? beta + 180
      : convention.lineReference === "T" && convention.measuredCoreEnd === "T"
        ? -beta
        : convention.lineReference === "B" && convention.measuredCoreEnd === "B"
          ? beta
          : 180 - beta;
  const normalizedS = normalizeAzimuth(s);
  const d = 90 - alpha;
  const f = 90 - holeDip;
  const q = normalizeAzimuth(holeAzimuth);

  // Workbook columns J:R: rotate the local structure vector first by f,
  // then by the hole bearing q.
  const x = Math.cos(normalizedS * rad) * Math.sin(d * rad);
  const y = Math.sin(normalizedS * rad) * Math.sin(d * rad);
  const z = Math.cos(d * rad);
  const xPrime = x * Math.cos(f * rad) + z * Math.sin(f * rad);
  const yPrime = y;
  const zPrime = z * Math.cos(f * rad) - x * Math.sin(f * rad);
  const xDoublePrime = xPrime * Math.cos(q * rad) - yPrime * Math.sin(q * rad);
  const yDoublePrime = yPrime * Math.cos(q * rad) + xPrime * Math.sin(q * rad);
  const zDoublePrime = zPrime;

  // Workbook columns T:V: calculate the quadrant-safe direction and dip.
  // The workbook uses ABS(DEGREES(ATAN(Y'' / X''))), not atan2.
  const directionAngle =
    Math.abs(Math.atan(yDoublePrime / xDoublePrime) / rad);
  const dipDirectionPrime =
    yDoublePrime >= 0 && xDoublePrime >= 0
      ? directionAngle + 180
      : yDoublePrime >= 0 && xDoublePrime < 0
        ? 360 - directionAngle
        : yDoublePrime < 0 && xDoublePrime >= 0
          ? 180 - directionAngle
          : directionAngle;
  const dipPrime =
    Math.acos(clamp(zDoublePrime, -1, 1)) / rad;
  const trueDip = dipPrime > 90 ? 180 - dipPrime : dipPrime;
  const trueDipDirection =
    dipPrime > 90
      ? normalizeAzimuth(dipDirectionPrime > 180 ? dipDirectionPrime - 180 : dipDirectionPrime + 180)
      : normalizeAzimuth(dipDirectionPrime);
  return {
    dip: String(Math.round(trueDip)),
    dipDirection: String(Math.round(trueDipDirection)),
  };
}

function findValue(row: unknown[], label: string) {
  const wanted = label.toLowerCase().replace(/[^a-z0-9]/g, "");
  const index = row.findIndex(value =>
    stringify(value)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .includes(wanted)
  );
  if (index < 0) return "";
  return stringify(row.slice(index + 1).find(value => stringify(value).trim()));
}

function findHeaderIndex(header: unknown[], labels: string[]) {
  const normalized = labels.map(label =>
    label.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const cells = header.map(value =>
    stringify(value)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
  );
  const exactIndex = cells.findIndex(cell => normalized.includes(cell));
  if (exactIndex >= 0) return exactIndex;
  return cells.findIndex(cell => {
    return normalized.some(label => cell === label || cell.includes(label));
  });
}

function findSectionMatrix(
  workbook: XLSX.WorkBook,
  section: "rock" | "discontinuity",
  sectionColumns: readonly Column[]
) {
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false,
    }) as unknown[][];
    const labelRow = matrix.findIndex(row => {
      const matches = sectionColumns.filter(([key, label]) =>
        findHeaderIndex(
          row,
          section === "discontinuity"
            ? [...(discontinuityHeaderAliases[key] ?? []), label]
            : [label]
        ) >= 0
      ).length;
      return section === "rock"
        ? matches >= 2 && findHeaderIndex(row, ["Stratigraphy"]) >= 0
        : matches >= 2 &&
            findHeaderIndex(row, [
              ...discontinuityHeaderAliases.structureDepth,
              ...discontinuityHeaderAliases.alphaDip,
              ...discontinuityHeaderAliases.holeId,
            ]) >= 0;
    });
    if (labelRow >= 0) return { matrix, labelRow };
  }
  throw new Error(
    `Could not find the ${section === "rock" ? "Rock mass classification" : "Discontinuity data"} header row in any worksheet`
  );
}

function normalizeRoughnessValue(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  const codeMatch = normalized.match(/\b(pp|ps|pr|up|us|ur|sp|ss|si)\b/);
  const byCode = roughnessOptions.find(
    option => roughnessCodes[option] === codeMatch?.[1]?.toUpperCase()
  );
  if (byCode) return byCode;
  return (
    roughnessOptions.find(option => option.toLowerCase() === normalized) ??
    value.trim()
  );
}

function valueFor(
  row: Row,
  key: string,
  convention: CoreConvention = defaultCoreConvention
) {
  if (key === "holeId" || key === "holeDip" || key === "holeAzimuth")
    return row[key] ?? "";
  if (key === "rqdPercent") {
    const percent = calculateRqdPercentage(row.rqd, row.recovery);
    return percent === null ? "" : String(percent);
  }
  if (key === "jointSpacing")
    return calculateJointSpacing(row.from, row.to, row.fractureCount);
  if (key === "jrc")
    return getRoughnessProfile(row.microRoughness)?.jrc.toFixed(1) ?? "";
  if (key === "roughnessState")
    return getRoughnessProfile(row.microRoughness)?.state ?? "";
  if (key === "rmr")
    return calculateLoggingRmr({
      ...row,
      jointSpacing: calculateJointSpacing(row.from, row.to, row.fractureCount),
      roughness: row.microRoughness,
    });
  if (key === "dip" || key === "dipDirection") {
    return alphaBetaToTrueOrientation(
      row.alphaDip ?? "",
      row.betaDipDir ?? "",
      row.holeDip ?? "",
      row.holeAzimuth ?? "",
      convention
    )[key];
  }
  return row[key] ?? "";
}

// Statistics consumes exactly the same values as the Rock mass classification cells.
function statisticsRow(row: Row): Row {
  return {
    ...row,
    ucs: valueFor(row, "ucs"),
    rqdPercent: valueFor(row, "rqdPercent"),
    jointSpacing: valueFor(row, "jointSpacing"),
    jrc: valueFor(row, "jrc"),
    microRoughness: valueFor(row, "microRoughness"),
    waterCondition: valueFor(row, "waterCondition"),
  };
}

const strictAnglePattern = /^[+-]?\d+(?:\.\d+)?\s*°?$/;
function validateAngleText(
  value: string,
  label: string,
  min: number,
  max: number
) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!strictAnglePattern.test(trimmed))
    return `${label} must be a number between ${min}° and ${max}°.`;
  const numeric = Number.parseFloat(trimmed.replace("°", "").trim());
  if (!Number.isFinite(numeric) || numeric < min || numeric > max)
    return `${label} must be between ${min}° and ${max}°.`;
  return null;
}

function orientationErrors(rows: Row[]) {
  const errors: string[] = [];
  rows.forEach((row, index) => {
    const holeDipText = row.holeDip ?? "";
    const holeAzimuthText = row.holeAzimuth ?? "";
    const holeDipError = validateAngleText(
      holeDipText,
      `Interval ${index + 1} Hole Dip`,
      0,
      90
    );
    const azimuthError = validateAngleText(
      holeAzimuthText,
      `Interval ${index + 1} Hole Azimuth`,
      0,
      360
    );
    if (holeDipError) errors.push(holeDipError);
    if (azimuthError) errors.push(azimuthError);
    const alphaText = row.alphaDip ?? "";
    const betaText = row.betaDipDir ?? "";
    const hasAlpha = alphaText.trim().length > 0;
    const hasBeta = betaText.trim().length > 0;
    const hasHoleOrientation =
      holeDipText.trim().length > 0 || holeAzimuthText.trim().length > 0;
    if (!hasAlpha && !hasBeta && !hasHoleOrientation) return;
    if (!holeDipText.trim())
      errors.push(
        `Interval ${index + 1}: Hole Dip is required for each interval.`
      );
    if (!holeAzimuthText.trim())
      errors.push(
        `Interval ${index + 1}: Hole Azimuth is required for each interval.`
      );
    if (!hasAlpha)
      errors.push(
        `Interval ${index + 1}: Alpha / Dip is required when Beta / Dip Dir. is entered.`
      );
    if (!hasBeta)
      errors.push(
        `Interval ${index + 1}: Beta / Dip Dir. is required when Alpha / Dip is entered.`
      );
    const alphaError = validateAngleText(
      alphaText,
      `Interval ${index + 1} Alpha / Dip`,
      0,
      90
    );
    const betaError = validateAngleText(
      betaText,
      `Interval ${index + 1} Beta / Dip Dir.`,
      0,
      360
    );
    if (alphaError) errors.push(alphaError);
    if (betaError) errors.push(betaError);
  });
  return Array.from(new Set(errors));
}

export default function LoggingData() {
  const rockMassFileRef = useRef<HTMLInputElement>(null);
  const discontinuityFileRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("rock");
  const [metadata, setMetadata] = useState<Metadata>(emptyMetadata);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [comments, setComments] = useState("");
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null);
  const [showRmrAlertsOnly, setShowRmrAlertsOnly] = useState(false);
  const [coreConvention, setCoreConvention] = useState<CoreConvention>(
    defaultCoreConvention
  );
  const [holeIdSearch, setHoleIdSearch] = useState("");
  const [fillDrag, setFillDrag] = useState<{
    key: string;
    value: string;
    startRow: number;
  } | null>(null);
  const rowsHistory = useRef<Row[][]>([]);
  const logs = trpc.logging.list.useQuery();
  const utils = trpc.useUtils();
  const save = trpc.logging.save.useMutation({
    onSuccess: result => {
      toast.success("Logging workbook saved");
      setSelectedLogId(Number(result.id));
      utils.logging.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const remove = trpc.logging.delete.useMutation({
    onSuccess: () => {
      toast.success("Logging workbook deleted");
      setSelectedLogId(null);
      setMetadata(emptyMetadata());
      setRows([emptyRow()]);
      setComments("");
      utils.logging.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const validationErrors = orientationErrors(rows);
  const alertRowCount = rows.filter(row =>
    ["Poor", "Very poor"].includes(
      getRmrQuality(valueFor(row, "rmr"))?.label ?? ""
    )
  ).length;
  const normalizedHoleIdSearch = holeIdSearch.trim().toLowerCase();
  const holeIdRows = rows
    .map((row, index) => ({ row, index }))
    .filter(
      ({ row }) =>
        !normalizedHoleIdSearch ||
        (row.holeId ?? "").toLowerCase().includes(normalizedHoleIdSearch)
    );
  const displayedRows = holeIdRows.filter(
    ({ row }) =>
      !showRmrAlertsOnly ||
      ["Poor", "Very poor"].includes(
        getRmrQuality(valueFor(row, "rmr"))?.label ?? ""
      )
  );

  const updateRow = (index: number, key: string, value: string) =>
    setRows(current =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      )
    );
  const commitRows = (updater: (current: Row[]) => Row[]) =>
    setRows(current => {
      rowsHistory.current.push(current.map(row => ({ ...row })));
      return updater(current);
    });
  const undoRows = () =>
    setRows(current =>
      rowsHistory.current.length
        ? (rowsHistory.current.pop() ?? current)
        : current
    );
  const handleUndoShortcut = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z")
      return;
    const target = event.target as HTMLElement;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    )
      return;
    event.preventDefault();
    undoRows();
  };
  const copyOrientationToAll = () => {
    const source = rows.find(
      row =>
        String(row.holeId ?? "").trim() &&
        String(row.holeDip ?? "").trim() &&
        String(row.holeAzimuth ?? "").trim()
    );
    if (!source)
      return toast.error(
        "Complete Hole ID, Hole Dip and Hole Azimuth in one interval first"
      );
    const sourceErrors = [
      validateAngleText(source.holeDip ?? "", "Hole Dip", 0, 90),
      validateAngleText(source.holeAzimuth ?? "", "Hole Azimuth", 0, 360),
    ].filter(Boolean) as string[];
    if (sourceErrors.length) return toast.error(sourceErrors[0]);
    commitRows(current =>
      current.map(row => ({
        ...row,
        holeId: source.holeId,
        holeDip: source.holeDip,
        holeAzimuth: source.holeAzimuth,
      }))
    );
    toast.success(
      `Copied hole orientation to ${rows.length} interval${rows.length === 1 ? "" : "s"}`
    );
  };

  const importSectionWorkbook = async (
    file: File,
    section: "rock" | "discontinuity"
  ) => {
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), {
        type: "array",
        cellDates: true,
      });
      const nextMetadata = emptyMetadata();
      const sectionColumns =
        section === "rock" ? rockMassColumns : discontinuityColumns;
      const { matrix, labelRow } = findSectionMatrix(
        workbook,
        section,
        sectionColumns
      );
      const metadataRows = matrix.slice(0, 4);
      const lookup: Record<string, string> = {
        projectName: "project name",
        projectNo: "project no",
        deposit: "deposit",
        holeNo: "hole no",
        easting: "easting",
        northing: "northing",
        rl: "r.l.",
        dip: "dip",
        azimuth: "azimuth",
        preCollarDepth: "pre collar depth",
        pqDepth: "pq depth",
        hqDepth: "hq depth",
        loggedBy: "logged by",
        dateLogged: "date logged",
        drillStartDate: "drill start date",
        completionDate: "completion date",
        drillingCompany: "drilling company",
        oriMethod: "ori method",
        rigNo: "rig no.",
        oriLinePosition: "ori line position",
      };
      for (const [key, label] of Object.entries(lookup))
        nextMetadata[key] =
          metadataRows.map(row => findValue(row, label)).find(Boolean) ?? "";
      const start = labelRow + 1;
      const header = matrix[labelRow] ?? [];
      const headerIndexes: Record<string, number> = {};
      [...sectionColumns].forEach(([key, label]) => {
        const index =
          key === "rqd"
            ? findRqdHeaderIndex(header, "length")
            : key === "rqdPercent"
              ? findRqdHeaderIndex(header, "percent")
            : findHeaderIndex(
              header,
              key === "microRoughness"
                ? [label, key, "Roughness"]
                : section === "discontinuity"
                  ? [
                      ...(discontinuityHeaderAliases[key] ?? []),
                      label,
                      key,
                    ]
                  : [label, key]
            );
        if (index >= 0) headerIndexes[key] = index;
      });
      const imported = matrix
        .slice(start)
        .map(source => {
          const row = emptyRow();
          sectionColumns.forEach(([key]) => {
            const sourceIndex = headerIndexes[key];
            if (sourceIndex !== undefined)
              row[key] =
                key === "microRoughness"
                  ? normalizeRoughnessValue(
                      stringify(source[sourceIndex] ?? "")
                    )
                  : stringify(source[sourceIndex] ?? "");
          });
          if (section === "rock") {
            rockSourceColumns.forEach(([key]) => {
              if (!row[key])
                row[key] = stringify(source[headerIndexes[key] ?? -1] ?? "");
            });
          }
          row.holeId = row.holeId || nextMetadata.holeNo;
          row.holeDip = row.holeDip || (nextMetadata.dip ?? "");
          row.holeAzimuth = row.holeAzimuth || (nextMetadata.azimuth ?? "");
          return row;
        })
        .filter(row => Object.values(row).some(value => value.trim()));
      const importedErrors =
        section === "discontinuity" ? orientationErrors(imported) : [];
      setMetadata(current => (section === "rock" ? nextMetadata : current));
      commitRows(current => {
        const merged = current.slice(
          0,
          Math.max(current.length, imported.length)
        );
        while (merged.length < imported.length) merged.push(emptyRow());
        const keysToMerge = sectionColumns.map(([key]) => key);
        return merged.map((row, index) => {
          const incoming = imported[index];
          if (!incoming) return row;
          return keysToMerge.reduce(
            (mergedRow, key) => ({ ...mergedRow, [key]: incoming[key] ?? "" }),
            row
          );
        });
      });
      setSelectedLogId(null);
      setActiveTab(section);
      toast.success(
        `Imported ${imported.length} ${section === "rock" ? "rock mass classification" : "discontinuity data"} interval${imported.length === 1 ? "" : "s"}`
      );
      if (importedErrors.length)
        toast.warning(
          `${importedErrors.length} orientation issue${importedErrors.length === 1 ? "" : "s"} remain${importedErrors.length === 1 ? "s" : ""}. Complete the missing values before saving.`
        );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to read workbook"
      );
    }
  };

  const saveWorkbook = () => {
    if (validationErrors.length) return toast.error(validationErrors[0]);
    const rowHoleId =
      rows.find(row => String(row.holeId ?? "").trim())?.holeId ?? "";
    const validRows = rows
      .filter(row => Object.values(row).some(value => value.trim()))
      .map(row => ({
        ...row,
        rqdPercent: valueFor(row, "rqdPercent"),
        dip: valueFor(row, "dip", coreConvention),
        dipDirection: valueFor(row, "dipDirection", coreConvention),
      }));
    if (!validRows.length)
      return toast.error("Add at least one logging interval");
    const holeId = metadata.holeNo.trim() || String(rowHoleId).trim();
    if (!holeId)
      return toast.error(
        "Enter a Hole No or Hole ID before saving logging data"
      );
    save.mutate({
      holeId,
      metadata,
      rows: validRows,
      comments: comments || undefined,
    });
  };

  const exportWorkbook = () => {
    if (validationErrors.length)
      toast.warning(
        "The workbook will be exported. Complete Alpha/Beta and hole orientation values are still required before saving."
      );
    const headerGroups = Array<string>(39).fill("");
    headerGroups[0] = "Hole ID";
    headerGroups[1] = "Depth";
    headerGroups[4] = "Rock Type";
    headerGroups[9] = "Rock Mass Data";
    headerGroups[18] = "Soil Data";
    headerGroups[21] = "Discontinuity Data";
    const headerLabels = Array<string>(39).fill("");
    sourceColumns.forEach(([key, label], index) => {
      headerLabels[workbookColumnIndexes[index]] = label;
    });
    derivedColumns.forEach(([key, label], index) => {
      headerLabels[exportColumnIndexes[sourceColumns.length + index]] = label;
    });
    const topRows = [
      [
        "",
        "",
        "",
        "",
        "PROJECT NAME:",
        "",
        metadata.projectName,
        "",
        "",
        "EASTING:",
        "",
        metadata.easting,
        "",
        "PRE COLLAR DEPTH:",
        metadata.preCollarDepth,
        "",
        "",
        "",
        "",
        "LOGGED BY:",
        metadata.loggedBy,
        "",
        "",
        "",
        "",
        "DRILL START DATE:",
        metadata.drillStartDate,
      ],
      [
        "",
        "",
        "",
        "",
        "PROJECT No:",
        "",
        metadata.projectNo,
        "",
        "",
        "NORTHING:",
        "",
        metadata.northing,
        "",
        "PQ DEPTH:",
        metadata.pqDepth,
        "",
        "",
        "",
        "",
        "DATE LOGGED:",
        metadata.dateLogged,
        "",
        "",
        "",
        "",
        "COMPLETION DATE:",
        metadata.completionDate,
      ],
      [
        "",
        "",
        "",
        "",
        "DEPOSIT:",
        "",
        metadata.deposit,
        "",
        "",
        "R.L.:",
        "",
        metadata.rl,
        "",
        "HQ DEPTH:",
        metadata.hqDepth,
        "",
        "",
        "",
        "",
        "DRILLING COMPANY:",
        metadata.drillingCompany,
        "",
        "",
        "",
        "",
        "ORI METHOD:",
        metadata.oriMethod,
      ],
      [
        "",
        "",
        "",
        "",
        "HOLE No:",
        "",
        metadata.holeNo,
        "",
        "",
        "DIP:",
        "",
        metadata.dip,
        "",
        "AZIMUTH:",
        metadata.azimuth,
        "",
        "",
        "",
        "",
        "RIG No.:",
        metadata.rigNo,
        "",
        "",
        "",
        "",
        "ORI LINE POSITION:",
        metadata.oriLinePosition,
      ],
      [],
      headerGroups,
      headerLabels,
      ...rows
        .filter(row => Object.values(row).some(value => value.trim()))
        .map(row => {
          const output = Array<string | number>(39).fill("");
          output[0] = row.holeId || metadata.holeNo;
          sourceColumns.forEach(([key], index) => {
            output[workbookColumnIndexes[index]] =
              key === "rqdPercent"
                ? (calculateRqdPercentage(row.rqd, row.recovery) ?? "")
                : (row[key] ?? "");
          });
          derivedColumns.forEach(([key], index) => {
            output[exportColumnIndexes[sourceColumns.length + index]] =
              valueFor(row, key, coreConvention);
          });
          return output;
        }),
      [],
      ["Comments", comments],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(topRows);
    sheet["!cols"] = [
      { wch: 16 },
      ...Array.from({ length: 32 }, () => ({ wch: 18 })),
    ];
    const percentColumn =
      workbookColumnIndexes[
        sourceColumns.findIndex(([key]) => key === "rqdPercent")
      ];
    topRows.forEach((_, index) => {
      if (index < 7) return;
      const cell =
        sheet[XLSX.utils.encode_cell({ r: index, c: percentColumn })];
      if (cell?.t === "n") cell.z = '0.0"%"';
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
    downloadWorkbook(
      workbook,
      `${csvSafeFileName(metadata.holeNo)}_HOLEID_Logging.xlsx`
    );
    toast.success("Logging workbook exported");
  };

  const loadLog = (log: NonNullable<typeof logs.data>[number]) => {
    setSelectedLogId(log.id);
    setMetadata(log.metadata as Metadata);
    setRows((log.rows as Row[]).length ? (log.rows as Row[]) : [emptyRow()]);
    setComments(log.comments ?? "");
  };

  const pasteGrid = (
    startRow: number,
    startKey: string,
    tableColumns: readonly Column[],
    text: string
  ) => {
    const matrix = text
      .replace(/\r/g, "")
      .split("\n")
      .filter(line => line.length > 0)
      .map(line => line.split("\t"));
    const startColumn = tableColumns.findIndex(([key]) => key === startKey);
    if (startColumn < 0 || !matrix.length) return;
    commitRows(current => {
      const next = [...current];
      while (next.length < startRow + matrix.length) next.push(emptyRow());
      matrix.forEach((values, rowOffset) =>
        values.forEach((value, columnOffset) => {
          const column = tableColumns[startColumn + columnOffset];
          if (
            column &&
            ![
              "rqdPercent",
              "dip",
              "dipDirection",
              "jointSpacing",
              "jrc",
              "roughnessState",
              "rmr",
            ].includes(column[0])
          )
            next[startRow + rowOffset] = {
              ...next[startRow + rowOffset],
              [column[0]]: value,
            };
        })
      );
      return next;
    });
  };

  const fillDown = (startRow: number, key: string, value: string) => {
    if (key === "rqdPercent") return;
    if (!value.trim()) return;
    commitRows(current =>
      current.map((row, index) =>
        index >= startRow ? { ...row, [key]: value } : row
      )
    );
  };

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    rowIndex: number,
    key: string,
    value: string
  ) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const shortcut = event.key.toLowerCase();
    if (shortcut === "d") {
      event.preventDefault();
      fillDown(rowIndex, key, value);
    } else if (
      shortcut === "c" &&
      event.currentTarget instanceof HTMLInputElement &&
      event.currentTarget.selectionStart === event.currentTarget.selectionEnd
    ) {
      event.preventDefault();
      void navigator.clipboard?.writeText(value);
    }
  };

  const renderIntervalTable = (
    tableColumns: readonly Column[],
    visibleRows = displayedRows
  ) => (
    <PersistentHorizontalScroll
      label={
        tableColumns === rockMassColumns
          ? "Rock mass classification"
          : "Discontinuity data"
      }
      onMouseUp={() => setFillDrag(null)}
      onMouseLeave={() => setFillDrag(null)}
    >
      <table
        className="text-xs font-mono min-w-[1200px] w-full"
        aria-label={
          tableColumns === rockMassColumns
            ? "Rock mass classification table"
            : "Discontinuity data table"
        }
      >
        <thead className="bg-secondary sticky top-0 z-20 shadow-[0_2px_0_rgba(15,23,42,0.2)]">
          <tr>
            {tableColumns.map(([key, label]) => (
              <th
                key={label}
                className={`text-left px-2 py-2 border-b border-foreground whitespace-nowrap bg-secondary ${key === "holeId" ? "sticky left-0 z-30 shadow-[2px_0_0_rgba(15,23,42,0.2)]" : ""}`}
              >
                {label}
              </th>
            ))}
            <th className="px-2 border-b border-foreground bg-secondary" />
          </tr>
        </thead>
        <tbody>
          {visibleRows.map(({ row, index }) => {
            const rmrQuality =
              tableColumns === rockMassColumns
                ? getRmrQuality(valueFor(row, "rmr"))
                : null;
            return (
              <tr
                key={index}
                className={`border-b border-border align-top ${rmrQuality?.rowClass ?? ""}`}
              >
                {tableColumns.map(([key]) => {
                  const fieldError =
                    key === "rqdPercent" &&
                    Boolean(row.rqd?.trim() || row.recovery?.trim()) &&
                    calculateRqdPercentage(row.rqd, row.recovery) === null
                      ? "RQD (%) requires valid lengths in metres: Recovery > 0 and 0 ≤ RQD ≤ Recovery."
                      : key === "holeDip"
                        ? validateAngleText(
                            row.holeDip ?? "",
                            `Interval ${index + 1} Hole Dip`,
                            0,
                            90
                          )
                        : key === "holeAzimuth"
                          ? validateAngleText(
                              row.holeAzimuth ?? "",
                              `Interval ${index + 1} Hole Azimuth`,
                              0,
                              360
                            )
                            : key === "alphaDip"
                            ? validateAngleText(
                                row.alphaDip ?? "",
                                `Interval ${index + 1} Alpha / Dip`,
                                0,
                                90
                              )
                            : key === "betaDipDir"
                              ? validateAngleText(
                                  row.betaDipDir ?? "",
                                  `Interval ${index + 1} Beta / Dip Dir.`,
                                  0,
                                  360
                                )
                              : null;
                  const calculated = [
                    "rqdPercent",
                    "dip",
                    "dipDirection",
                    "jointSpacing",
                    "jrc",
                    "roughnessState",
                    "rmr",
                  ].includes(key);
                  const fieldValue = valueFor(row, key, coreConvention);
                  const handlePaste = (event: ClipboardEvent) => {
                    event.preventDefault();
                    pasteGrid(
                      index,
                      key,
                      tableColumns,
                      event.clipboardData.getData("text/plain")
                    );
                  };
                  const handleKeyDown = (
                    event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>
                  ) => handleCellKeyDown(event, index, key, fieldValue);
                  const handleCellEnter = () => {
                    if (fillDrag?.key === key && index >= fillDrag.startRow)
                      updateRow(index, key, fillDrag.value);
                  };
                  return (
                    <td
                      key={key}
                      className={`p-1 relative group ${fillDrag?.key === key ? "bg-primary/10" : ""} ${key === "holeId" ? "sticky left-0 z-10 bg-background shadow-[2px_0_0_rgba(15,23,42,0.12)]" : ""}`}
                      onMouseEnter={handleCellEnter}
                      data-field={key}
                    >
                      {key === "microRoughness" ? (
                        <select
                          className="rounded-none border border-border min-w-44 h-8 text-xs bg-background px-2"
                          value={fieldValue}
                          onChange={event =>
                            updateRow(index, key, event.target.value)
                          }
                          onPaste={handlePaste}
                          onKeyDown={handleKeyDown}
                          aria-label={`Interval ${index + 1} roughness`}
                        >
                          <option value="">Select roughness</option>
                          {roughnessOptions.map(option => (
                            <option key={option} value={option}>
                              {roughnessCodes[option]} — {option}
                            </option>
                          ))}
                        </select>
                      ) : key === "waterCondition" ? (
                        <select
                          className="rounded-none border border-border min-w-44 h-8 text-xs bg-background px-2"
                          value={fieldValue}
                          onChange={event =>
                            updateRow(index, key, event.target.value)
                          }
                          onPaste={handlePaste}
                          onKeyDown={handleKeyDown}
                          aria-label={`Interval ${index + 1} water condition`}
                        >
                          <option value="">Select water condition</option>
                          <option value="Dry">Dry (+15 RMR)</option>
                          <option value="Wet">Wet (+0 RMR)</option>
                          {Array.from({ length: 16 }, (_, value) => (
                            <option key={value} value={String(value)}>
                              Legacy numeric: {value}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          className={`rounded-none border border-border min-w-24 h-8 text-xs ${calculated ? "bg-muted" : ""} ${key === "rmr" && rmrQuality ? rmrQuality.cellClass : ""} ${fieldError ? "border-destructive ring-1 ring-destructive" : ""}`}
                          value={
                            key === "rqdPercent" && fieldValue !== ""
                              ? `${Number(fieldValue).toFixed(1)}%`
                              : fieldValue
                          }
                          readOnly={calculated}
                          placeholder={
                            key === "rqdPercent" ? "Calculated (%)" : undefined
                          }
                          title={
                            fieldError ??
                            (key === "rqdPercent"
                              ? "RQD (%) = RQD (>100 mm) length / Recovery length × 100"
                              : undefined)
                          }
                          aria-label={
                            key === "rqdPercent"
                              ? `Interval ${index + 1} RQD (%)`
                              : undefined
                          }
                          onChange={event =>
                            updateRow(index, key, event.target.value)
                          }
                          onPaste={handlePaste}
                          onKeyDown={handleKeyDown}
                          aria-invalid={Boolean(fieldError)}
                        />
                      )}
                      {!calculated && (
                        <button
                          type="button"
                          className="absolute right-0 bottom-0 hidden group-hover:block bg-primary text-primary-foreground text-[9px] leading-none px-1 py-0.5 cursor-crosshair"
                          onMouseDown={event => {
                            event.preventDefault();
                            rowsHistory.current.push(
                              rows.map(currentRow => ({ ...currentRow }))
                            );
                            setFillDrag({
                              key,
                              value: fieldValue,
                              startRow: index,
                            });
                          }}
                          title="Drag down in this column and release to stop"
                          aria-label={`Drag ${key} down to fill`}
                        >
                          ↓
                        </button>
                      )}
                    </td>
                  );
                })}
                <td className="p-2">
                  <button
                    type="button"
                    className="text-destructive"
                    onClick={() =>
                      commitRows(current =>
                        current.length > 1
                          ? current.filter((_, rowIndex) => rowIndex !== index)
                          : [emptyRow()]
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </PersistentHorizontalScroll>
  );

  const renderHoleIdSearch = () => (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={holeIdSearch}
        onChange={event => setHoleIdSearch(event.target.value)}
        placeholder="Search Hole ID..."
        aria-label="Search by Hole ID"
        className="h-9 w-52 rounded-none border-foreground pl-8 pr-8 text-xs"
      />
      {holeIdSearch && (
        <button
          type="button"
          aria-label="Clear Hole ID search"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          onClick={() => setHoleIdSearch("")}
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
  const renderSpreadsheetHelp = () => (
    <p className="text-[10px] text-muted-foreground font-mono mb-2">
      Excel-style editing: Ctrl+C copies a cell, Ctrl+V replaces the active cell
      or pastes a table range, Ctrl+D fills down, and Ctrl+Z undoes the last
      table operation. Drag the ↓ handle in one column only, then release where
      you want the fill to stop.
    </p>
  );

  return (
    <div onKeyDown={handleUndoShortcut}>
      <ModuleHeader
        index="06.02"
        title="Logging Data"
        module="Logging Data"
        description="Log rock mass, soil and discontinuity data by depth interval using the supplied HOLEID workbook structure."
      />
      <div className="flex flex-wrap gap-2 mb-6">
        <input
          ref={rockMassFileRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) void importSectionWorkbook(file, "rock");
            event.currentTarget.value = "";
          }}
        />
        <input
          ref={discontinuityFileRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) void importSectionWorkbook(file, "discontinuity");
            event.currentTarget.value = "";
          }}
        />
        <Button
          variant="outline"
          className="rounded-none border-foreground"
          onClick={exportWorkbook}
        >
          <Download className="h-4 w-4 mr-2" /> Export Excel
        </Button>
        <Button
          className="rounded-none"
          disabled={save.isPending}
          onClick={saveWorkbook}
        >
          {save.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}{" "}
          Save logging data
        </Button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={value => {
          setActiveTab(value);
          setFillDrag(null);
        }}
        className="gap-0"
      >
        <TabsList
          aria-label="Logging Data sections"
          className="grid h-auto w-full grid-cols-1 rounded-none border border-foreground bg-background p-0 sm:grid-cols-3"
        >
          <TabsTrigger
            value="rock"
            className="h-auto rounded-none px-4 py-3 whitespace-normal data-[state=active]:bg-foreground data-[state=active]:text-background"
          >
            Rock mass classification
          </TabsTrigger>
          <TabsTrigger
            value="discontinuity"
            className="h-auto rounded-none px-4 py-3 whitespace-normal data-[state=active]:bg-foreground data-[state=active]:text-background"
          >
            Discontinuity data
          </TabsTrigger>
          <TabsTrigger
            value="statistics"
            className="h-auto rounded-none px-4 py-3 whitespace-normal data-[state=active]:bg-foreground data-[state=active]:text-background"
          >
            <BarChart3 className="mr-1 h-4 w-4" />
            Statistics
          </TabsTrigger>
        </TabsList>
        <p className="mt-2 text-xs text-muted-foreground">
          One section at a time. Switching tabs keeps your current workbook and
          unsaved edits.
        </p>

        <TabsContent value="rock" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <SectionLabel>Rock mass classification</SectionLabel>
            <div className="flex flex-wrap items-center gap-2">
              {renderHoleIdSearch()}
              <Button
                variant="outline"
                className="rounded-none border-foreground"
                onClick={() => rockMassFileRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Import Rock mass Excel
              </Button>
              <Button
                variant={showRmrAlertsOnly ? "default" : "outline"}
                className="rounded-none border-foreground"
                onClick={() => setShowRmrAlertsOnly(current => !current)}
              >
                {showRmrAlertsOnly ? "Show all intervals" : "RMR alerts only"}
                {alertRowCount > 0 ? ` (${alertRowCount})` : ""}
              </Button>
              <Button
                variant="outline"
                className="rounded-none border-foreground"
                onClick={() => commitRows(current => [...current, emptyRow()])}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add interval
              </Button>
            </div>
          </div>
          {renderSpreadsheetHelp()}
          <p className="mb-2 text-xs text-muted-foreground">
            RQD (%) = RQD (&gt;100 mm) length ÷ Recovery length × 100. Enter
            both lengths in metres; the percentage is calculated automatically.
            Recovery must be positive and RQD cannot exceed Recovery.
          </p>
          {renderIntervalTable(rockMassColumns)}
          <div
            className="flex flex-wrap items-center gap-2 mt-3 text-[10px] font-mono uppercase tracking-wider"
            aria-label="RMR quality legend"
          >
            <span className="font-semibold mr-1">RMR quality alert:</span>
            <span className="px-2 py-1 bg-emerald-100 text-emerald-950 border border-emerald-500">
              81–100 Very good
            </span>
            <span className="px-2 py-1 bg-green-100 text-green-950 border border-green-500">
              61–80 Good
            </span>
            <span className="px-2 py-1 bg-amber-100 text-amber-950 border border-amber-500">
              41–60 Fair
            </span>
            <span className="px-2 py-1 bg-orange-200 text-orange-950 border border-orange-600">
              21–40 Poor
            </span>
            <span className="px-2 py-1 bg-red-200 text-red-950 border border-red-700 font-bold">
              0–20 Very poor
            </span>
          </div>
        </TabsContent>

        <TabsContent value="discontinuity" className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <SectionLabel>Discontinuity data</SectionLabel>
            <div className="flex flex-wrap items-center gap-2">
              {renderHoleIdSearch()}
              <Button
                variant="outline"
                className="rounded-none border-foreground"
                onClick={() => discontinuityFileRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Import Discontinuity Excel
              </Button>
              <Button
                variant="outline"
                className="rounded-none border-foreground"
                onClick={copyOrientationToAll}
              >
                Copy hole orientation to all rows
              </Button>
              <Button
                variant="outline"
                className="rounded-none border-foreground"
                onClick={() => commitRows(current => [...current, emptyRow()])}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add discontinuity
              </Button>
            </div>
          </div>
          {renderSpreadsheetHelp()}
          <p className="mb-2 text-xs text-muted-foreground">
            Enter Hole ID, Hole Dip, Hole Azimuth and Alpha/Beta measurements to
            calculate Dip and Dip Direction. The rock-mass RMR alert filter
            does not hide discontinuity records.
          </p>
          <p className="mb-2 text-[11px] text-muted-foreground">
            Alpha/Beta conversion assumes Hole Dip is measured downward from
            horizontal, Hole Azimuth is clockwise from North, and Beta is
            measured clockwise looking down-hole from the orientation mark.
            Select the reference-line position and measured core end used by
            the reference workbook; files without these columns default to B/B.
          </p>
          <div className="mb-3 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label className="swiss-label text-[10px]">
                Borehole reference line
              </Label>
              <Select
                value={coreConvention.lineReference}
                onValueChange={value =>
                  setCoreConvention(current => ({
                    ...current,
                    lineReference: value as "B" | "T",
                  }))
                }
              >
                <SelectTrigger className="mt-1 rounded-none border-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="B">Line on Bottom (B)</SelectItem>
                  <SelectItem value="T">Line on Top (T)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="swiss-label text-[10px]">
                Measured core end
              </Label>
              <Select
                value={coreConvention.measuredCoreEnd}
                onValueChange={value =>
                  setCoreConvention(current => ({
                    ...current,
                    measuredCoreEnd: value as "B" | "T",
                  }))
                }
              >
                <SelectTrigger className="mt-1 rounded-none border-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="B">Bottom of Top core (B)</SelectItem>
                  <SelectItem value="T">Top of Bottom core (T)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {renderIntervalTable(discontinuityColumns, holeIdRows)}
        </TabsContent>

        <TabsContent
          value="statistics"
          forceMount
          className="mt-0 data-[state=inactive]:hidden"
        >
          <LoggingStatistics
            rows={rows.map(statisticsRow)}
            visibleRows={displayedRows.map(({ row }) => statisticsRow(row))}
            hasFilters={Boolean(normalizedHoleIdSearch || showRmrAlertsOnly)}
            fileName={metadata.holeNo || metadata.projectName || "OPGeotech"}
          />
        </TabsContent>
      </Tabs>

      {validationErrors.length > 0 && (
        <div className="mt-3 border border-destructive bg-destructive/5 p-3 text-xs text-destructive font-mono">
          <strong>Orientation validation:</strong>{" "}
          {validationErrors.slice(0, 3).join(" ")}
          {validationErrors.length > 3
            ? ` (+${validationErrors.length - 3} more)`
            : ""}
          {activeTab !== "discontinuity" && (
            <Button
              variant="outline"
              size="sm"
              className="ml-2 mt-2 rounded-none border-destructive"
              onClick={() => setActiveTab("discontinuity")}
            >
              Open Discontinuity data
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <div className="lg:col-span-2">
          <Label className="swiss-label text-[10px]">
            Comments / sample selection information
          </Label>
          <Textarea
            className="rounded-none border-foreground mt-1 min-h-24"
            value={comments}
            onChange={event => setComments(event.target.value)}
          />
        </div>
        <div>
          <SectionLabel>Saved logging files</SectionLabel>
          <div className="border border-foreground mt-2 divide-y divide-border max-h-40 overflow-y-auto">
            {(logs.data ?? []).map(log => (
              <div
                key={log.id}
                className={`p-2 flex items-center justify-between text-xs ${selectedLogId === log.id ? "bg-primary/10" : ""}`}
              >
                <button
                  type="button"
                  className="text-left font-mono"
                  onClick={() => loadLog(log)}
                >
                  {log.holeId}
                  <span className="block text-muted-foreground">
                    {Array.isArray(log.rows) ? log.rows.length : 0} intervals
                  </span>
                </button>
                <button
                  type="button"
                  className="text-destructive"
                  onClick={() => remove.mutate({ id: log.id })}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {!(logs.data ?? []).length && (
              <p className="p-3 text-xs text-muted-foreground">
                No saved logging files yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
