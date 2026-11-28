import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  blastAssessments,
  complianceChecks,
  drillholes,
  drillholeLogs,
  dxfPlans,
  failureRecords,
  inspectionReports,
  InsertUser,
  kinematicAnalyses,
  monitoringRadarReadings,
  monitoringProjects,
  monitoringRecords,
  geotechnicalWalls,
  hazardMapSignatures,
  wallDataLinks,
  wallDocuments,
  wallHistory,
  piezometers,
  radarMonitoringRows,
  rockClassifications,
  stabilityCalcs,
  structures,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ---------- Feature queries ----------

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

// Slope stability
export async function insertStabilityCalc(
  values: typeof stabilityCalcs.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(stabilityCalcs).values(values);
  return res.insertId;
}
export async function listStabilityCalcs(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(stabilityCalcs)
    .where(eq(stabilityCalcs.userId, userId))
    .orderBy(desc(stabilityCalcs.createdAt));
}
export async function getStabilityCalc(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(stabilityCalcs)
    .where(eq(stabilityCalcs.id, id))
    .limit(1);
  return rows[0];
}

// Rock classification
export async function insertRockClassification(
  values: typeof rockClassifications.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(rockClassifications).values(values);
  return res.insertId;
}
export async function listRockClassifications(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(rockClassifications)
    .where(eq(rockClassifications.userId, userId))
    .orderBy(desc(rockClassifications.createdAt));
}
export async function getRockClassification(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(rockClassifications)
    .where(eq(rockClassifications.id, id))
    .limit(1);
  return rows[0];
}

// Inspection reports
export async function insertInspectionReport(
  values: typeof inspectionReports.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(inspectionReports).values(values);
  return res.insertId;
}
export async function updateInspectionReport(
  id: number,
  values: Partial<typeof inspectionReports.$inferInsert>
) {
  const db = await requireDb();
  await db
    .update(inspectionReports)
    .set(values)
    .where(eq(inspectionReports.id, id));
}
export async function listInspectionReports(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(inspectionReports)
    .where(eq(inspectionReports.userId, userId))
    .orderBy(desc(inspectionReports.createdAt));
}
export async function getInspectionReport(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(inspectionReports)
    .where(eq(inspectionReports.id, id))
    .limit(1);
  return rows[0];
}

// Blast assessments
export async function insertBlastAssessment(
  values: typeof blastAssessments.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(blastAssessments).values(values);
  return res.insertId;
}
export async function updateBlastAssessment(
  id: number,
  values: Partial<typeof blastAssessments.$inferInsert>
) {
  const db = await requireDb();
  await db
    .update(blastAssessments)
    .set(values)
    .where(eq(blastAssessments.id, id));
}
export async function listBlastAssessments(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(blastAssessments)
    .where(eq(blastAssessments.userId, userId))
    .orderBy(desc(blastAssessments.createdAt));
}
export async function getBlastAssessment(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(blastAssessments)
    .where(eq(blastAssessments.id, id))
    .limit(1);
  return rows[0];
}

// Compliance checks
export async function insertComplianceCheck(
  values: typeof complianceChecks.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(complianceChecks).values(values);
  return res.insertId;
}
export async function listComplianceChecks(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(complianceChecks)
    .where(eq(complianceChecks.userId, userId))
    .orderBy(desc(complianceChecks.createdAt));
}
export async function getComplianceCheck(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(complianceChecks)
    .where(eq(complianceChecks.id, id))
    .limit(1);
  return rows[0];
}

