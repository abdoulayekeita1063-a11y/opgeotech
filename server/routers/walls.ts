import { z } from "zod";
import * as db from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { createProjectSignedUrl, uploadWallDocument } from "../supabaseStorage";

const jsonField = z.record(z.string(), z.unknown()).optional();
const hazardMapSignatoryRole = z.enum([
  "Mining Manager",
  "Chief Engineer",
  "Chief Geologist",
  "Chief Surveyor",
  "Geotechnical Superintendent",
  "Senior Pit Superintendent",
]);
const wallFields = {
  name: z.string().min(1).max(255), pit: z.string().max(128).optional(), phase: z.string().max(128).optional(), sector: z.string().max(128).optional(), startBench: z.string().max(64).optional(), endBench: z.string().max(64).optional(), status: z.enum(["Active", "Monitoring", "Remediated", "Closed"]).optional(), riskLevel: z.enum(["Low", "Moderate", "High", "Critical"]).optional(), description: z.string().max(10000).optional(), geometryJson: jsonField, rockMassJson: jsonField, structuresJson: jsonField, strengthJson: jsonField, stabilityJson: jsonField, monitoringJson: jsonField, waterJson: jsonField, blastingJson: jsonField, inspectionJson: jsonField, riskScore: z.number().min(0).max(100).optional(),
};
const completeness = (input: Record<string, unknown>) => {
  const fields = ["pit", "phase", "sector", "startBench", "endBench", "geometryJson", "rockMassJson", "structuresJson", "strengthJson", "stabilityJson", "monitoringJson", "waterJson", "blastingJson", "inspectionJson"];
  return Math.round(fields.filter(key => { const v = input[key]; return v !== undefined && v !== null && v !== "" && (!Array.isArray(v) || v.length > 0) && (!key.endsWith("Json") || Object.keys(v as object).length > 0); }).length / fields.length * 100);
};

