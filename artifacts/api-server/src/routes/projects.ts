import { Router, type IRouter } from "express";
import { db, projectsTable, projectMembersTable, usersTable, tasksTable } from "@workspace/db";
import { eq, inArray, and, sql } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { CreateProjectBody, UpdateProjectBody, AddProjectMemberBody } from "@workspace/api-zod";

const router: IRouter = Router();

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

// GET /projects — list projects user is member of or owns
router.get("/projects", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;
  const isAdmin = req.user!.role === "admin";

  let projectIds: number[];

  if (isAdmin) {
    const all = await db.select({ id: projectsTable.id }).from(projectsTable);
    projectIds = all.map((p) => p.id);
  } else {
    const memberships = await db
      .select({ projectId: projectMembersTable.projectId })
      .from(projectMembersTable)
      .where(eq(projectMembersTable.userId, userId));
    const owned = await db
      .select({ id: projectsTable.id })
      .from(projectsTable)
      .where(eq(projectsTable.ownerId, userId));
    const ownedIds = owned.map((p) => p.id);
    const memberIds = memberships.map((m) => m.projectId);
    projectIds = [...new Set([...ownedIds, ...memberIds])];
  }

  if (projectIds.length === 0) {
    res.json([]);
    return;
  }

  const projects = await db
    .select({
      id: projectsTable.id,
      name: projectsTable.name,
      description: projectsTable.description,
      ownerId: projectsTable.ownerId,
      createdAt: projectsTable.createdAt,
    })
    .from(projectsTable)
    .where(inArray(projectsTable.id, projectIds))
    .orderBy(projectsTable.createdAt);

  const memberRows = await db
    .select({ projectId: projectMembersTable.projectId, userId: projectMembersTable.userId })
    .from(projectMembersTable)
    .where(inArray(projectMembersTable.projectId, projectIds));

  const taskCounts = await db
    .select({ projectId: tasksTable.projectId, count: sql<number>`count(*)` })
    .from(tasksTable)
    .where(inArray(tasksTable.projectId, projectIds))
    .groupBy(tasksTable.projectId);

  const memberMap: Record<number, number[]> = {};
  for (const row of memberRows) {
    if (!memberMap[row.projectId]) memberMap[row.projectId] = [];
    memberMap[row.projectId].push(row.userId);
  }

  const countMap: Record<number, number> = {};
  for (const row of taskCounts) {
    countMap[row.projectId] = Number(row.count);
  }

  const result = projects.map((p) => ({
    ...p,
    memberIds: memberMap[p.id] ?? [],
    taskCount: countMap[p.id] ?? 0,
  }));

  res.json(result);
});

// POST /projects — admin only
router.post("/projects", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, description, memberIds } = parsed.data;
  const ownerId = req.user!.userId;

  const [project] = await db.insert(projectsTable).values({ name, description, ownerId }).returning();

  if (memberIds && memberIds.length > 0) {
    await db.insert(projectMembersTable).values(
      memberIds.map((uid) => ({ projectId: project.id, userId: uid }))
    );
  }

  res.status(201).json({
    ...project,
    memberIds: memberIds ?? [],
    taskCount: 0,
  });
});

// GET /projects/:projectId
router.get("/projects/:projectId", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const memberRows = await db
    .select({ userId: projectMembersTable.userId })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, projectId));

  const memberIds = memberRows.map((m) => m.userId);
  const members = memberIds.length > 0
    ? await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, createdAt: usersTable.createdAt })
        .from(usersTable)
        .where(inArray(usersTable.id, memberIds))
    : [];

  const tasks = await db
    .select({
      id: tasksTable.id,
      title: tasksTable.title,
      description: tasksTable.description,
      projectId: tasksTable.projectId,
      assignedUserId: tasksTable.assignedUserId,
      status: tasksTable.status,
      dueDate: tasksTable.dueDate,
      createdAt: tasksTable.createdAt,
    })
    .from(tasksTable)
    .where(eq(tasksTable.projectId, projectId))
    .orderBy(tasksTable.createdAt);

  const now = new Date().toISOString();
  const userMap: Record<number, string> = {};
  for (const m of members) userMap[m.id] = m.name;

  const enrichedTasks = tasks.map((t) => ({
    ...t,
    projectName: project.name,
    assignedUserName: t.assignedUserId ? (userMap[t.assignedUserId] ?? null) : null,
    isOverdue: t.dueDate ? t.dueDate < now && t.status !== "completed" : false,
  }));

  res.json({
    ...project,
    members,
    tasks: enrichedTasks,
  });
});

// PUT /projects/:projectId — admin only
router.put("/projects/:projectId", requireAdmin, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, description, memberIds } = parsed.data;

  const updateData: Partial<typeof projectsTable.$inferInsert> = {};
  if (name !== undefined) updateData.name = name;
  if (description !== undefined) updateData.description = description;

  const [project] = await db
    .update(projectsTable)
    .set(updateData)
    .where(eq(projectsTable.id, projectId))
    .returning();

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  if (memberIds !== undefined) {
    await db.delete(projectMembersTable).where(eq(projectMembersTable.projectId, projectId));
    if (memberIds.length > 0) {
      await db.insert(projectMembersTable).values(
        memberIds.map((uid) => ({ projectId: project.id, userId: uid }))
      );
    }
  }

  const currentMembers = await db
    .select({ userId: projectMembersTable.userId })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, projectId));

  const taskCountRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasksTable)
    .where(eq(tasksTable.projectId, projectId));

  res.json({
    ...project,
    memberIds: currentMembers.map((m) => m.userId),
    taskCount: Number(taskCountRows[0]?.count ?? 0),
  });
});

// DELETE /projects/:projectId — admin only
router.delete("/projects/:projectId", requireAdmin, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const [project] = await db.delete(projectsTable).where(eq(projectsTable.id, projectId)).returning();
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.sendStatus(204);
});

// POST /projects/:projectId/members — admin only
router.post("/projects/:projectId/members", requireAdmin, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const parsed = AddProjectMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { userId } = parsed.data;

  const existing = await db
    .select()
    .from(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, projectId), eq(projectMembersTable.userId, userId)));

  if (existing.length === 0) {
    await db.insert(projectMembersTable).values({ projectId, userId });
  }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const members = await db
    .select({ userId: projectMembersTable.userId })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, projectId));

  const taskCountRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasksTable)
    .where(eq(tasksTable.projectId, projectId));

  res.json({
    ...project,
    memberIds: members.map((m) => m.userId),
    taskCount: Number(taskCountRows[0]?.count ?? 0),
  });
});

// DELETE /projects/:projectId/members — admin only
router.delete("/projects/:projectId/members", requireAdmin, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const parsed = AddProjectMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { userId } = parsed.data;
  await db
    .delete(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, projectId), eq(projectMembersTable.userId, userId)));

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const members = await db
    .select({ userId: projectMembersTable.userId })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, projectId));

  const taskCountRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasksTable)
    .where(eq(tasksTable.projectId, projectId));

  res.json({
    ...project,
    memberIds: members.map((m) => m.userId),
    taskCount: Number(taskCountRows[0]?.count ?? 0),
  });
});

export default router;