// DXF plans
export async function insertDxfPlan(values: typeof dxfPlans.$inferInsert) {
  const db = await requireDb();
  const [res] = await db.insert(dxfPlans).values(values);
  return res.insertId;
}
export async function listDxfPlans(userId: number) {
  const db = await requireDb();
  return db
    .select({
      id: dxfPlans.id,
      userId: dxfPlans.userId,
      name: dxfPlans.name,
      fileUrl: dxfPlans.fileUrl,
      entityCount: dxfPlans.entityCount,
      createdAt: dxfPlans.createdAt,
    })
    .from(dxfPlans)
    .where(eq(dxfPlans.userId, userId))
    .orderBy(desc(dxfPlans.createdAt));
}
export async function getDxfPlan(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(dxfPlans)
    .where(eq(dxfPlans.id, id))
    .limit(1);
  return rows[0];
}
export async function deleteDxfPlan(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(dxfPlans)
    .where(and(eq(dxfPlans.id, id), eq(dxfPlans.userId, userId)));
}

// Drillholes
export async function insertDrillhole(values: typeof drillholes.$inferInsert) {
  const db = await requireDb();
  const [res] = await db.insert(drillholes).values(values);
  return res.insertId;
}
export async function listDrillholes(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(drillholes)
    .where(eq(drillholes.userId, userId))
    .orderBy(desc(drillholes.createdAt));
}
export async function deleteDrillhole(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(drillholes)
    .where(and(eq(drillholes.id, id), eq(drillholes.userId, userId)));
}

// Drillhole logging workbooks
export async function replaceDrillholeLog(
  values: typeof drillholeLogs.$inferInsert
) {
  const db = await requireDb();
  await db
    .delete(drillholeLogs)
    .where(
      and(
        eq(drillholeLogs.userId, values.userId),
        eq(drillholeLogs.holeId, values.holeId)
      )
    );
  const [res] = await db.insert(drillholeLogs).values(values);
  return res.insertId;
}
export async function listDrillholeLogs(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(drillholeLogs)
    .where(eq(drillholeLogs.userId, userId))
    .orderBy(desc(drillholeLogs.updatedAt));
}
export async function deleteDrillholeLog(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(drillholeLogs)
    .where(and(eq(drillholeLogs.id, id), eq(drillholeLogs.userId, userId)));
}

// Structures
export async function insertStructure(values: typeof structures.$inferInsert) {
  const db = await requireDb();
  const [res] = await db.insert(structures).values(values);
  return res.insertId;
}
export async function insertStructuresBulk(
  values: (typeof structures.$inferInsert)[]
) {
  const db = await requireDb();
  if (!values.length) return 0;
  await db.insert(structures).values(values);
  return values.length;
}
export async function replaceStructuresBulk(
  userId: number,
  values: (typeof structures.$inferInsert)[]
) {
  const db = await requireDb();
  return db.transaction(async tx => {
    await tx.delete(structures).where(eq(structures.userId, userId));
    if (values.length) await tx.insert(structures).values(values);
    return values.length;
  });
}
export async function listStructures(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(structures)
    .where(eq(structures.userId, userId))
    .orderBy(desc(structures.createdAt));
}
export async function deleteStructure(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(structures)
    .where(and(eq(structures.id, id), eq(structures.userId, userId)));
}

// Piezometer measurements
export async function insertPiezometer(
  values: typeof piezometers.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(piezometers).values(values);
  return Number(res.insertId);
}

export async function listPiezometers(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(piezometers)
    .where(eq(piezometers.userId, userId))
    .orderBy(piezometers.easting, piezometers.northing);
}

export async function updatePiezometerWaterLevel(
  id: number,
  userId: number,
  waterLevel: number,
  piezometricElevation: number
) {
  const db = await requireDb();
  await db
    .update(piezometers)
    .set({ waterLevel, piezometricElevation })
    .where(and(eq(piezometers.id, id), eq(piezometers.userId, userId)));
}

export async function deletePiezometer(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(piezometers)
    .where(and(eq(piezometers.id, id), eq(piezometers.userId, userId)));
}

