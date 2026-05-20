import { Router } from "express";
import { db } from "@workspace/db";
import { tasksTable, projectsTable, membersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  ListTasksQueryParams,
  CreateTaskBody,
  UpdateTaskBody,
  GetTaskParams,
  UpdateTaskParams,
  DeleteTaskParams,
  GetRecentActivityQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/tasks/activity", async (req, res) => {
  const parsed = GetRecentActivityQueryParams.safeParse(req.query);
  const limit = parsed.success && parsed.data.limit ? parsed.data.limit : 10;

  const rows = await db
    .select({
      taskId: tasksTable.id,
      taskTitle: tasksTable.title,
      projectId: tasksTable.projectId,
      projectName: projectsTable.name,
      status: tasksTable.status,
      priority: tasksTable.priority,
      assigneeName: membersTable.name,
      updatedAt: tasksTable.updatedAt,
    })
    .from(tasksTable)
    .leftJoin(projectsTable, eq(tasksTable.projectId, projectsTable.id))
    .leftJoin(membersTable, eq(tasksTable.assigneeId, membersTable.id))
    .orderBy(desc(tasksTable.updatedAt))
    .limit(limit);

  res.json(rows);
});

router.get("/tasks", async (req, res) => {
  const parsed = ListTasksQueryParams.safeParse(req.query);
  const filters = parsed.success ? parsed.data : {};

  const conditions = [];
  if (filters.projectId) conditions.push(eq(tasksTable.projectId, filters.projectId));
  if (filters.assigneeId) conditions.push(eq(tasksTable.assigneeId, filters.assigneeId));
  if (filters.status) conditions.push(eq(tasksTable.status, filters.status as "todo" | "in_progress" | "done"));
  if (filters.priority) conditions.push(eq(tasksTable.priority, filters.priority as "low" | "medium" | "high"));

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(tasksTable.updatedAt));

  res.json(tasks);
});

router.post("/tasks", async (req, res) => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const now = new Date();
  const [task] = await db
    .insert(tasksTable)
    .values({ ...parsed.data, updatedAt: now })
    .returning();
  res.status(201).json(task);
});

router.get("/tasks/:id", async (req, res) => {
  const params = GetTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(task);
});

router.patch("/tasks/:id", async (req, res) => {
  const params = UpdateTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [task] = await db
    .update(tasksTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(tasksTable.id, params.data.id))
    .returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(task);
});

router.delete("/tasks/:id", async (req, res) => {
  const params = DeleteTaskParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id));
  res.status(204).send();
});

export default router;
