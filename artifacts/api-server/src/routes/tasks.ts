import { Router, type IRouter } from "express";
import { db, tasksTable, projectsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth";
import { CreateTaskBody, UpdateTaskBody, UpdateTaskStatusBody } from "@workspace/api-zod";

const router: IRouter = Router();

function parseId(raw: string | string[]): number {
  const str = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(str, 10);
}

async function enrichTask(task: typeof tasksTable.$inferSelect) {
  const [project] = await db
    .select({ name: projectsTable.name })
    .from(projectsTable)
    .where(eq(projectsTable.id, task.projectId));

  let assignedUserName: string | null = null;
  if (task.assignedUserId) {
    const [user] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, task.assignedUserId));
    assignedUserName = user?.name ?? null;
  }

  const now = new Date().toISOString();
  return {
    ...task,
    projectName: project?.name ?? null,
    assignedUserName,
    isOverdue: task.dueDate ? task.dueDate < now && task.status !== "completed" : false,
  };
}

// GET /projects/:projectId/tasks
router.get("/projects/:projectId/tasks", requireAuth, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const rawStatus = Array.isArray(req.query.status) ? req.query.status[0] : req.query.status;
  const statusFilter = rawStatus as string | undefined;

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.projectId, projectId))
    .orderBy(tasksTable.createdAt);

  const filtered = statusFilter
    ? tasks.filter((t) => t.status === statusFilter)
    : tasks;

  const [project] = await db
    .select({ name: projectsTable.name })
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));

  const userIds = [...new Set(filtered.filter((t) => t.assignedUserId).map((t) => t.assignedUserId!))];
  const users = userIds.length > 0
    ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable)
    : [];
  const userMap: Record<number, string> = {};
  for (const u of users) userMap[u.id] = u.name;

  const now = new Date().toISOString();
  const result = filtered.map((t) => ({
    ...t,
    projectName: project?.name ?? null,
    assignedUserName: t.assignedUserId ? (userMap[t.assignedUserId] ?? null) : null,
    isOverdue: t.dueDate ? t.dueDate < now && t.status !== "completed" : false,
  }));

  res.json(result);
});

// POST /projects/:projectId/tasks — admin only
router.post("/projects/:projectId/tasks", requireAdmin, async (req, res): Promise<void> => {
  const projectId = parseId(req.params.projectId);
  if (isNaN(projectId)) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, description, assignedUserId, status, dueDate } = parsed.data;

  const [task] = await db.insert(tasksTable).values({
    title,
    description,
    projectId,
    assignedUserId: assignedUserId ?? null,
    status: status ?? "pending",
    dueDate: dueDate ? (dueDate instanceof Date ? dueDate.toISOString() : String(dueDate)) : null,
  }).returning();

  const enriched = await enrichTask(task);
  res.status(201).json(enriched);
});

// GET /tasks/:taskId
router.get("/tasks/:taskId", requireAuth, async (req, res): Promise<void> => {
  const taskId = parseId(req.params.taskId);
  if (isNaN(taskId)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const enriched = await enrichTask(task);
  res.json(enriched);
});

// PUT /tasks/:taskId — admin only
router.put("/tasks/:taskId", requireAdmin, async (req, res): Promise<void> => {
  const taskId = parseId(req.params.taskId);
  if (isNaN(taskId)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const update: Partial<typeof tasksTable.$inferInsert> = {};
  if (parsed.data.title !== undefined) update.title = parsed.data.title;
  if (parsed.data.description !== undefined) update.description = parsed.data.description;
  if (parsed.data.assignedUserId !== undefined) update.assignedUserId = parsed.data.assignedUserId;
  if (parsed.data.status !== undefined) update.status = parsed.data.status;
  if (parsed.data.dueDate !== undefined) {
    const d = parsed.data.dueDate;
    update.dueDate = d ? (d instanceof Date ? d.toISOString() : String(d)) : null;
  }

  const [task] = await db.update(tasksTable).set(update).where(eq(tasksTable.id, taskId)).returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const enriched = await enrichTask(task);
  res.json(enriched);
});

// DELETE /tasks/:taskId — admin only
router.delete("/tasks/:taskId", requireAdmin, async (req, res): Promise<void> => {
  const taskId = parseId(req.params.taskId);
  if (isNaN(taskId)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }

  const [task] = await db.delete(tasksTable).where(eq(tasksTable.id, taskId)).returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.sendStatus(204);
});

// PATCH /tasks/:taskId/status — member or admin
router.patch("/tasks/:taskId/status", requireAuth, async (req, res): Promise<void> => {
  const taskId = parseId(req.params.taskId);
  if (isNaN(taskId)) {
    res.status(400).json({ error: "Invalid task ID" });
    return;
  }

  const parsed = UpdateTaskStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  if (req.user!.role === "member" && task.assignedUserId !== req.user!.userId) {
    res.status(403).json({ error: "You can only update tasks assigned to you" });
    return;
  }

  const [updated] = await db
    .update(tasksTable)
    .set({ status: parsed.data.status })
    .where(eq(tasksTable.id, taskId))
    .returning();

  const enriched = await enrichTask(updated);
  res.json(enriched);
});

export default router;