// Kinematic analyses
export async function insertKinematicAnalysis(
  values: typeof kinematicAnalyses.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(kinematicAnalyses).values(values);
  return res.insertId;
}
export async function listKinematicAnalyses(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(kinematicAnalyses)
    .where(eq(kinematicAnalyses.userId, userId))
    .orderBy(desc(kinematicAnalyses.createdAt));
}
export async function getKinematicAnalysis(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(kinematicAnalyses)
    .where(eq(kinematicAnalyses.id, id))
    .limit(1);
  return rows[0];
}

// Standalone Monitoring module
export async function insertMonitoringRecord(
  values: typeof monitoringRecords.$inferInsert
) {
  const db = await requireDb();
  const [res] = await db.insert(monitoringRecords).values(values);
  return res.insertId;
}

export async function listMonitoringRecords(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(monitoringRecords)
    .where(eq(monitoringRecords.userId, userId))
    .orderBy(desc(monitoringRecords.createdAt));
}

export async function getMonitoringRecord(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(monitoringRecords)
    .where(eq(monitoringRecords.id, id))
    .limit(1);
  return rows[0];
}

export async function deleteMonitoringRecord(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(monitoringRecords)
    .where(
      and(eq(monitoringRecords.id, id), eq(monitoringRecords.userId, userId))
    );
}

// Radar measurements for the standalone Monitoring module
export async function insertMonitoringRadarReadings(
  values: (typeof monitoringRadarReadings.$inferInsert)[]
) {
  const db = await requireDb();
  if (!values.length) return 0;
  await db.insert(monitoringRadarReadings).values(values);
  return values.length;
}

export async function listMonitoringRadarReadings(
  userId: number,
  monitoringRecordId: number
) {
  const db = await requireDb();
  return db
    .select()
    .from(monitoringRadarReadings)
    .where(
      and(
        eq(monitoringRadarReadings.userId, userId),
        eq(monitoringRadarReadings.monitoringRecordId, monitoringRecordId)
      )
    )
    .orderBy(monitoringRadarReadings.measuredAt);
}

export async function deleteMonitoringRadarReadings(
  userId: number,
  monitoringRecordId: number
) {
  const db = await requireDb();
  await db
    .delete(monitoringRadarReadings)
    .where(
      and(
        eq(monitoringRadarReadings.userId, userId),
        eq(monitoringRadarReadings.monitoringRecordId, monitoringRecordId)
      )
    );
}

// Excel-style daily/window radar summary rows
export async function insertRadarMonitoringRows(
  values: (typeof radarMonitoringRows.$inferInsert)[]
) {
  const db = await requireDb();
  if (!values.length) return 0;
  await db.insert(radarMonitoringRows).values(values);
  return values.length;
}

export async function replaceProjectRadarMonitoringRows(
  userId: number,
  projectId: number,
  values: (typeof radarMonitoringRows.$inferInsert)[]
) {
  const db = await requireDb();
  return db.transaction(async tx => {
    await tx
      .delete(radarMonitoringRows)
      .where(
        and(
          eq(radarMonitoringRows.userId, userId),
          eq(radarMonitoringRows.projectId, projectId)
        )
      );
    if (values.length) await tx.insert(radarMonitoringRows).values(values);
    return values.length;
  });
}

export async function listRadarMonitoringRows(
  userId: number,
  monitoringRecordId: number
) {
  const db = await requireDb();
  return db
    .select()
    .from(radarMonitoringRows)
    .where(
      and(
        eq(radarMonitoringRows.userId, userId),
        eq(radarMonitoringRows.monitoringRecordId, monitoringRecordId)
      )
    )
    .orderBy(radarMonitoringRows.measuredAt);
}

export async function deleteRadarMonitoringRows(
  userId: number,
  monitoringRecordId: number
) {
  const db = await requireDb();
  await db
    .delete(radarMonitoringRows)
    .where(
      and(
        eq(radarMonitoringRows.userId, userId),
        eq(radarMonitoringRows.monitoringRecordId, monitoringRecordId)
      )
    );
}