export const wallDatabaseRouter = router({
  list: protectedProcedure.query(({ ctx }) => db.listGeotechnicalWalls(ctx.user.id)),
  get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const wall = await db.getGeotechnicalWall(input.id, ctx.user.id);
    if (!wall) throw new Error("Wall not found");
    const [links, documents, history, linkedResults, signatures] = await Promise.all([
      db.listWallLinks(input.id, ctx.user.id),
      db.listWallDocuments(input.id, ctx.user.id),
      db.listWallHistory(input.id, ctx.user.id),
      db.listWallLinkedResults(input.id, ctx.user.id),
      db.listHazardMapSignatures(input.id, ctx.user.id),
    ]);
    const latestResults = {
      all: linkedResults,
      rmr: linkedResults.find(result => result.sourceType === "rock_classification" && result.system === "RMR") ?? null,
      smr: linkedResults.find(result => result.sourceType === "rock_classification" && result.system === "SMR") ?? null,
      q: linkedResults.find(result => result.sourceType === "rock_classification" && result.system === "Q") ?? null,
      gsi: linkedResults.find(result => result.sourceType === "rock_classification" && result.system === "GSI") ?? null,
      blast: linkedResults.find(result => result.sourceType === "blast_assessment") ?? null,
    };
    return { wall, links, documents, history, latestResults, signatures };
  }),
  create: protectedProcedure.input(z.object(wallFields)).mutation(async ({ ctx, input }) => {
    const data = { ...input, userId: ctx.user.id, status: input.status ?? "Active", riskLevel: input.riskLevel ?? "Low", completenessPct: completeness(input) } as const;
    const id = await db.insertGeotechnicalWall(data);
    await db.addWallHistory({ userId: ctx.user.id, wallId: id, versionNumber: 1, action: "created", changeSummary: "Initial wall register created", snapshotJson: data });
    return { id };
  }),
  update: protectedProcedure.input(z.object({ id: z.number().int().positive(), ...wallFields, changeSummary: z.string().max(500).optional() })).mutation(async ({ ctx, input }) => {
    const current = await db.getGeotechnicalWall(input.id, ctx.user.id); if (!current) throw new Error("Wall not found");
    const { id, changeSummary, ...values } = input; const next = { ...values, completenessPct: completeness(values) };
    const previousHistory = await db.listWallHistory(id, ctx.user.id);
    await db.updateGeotechnicalWall(id, ctx.user.id, next);
    await db.addWallHistory({ userId: ctx.user.id, wallId: id, versionNumber: previousHistory.length + 1, action: "updated", changeSummary: changeSummary ?? "Wall register updated", snapshotJson: { ...current, ...next } });
    return { success: true } as const;
  }),
  delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteGeotechnicalWall(input.id, ctx.user.id); return { success: true } as const; }),
  addLink: protectedProcedure.input(z.object({ wallId: z.number(), sourceType: z.string().max(64), sourceId: z.number(), label: z.string().max(255).optional() })).mutation(async ({ ctx, input }) => { const wall = await db.getGeotechnicalWall(input.wallId, ctx.user.id); if (!wall) throw new Error("Wall not found"); return { id: await db.addWallLink({ ...input, userId: ctx.user.id }) }; }),
  deleteLink: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ ctx, input }) => { await db.deleteWallLink(input.id, ctx.user.id); return { success: true } as const; }),
  signHazardMap: protectedProcedure.input(z.object({ wallId: z.number().int().positive(), role: hazardMapSignatoryRole, signerName: z.string().min(1).max(255), comment: z.string().max(2000).optional() })).mutation(async ({ ctx, input }) => {
    const wall = await db.getGeotechnicalWall(input.wallId, ctx.user.id); if (!wall) throw new Error("Wall not found");
    const id = await db.upsertHazardMapSignature({ ...input, userId: ctx.user.id, signedAt: new Date(), comment: input.comment ?? null });
    return { id };
  }),
  deleteHazardMapSignature: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteHazardMapSignature(input.id, ctx.user.id); return { success: true } as const; }),
  addDocument: protectedProcedure.input(z.object({ wallId: z.number(), name: z.string().min(1).max(255), category: z.string().max(64), fileUrl: z.string().url().optional(), fileKey: z.string().max(500).optional(), notes: z.string().max(2000).optional() })).mutation(async ({ ctx, input }) => { const wall = await db.getGeotechnicalWall(input.wallId, ctx.user.id); if (!wall) throw new Error("Wall not found"); return { id: await db.addWallDocument({ ...input, userId: ctx.user.id }) }; }),
  deleteDocument: protectedProcedure.input(z.object({ id: z.number() })).mutation(async ({ ctx, input }) => { await db.deleteWallDocument(input.id, ctx.user.id); return { success: true } as const; }),
  uploadDocument: protectedProcedure.input(z.object({ wallId: z.number().int().positive(), name: z.string().min(1).max(255), category: z.string().max(64), mimeType: z.string().max(160), dataBase64: z.string().min(1).max(28_000_000), notes: z.string().max(2000).optional() })).mutation(async ({ ctx, input }) => {
    const wall = await db.getGeotechnicalWall(input.wallId, ctx.user.id); if (!wall) throw new Error("Wall not found");
    const data = Buffer.from(input.dataBase64, "base64"); if (data.byteLength > 20 * 1024 * 1024) throw new Error("Wall documents must be 20 MB or smaller.");
    const uploaded = await uploadWallDocument({ userId: ctx.user.id, wallId: input.wallId, fileName: input.name, mimeType: input.mimeType, data });
    const documentId = await db.addWallDocument({ userId: ctx.user.id, wallId: input.wallId, name: input.name, category: input.category, fileKey: uploaded.path, notes: input.notes });
    return { id: documentId, path: uploaded.path, bucket: uploaded.bucket };
  }),
  documentUrl: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const document = await db.getWallDocument(input.id, ctx.user.id);
    if (!document?.fileKey) throw new Error("Document not found");
    return { url: await createProjectSignedUrl(document.fileKey) };
  }),
});
