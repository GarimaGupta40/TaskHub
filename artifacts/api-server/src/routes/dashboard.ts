import { Router, type IRouter } from "express";
import { db, tasksTable, projectsTable, projectMembersTable, usersTable } from "@workspace/db";
import { eq, and, lt, inArray, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

async function enrichTask(task: typeof tasksTable.$inferSelect, projectName?: string, assignedUserName?: string | null) {
  return {
    ...task,
    projectName: projectName ?? null,
    assignedUserName: assignedUserName ?? null,
    isOverdue: task.dueDate ? new Date(task.dueDate) < new Date() && task.status !== "completed" : false,
  };
}

// GET /dashboard/my-tasks
router.get("/dashboard/my-tasks", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;
  const rawStatus = Array.isArray(req.query.status) ? req.query.status[0] : req.query.status;
  const statusFilter = rawStatus as string | undefined;

  let tasks = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.assignedUserId, userId))
    .orderBy(tasksTable.dueDate);

  if (statusFilter) {
    tasks = tasks.filter((t) => t.status === statusFilter);
  }

  const projectIds = [...new Set(tasks.map((t) => t.projectId))];
  const projects = projectIds.length > 0
    ? await db.select({ id: projectsTable.id, name: projectsTable.name }).from(projectsTable).where(inArray(projectsTable.id, projectIds))
    : [];
  const projectMap: Record<number, string> = {};
  for (const p of projects) projectMap[p.id] = p.name;

  const result = tasks.map((t) => ({
    ...t,
    projectName: projectMap[t.projectId] ?? null,
    assignedUserName: null,
    isOverdue: t.dueDate ? new Date(t.dueDate) < new Date() && t.status !== "completed" : false,
  }));

  res.json(result);
});

// GET /dashboard/summary
router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;
  const isAdmin = req.user!.role === "admin";

  // Count my tasks by status
  const myTaskCounts = await db
    .select({ status: tasksTable.status, count: sql<number>`count(*)::int` })
    .from(tasksTable)
    .where(eq(tasksTable.assignedUserId, userId))
    .groupBy(tasksTable.status);

  const myPending = myTaskCounts.find((r) => r.status === "pending")?.count ?? 0;
  const myInProgress = myTaskCounts.find((r) => r.status === "in_progress")?.count ?? 0;
  const myCompleted = myTaskCounts.find((r) => r.status === "completed")?.count ?? 0;
  const myTasks = myPending + myInProgress + myCompleted;

  // Overdue tasks assigned to me
  const overdueRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasksTable)
    .where(and(
      eq(tasksTable.assignedUserId, userId),
      lt(tasksTable.dueDate, new Date()),
    ));
  const overdueCount = (overdueRows[0]?.count ?? 0);

  let totalTasks = myTasks;
  let pendingTasks = myPending;
  let inProgressTasks = myInProgress;
  let completedTasks = myCompleted;
  let overdueTasks = overdueCount;

  if (isAdmin) {
    const allTaskCounts = await db
      .select({ status: tasksTable.status, count: sql<number>`count(*)::int` })
      .from(tasksTable)
      .groupBy(tasksTable.status);

    pendingTasks = allTaskCounts.find((r) => r.status === "pending")?.count ?? 0;
    inProgressTasks = allTaskCounts.find((r) => r.status === "in_progress")?.count ?? 0;
    completedTasks = allTaskCounts.find((r) => r.status === "completed")?.count ?? 0;
    totalTasks = pendingTasks + inProgressTasks + completedTasks;

    const allOverdue = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(tasksTable)
      .where(lt(tasksTable.dueDate, new Date()));
    overdueTasks = allOverdue[0]?.count ?? 0;
  }

  // Total projects visible to user
  let totalProjects = 0;
  if (isAdmin) {
    const countResult = await db.select({ count: sql<number>`count(*)::int` }).from(projectsTable);
    totalProjects = countResult[0]?.count ?? 0;
  } else {
    const memberships = await db
      .select({ projectId: projectMembersTable.projectId })
      .from(projectMembersTable)
      .where(eq(projectMembersTable.userId, userId));
    const owned = await db
      .select({ id: projectsTable.id })
      .from(projectsTable)
      .where(eq(projectsTable.ownerId, userId));
    totalProjects = new Set([...memberships.map((m) => m.projectId), ...owned.map((p) => p.id)]).size;
  }

  res.json({
    totalTasks,
    pendingTasks,
    inProgressTasks,
    completedTasks,
    overdueTasks,
    totalProjects,
    myTasks,
  });
});

// GET /dashboard/overdue-tasks
router.get("/dashboard/overdue-tasks", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.userId;

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(and(
      eq(tasksTable.assignedUserId, userId),
      lt(tasksTable.dueDate, new Date()),
    ))
    .orderBy(tasksTable.dueDate);

  const nonCompleted = tasks.filter((t) => t.status !== "completed");

  const projectIds = [...new Set(nonCompleted.map((t) => t.projectId))];
  const projects = projectIds.length > 0
    ? await db.select({ id: projectsTable.id, name: projectsTable.name }).from(projectsTable).where(inArray(projectsTable.id, projectIds))
    : [];
  const projectMap: Record<number, string> = {};
  for (const p of projects) projectMap[p.id] = p.name;

  const result = nonCompleted.map((t) => ({
    ...t,
    projectName: projectMap[t.projectId] ?? null,
    assignedUserName: null,
    isOverdue: true,
  }));

  res.json(result);
});

export default router;