// Monitoring projects organize imported radar workbooks independently of wall-risk records.
export async function createMonitoringProject(
  values: typeof monitoringProjects.$inferInsert
) {
  const db = await requireDb();
  const result = await db.insert(monitoringProjects).values(values);
  return Number(result[0].insertId);
}

export async function listMonitoringProjects(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(monitoringProjects)
    .where(eq(monitoringProjects.userId, userId))
    .orderBy(monitoringProjects.createdAt);
}

export async function getMonitoringProject(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(monitoringProjects)
    .where(eq(monitoringProjects.id, id))
    .limit(1);
  return rows[0];
}

export async function listProjectRadarMonitoringRows(
  userId: number,
  projectId: number
) {
  const db = await requireDb();
  return db
    .select()
    .from(radarMonitoringRows)
    .where(
      and(
        eq(radarMonitoringRows.userId, userId),
        eq(radarMonitoringRows.projectId, projectId)
      )
    )
    .orderBy(radarMonitoringRows.measuredAt);
}

export async function deleteMonitoringProject(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(radarMonitoringRows)
    .where(
      and(
        eq(radarMonitoringRows.userId, userId),
        eq(radarMonitoringRows.projectId, id)
      )
    );
  await db
    .delete(monitoringProjects)
    .where(
      and(eq(monitoringProjects.id, id), eq(monitoringProjects.userId, userId))
    );
}

// Reporting: fall-of-ground / slope failure records
export async function insertFailureRecord(
  values: typeof failureRecords.$inferInsert
) {
  const db = await requireDb();
  const result = await db.insert(failureRecords).values(values);
  return Number(result[0].insertId);
}

export async function insertFailureRecords(
  values: (typeof failureRecords.$inferInsert)[]
) {
  const db = await requireDb();
  if (!values.length) return 0;
  await db.insert(failureRecords).values(values);
  return values.length;
}

export async function listFailureRecords(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(failureRecords)
    .where(eq(failureRecords.userId, userId))
    .orderBy(desc(failureRecords.incidentDate));
}

export async function deleteFailureRecord(id: number, userId: number) {
  const db = await requireDb();
  await db
    .delete(failureRecords)
    .where(and(eq(failureRecords.id, id), eq(failureRecords.userId, userId)));
}

export async function clearFailureRecords(userId: number) {
  const db = await requireDb();
  await db.delete(failureRecords).where(eq(failureRecords.userId, userId));
}

export async function replaceFailureRecords(
  userId: number,
  values: (typeof failureRecords.$inferInsert)[]
) {
  const db = await requireDb();
  return db.transaction(async transaction => {
    await transaction
      .delete(failureRecords)
      .where(eq(failureRecords.userId, userId));
    if (values.length) await transaction.insert(failureRecords).values(values);
    return values.length;
  });
}


