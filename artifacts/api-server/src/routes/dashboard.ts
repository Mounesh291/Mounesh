import { Router } from "express";
import { db } from "@workspace/db";
import { projectsTable, tasksTable, membersTable } from "@workspace/db";
import { eq, count, lt, and, isNotNull } from "drizzle-orm";
import { sql } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (req, res) => {
  const [projectStats] = await db
    .select({
      total: count(),
      active: sql<number>`count(*) filter (where ${projectsTable.status} = 'active')`,
    })
    .from(projectsTable);

  const taskRows = await db
    .select({ status: tasksTable.status, cnt: count() })
    .from(tasksTable)
    .groupBy(tasksTable.status);

  let todoTasks = 0, inProgressTasks = 0, doneTasks = 0;
  for (const row of taskRows) {
    if (row.status === "todo") todoTasks = Number(row.cnt);
    else if (row.status === "in_progress") inProgressTasks = Number(row.cnt);
    else if (row.status === "done") doneTasks = Number(row.cnt);
  }
  const totalTasks = todoTasks + inProgressTasks + doneTasks;

  const today = new Date().toISOString().split("T")[0];
  const [overdueRow] = await db
    .select({ cnt: count() })
    .from(tasksTable)
    .where(
      and(
        isNotNull(tasksTable.dueDate),
        lt(tasksTable.dueDate, today),
        sql`${tasksTable.status} != 'done'`
      )
    );

  const completionRate = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

  res.json({
    totalProjects: Number(projectStats?.total ?? 0),
    activeProjects: Number(projectStats?.active ?? 0),
    totalTasks,
    todoTasks,
    inProgressTasks,
    doneTasks,
    overdueTasks: Number(overdueRow?.cnt ?? 0),
    completionRate,
  });
});

router.get("/dashboard/member-workload", async (req, res) => {
  const members = await db.select().from(membersTable);
  const taskRows = await db
    .select({ assigneeId: tasksTable.assigneeId, status: tasksTable.status, cnt: count() })
    .from(tasksTable)
    .where(isNotNull(tasksTable.assigneeId))
    .groupBy(tasksTable.assigneeId, tasksTable.status);

  const workloadMap = new Map<number, { todo: number; inProgress: number; done: number }>();
  for (const row of taskRows) {
    if (!row.assigneeId) continue;
    if (!workloadMap.has(row.assigneeId)) {
      workloadMap.set(row.assigneeId, { todo: 0, inProgress: 0, done: 0 });
    }
    const entry = workloadMap.get(row.assigneeId)!;
    if (row.status === "todo") entry.todo = Number(row.cnt);
    else if (row.status === "in_progress") entry.inProgress = Number(row.cnt);
    else if (row.status === "done") entry.done = Number(row.cnt);
  }

  const result = members.map((m) => {
    const wl = workloadMap.get(m.id) ?? { todo: 0, inProgress: 0, done: 0 };
    return {
      memberId: m.id,
      memberName: m.name,
      avatarUrl: m.avatarUrl ?? null,
      todoTasks: wl.todo,
      inProgressTasks: wl.inProgress,
      doneTasks: wl.done,
      totalTasks: wl.todo + wl.inProgress + wl.done,
    };
  });

  res.json(result);
});

export default router;