// Unified geotechnical wall register
export async function insertGeotechnicalWall(values: typeof geotechnicalWalls.$inferInsert) {
  const db = await requireDb(); const result = await db.insert(geotechnicalWalls).values(values); return Number(result[0].insertId);
}
export async function listGeotechnicalWalls(userId: number) { const db = await requireDb(); return db.select().from(geotechnicalWalls).where(eq(geotechnicalWalls.userId, userId)).orderBy(desc(geotechnicalWalls.updatedAt)); }
export async function getGeotechnicalWall(id: number, userId: number) { const db = await requireDb(); const rows = await db.select().from(geotechnicalWalls).where(and(eq(geotechnicalWalls.id, id), eq(geotechnicalWalls.userId, userId))).limit(1); return rows[0]; }
export async function updateGeotechnicalWall(id: number, userId: number, values: Partial<typeof geotechnicalWalls.$inferInsert>) { const db = await requireDb(); await db.update(geotechnicalWalls).set(values).where(and(eq(geotechnicalWalls.id, id), eq(geotechnicalWalls.userId, userId))); }
export async function deleteGeotechnicalWall(id: number, userId: number) { const db = await requireDb(); await db.transaction(async tx => { await tx.delete(wallDataLinks).where(and(eq(wallDataLinks.wallId, id), eq(wallDataLinks.userId, userId))); await tx.delete(wallDocuments).where(and(eq(wallDocuments.wallId, id), eq(wallDocuments.userId, userId))); await tx.delete(wallHistory).where(and(eq(wallHistory.wallId, id), eq(wallHistory.userId, userId))); await tx.delete(hazardMapSignatures).where(and(eq(hazardMapSignatures.wallId, id), eq(hazardMapSignatures.userId, userId))); await tx.delete(geotechnicalWalls).where(and(eq(geotechnicalWalls.id, id), eq(geotechnicalWalls.userId, userId))); }); }
export async function addWallHistory(values: typeof wallHistory.$inferInsert) { const db = await requireDb(); await db.insert(wallHistory).values(values); }
export async function listWallHistory(wallId: number, userId: number) { const db = await requireDb(); return db.select().from(wallHistory).where(and(eq(wallHistory.wallId, wallId), eq(wallHistory.userId, userId))).orderBy(desc(wallHistory.createdAt)); }
export async function listWallLinks(wallId: number, userId: number) { const db = await requireDb(); return db.select().from(wallDataLinks).where(and(eq(wallDataLinks.wallId, wallId), eq(wallDataLinks.userId, userId))).orderBy(desc(wallDataLinks.createdAt)); }
export async function addWallLink(values: typeof wallDataLinks.$inferInsert) { const db = await requireDb(); const result = await db.insert(wallDataLinks).values(values); return Number(result[0].insertId); }
export async function deleteWallLink(id: number, userId: number) { const db = await requireDb(); await db.delete(wallDataLinks).where(and(eq(wallDataLinks.id, id), eq(wallDataLinks.userId, userId))); }
export async function listWallDocuments(wallId: number, userId: number) { const db = await requireDb(); return db.select().from(wallDocuments).where(and(eq(wallDocuments.wallId, wallId), eq(wallDocuments.userId, userId))).orderBy(desc(wallDocuments.createdAt)); }
export async function addWallDocument(values: typeof wallDocuments.$inferInsert) { const db = await requireDb(); const result = await db.insert(wallDocuments).values(values); return Number(result[0].insertId); }
export async function deleteWallDocument(id: number, userId: number) { const db = await requireDb(); await db.delete(wallDocuments).where(and(eq(wallDocuments.id, id), eq(wallDocuments.userId, userId))); }
export async function getWallDocument(id: number, userId: number) { const db = await requireDb(); const rows = await db.select().from(wallDocuments).where(and(eq(wallDocuments.id, id), eq(wallDocuments.userId, userId))).limit(1); return rows[0]; }
export async function listHazardMapSignatures(wallId: number, userId: number) { const db = await requireDb(); return db.select().from(hazardMapSignatures).where(and(eq(hazardMapSignatures.wallId, wallId), eq(hazardMapSignatures.userId, userId))).orderBy(desc(hazardMapSignatures.signedAt)); }
export async function upsertHazardMapSignature(values: typeof hazardMapSignatures.$inferInsert) {
  const db = await requireDb();
  const existing = await db.select().from(hazardMapSignatures).where(and(eq(hazardMapSignatures.wallId, values.wallId), eq(hazardMapSignatures.userId, values.userId), eq(hazardMapSignatures.role, values.role))).limit(1);
  if (existing[0]) {
    await db.update(hazardMapSignatures).set({ signerName: values.signerName, signedAt: values.signedAt, comment: values.comment ?? null }).where(and(eq(hazardMapSignatures.id, existing[0].id), eq(hazardMapSignatures.userId, values.userId)));
    return existing[0].id;
  }
  const result = await db.insert(hazardMapSignatures).values(values);
  return Number(result[0].insertId);
}
export async function deleteHazardMapSignature(id: number, userId: number) { const db = await requireDb(); await db.delete(hazardMapSignatures).where(and(eq(hazardMapSignatures.id, id), eq(hazardMapSignatures.userId, userId))); }

export async function linkWallRecord(wallId: number | undefined, userId: number, sourceType: string, sourceId: number, label?: string) {
  if (!wallId) return;
  const wall = await getGeotechnicalWall(wallId, userId);
  if (!wall) throw new Error("Selected wall not found");
  await addWallLink({ userId, wallId, sourceType, sourceId, label });
}

/**
 * Resolve linked engineering records for a wall. The link, wall and source
 * record are all scoped to the authenticated user before anything is returned.
 */
export async function listWallLinkedResults(wallId: number, userId: number) {
  const db = await requireDb();
  const links = await listWallLinks(wallId, userId);
  const results = await Promise.all(links.map(async link => {
    const sourceTables = {
      stability: stabilityCalcs,
      inspection: inspectionReports,
      structure: structures,
      piezometer: piezometers,
      kinematic_analysis: kinematicAnalyses,
      monitoring: monitoringRecords,
      compliance: complianceChecks,
    } as const;
    const table = sourceTables[link.sourceType as keyof typeof sourceTables];
    if (table) {
      const rows = await db.select().from(table).where(and(
        eq(table.id, link.sourceId),
        eq(table.userId, userId),
      )).limit(1);
      const record = rows[0] as Record<string, unknown> | undefined;
      if (!record) return null;
      const title = String(record.title ?? record.wallName ?? record.name ?? link.label ?? link.sourceType);
      return {
        linkId: link.id,
        sourceType: link.sourceType,
        sourceId: link.sourceId,
        label: link.label,
        title,
        zone: record.zone ?? record.area ?? null,
        createdAt: record.createdAt,
        metrics: Object.fromEntries(Object.entries(record).filter(([key, value]) =>
          ["fsFellenius", "fsBishop", "riskScore", "riskClass", "riskLevel", "wallAssessmentScore", "rmr", "gsi", "qSystem", "inspectionDate", "compliant", "compliancePct", "dip", "dipDirection", "piezometricElevation", "waterLevel", "resultJson"].includes(key) && value !== null && value !== undefined,
        )),
      };
    }
    if (link.sourceType === "rock_classification") {
      const rows = await db.select().from(rockClassifications).where(and(
        eq(rockClassifications.id, link.sourceId),
        eq(rockClassifications.userId, userId),
      )).limit(1);
      const record = rows[0];
      if (!record) return null;
      return {
        linkId: link.id,
        sourceType: link.sourceType,
        sourceId: record.id,
        label: link.label,
        system: record.system,
        score: record.score,
        rockClass: record.rockClass,
        title: record.title,
        zone: record.zone,
        interpretation: record.interpretation,
        createdAt: record.createdAt,
        metrics: { system: record.system, score: record.score, rockClass: record.rockClass },
      };
    }
    if (link.sourceType === "blast_assessment") {
      const rows = await db.select().from(blastAssessments).where(and(
        eq(blastAssessments.id, link.sourceId),
        eq(blastAssessments.userId, userId),
      )).limit(1);
      const record = rows[0];
      if (!record) return null;
      return {
        linkId: link.id,
        sourceType: link.sourceType,
        sourceId: record.id,
        label: link.label,
        qualityScore: record.qualityScore,
        fragmentationRating: record.fragmentationRating,
        overbreakDetected: record.overbreakDetected,
        title: record.title,
        zone: record.zone,
        blastDate: record.blastDate,
        createdAt: record.createdAt,
        metrics: { qualityScore: record.qualityScore, fragmentationRating: record.fragmentationRating, overbreakDetected: record.overbreakDetected },
      };
    }
    return null;
  }));
  return results.filter((result): result is NonNullable<typeof result> => result !== null);
}
