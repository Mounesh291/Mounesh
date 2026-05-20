import { useGetDashboardSummary, useGetRecentActivity, useGetMemberWorkload, useListProjects } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { FolderKanban, CheckSquare, AlertCircle, TrendingUp, Clock, ArrowRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

const priorityColors: Record<string, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-slate-100 text-slate-600",
};

const statusColors: Record<string, string> = {
  todo: "bg-slate-100 text-slate-600",
  in_progress: "bg-blue-100 text-blue-700",
  done: "bg-green-100 text-green-700",
};

const statusLabel: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

export default function Dashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity({ limit: 8 });
  const { data: workload, isLoading: workloadLoading } = useGetMemberWorkload();
  const { data: projects } = useListProjects();

  const activeProjects = projects?.filter(p => p.status === "active").slice(0, 4);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Overview of your team's work</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border rounded-md p-4 bg-card">
              <Skeleton className="h-4 w-20 mb-3" />
              <Skeleton className="h-7 w-12" />
            </div>
          ))
        ) : (
          <>
            <StatCard
              label="Active Projects"
              value={summary?.activeProjects ?? 0}
              icon={<FolderKanban className="w-4 h-4 text-primary" />}
              sub={`${summary?.totalProjects ?? 0} total`}
              data-testid="stat-active-projects"
            />
            <StatCard
              label="In Progress"
              value={summary?.inProgressTasks ?? 0}
              icon={<Clock className="w-4 h-4 text-blue-500" />}
              sub={`${summary?.totalTasks ?? 0} tasks total`}
            />
            <StatCard
              label="Overdue"
              value={summary?.overdueTasks ?? 0}
              icon={<AlertCircle className="w-4 h-4 text-red-500" />}
              sub="tasks past due date"
              danger={Number(summary?.overdueTasks) > 0}
            />
            <StatCard
              label="Completion"
              value={`${summary?.completionRate ?? 0}%`}
              icon={<TrendingUp className="w-4 h-4 text-green-500" />}
              sub={`${summary?.doneTasks ?? 0} tasks done`}
            />
          </>
        )}
      </div>

      {/* Task status breakdown */}
      {!summaryLoading && summary && (
        <div className="border rounded-md p-4 bg-card">
          <h2 className="text-sm font-medium text-foreground mb-3">Task Status</h2>
          <div className="space-y-2">
            {[
              { label: "To Do", value: summary.todoTasks, total: summary.totalTasks, color: "bg-slate-400" },
              { label: "In Progress", value: summary.inProgressTasks, total: summary.totalTasks, color: "bg-blue-500" },
              { label: "Done", value: summary.doneTasks, total: summary.totalTasks, color: "bg-green-500" },
            ].map(({ label, value, total, color }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-20 flex-shrink-0">{label}</span>
                <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all", color)}
                    style={{ width: total === 0 ? "0%" : `${(value / total) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-foreground w-6 text-right">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Activity */}
        <div className="border rounded-md bg-card">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <h2 className="text-sm font-medium text-foreground">Recent Activity</h2>
            <Link href="/tasks" className="text-xs text-primary hover:underline flex items-center gap-1">
              All tasks <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y" data-testid="activity-feed">
            {activityLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="px-4 py-3">
                  <Skeleton className="h-3 w-full mb-2" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))
            ) : activity?.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">No recent activity</div>
            ) : (
              activity?.map((item) => (
                <div key={item.taskId} className="px-4 py-3 hover:bg-muted/30 transition-colors" data-testid={`activity-item-${item.taskId}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-foreground truncate">{item.taskTitle}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.projectName}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", statusColors[item.status])}>
                        {statusLabel[item.status]}
                      </span>
                      <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", priorityColors[item.priority])}>
                        {item.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground/60 mt-1">
                    {item.assigneeName ? `${item.assigneeName} · ` : ""}
                    {formatDistanceToNow(new Date(item.updatedAt), { addSuffix: true })}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Member Workload */}
        <div className="border rounded-md bg-card">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <h2 className="text-sm font-medium text-foreground">Team Workload</h2>
            <Link href="/members" className="text-xs text-primary hover:underline flex items-center gap-1">
              All members <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y" data-testid="workload-list">
            {workloadLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-4 py-3">
                  <Skeleton className="h-3 w-32 mb-2" />
                  <Skeleton className="h-2 w-full" />
                </div>
              ))
            ) : workload?.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">No team members yet</div>
            ) : (
              workload?.map((m) => (
                <div key={m.memberId} className="px-4 py-3" data-testid={`workload-member-${m.memberId}`}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <Avatar name={m.memberName} avatarUrl={m.avatarUrl} size="sm" />
                      <span className="text-sm text-foreground">{m.memberName}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{m.totalTasks} tasks</span>
                  </div>
                  <div className="flex gap-1 h-1.5">
                    {m.totalTasks > 0 ? (
                      <>
                        <div className="bg-slate-300 rounded-full" style={{ width: `${(m.todoTasks / m.totalTasks) * 100}%` }} />
                        <div className="bg-blue-400 rounded-full" style={{ width: `${(m.inProgressTasks / m.totalTasks) * 100}%` }} />
                        <div className="bg-green-400 rounded-full" style={{ width: `${(m.doneTasks / m.totalTasks) * 100}%` }} />
                      </>
                    ) : (
                      <div className="bg-muted rounded-full w-full" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Active Projects quick view */}
      {activeProjects && activeProjects.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-foreground">Active Projects</h2>
            <Link href="/projects" className="text-xs text-primary hover:underline flex items-center gap-1">
              All projects <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {activeProjects.map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                data-testid={`project-card-${p.id}`}
                className="block border rounded-md p-3 bg-card hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                  <span className="text-sm font-medium text-foreground truncate">{p.name}</span>
                </div>
                {p.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  sub,
  danger,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  sub: string;
  danger?: boolean;
}) {
  return (
    <div className={cn("border rounded-md p-4 bg-card", danger && "border-red-200")}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</span>
        {icon}
      </div>
      <p className={cn("text-2xl font-semibold", danger ? "text-red-600" : "text-foreground")}>{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
    </div>
  );
}

function Avatar({ name, avatarUrl, size = "md" }: { name: string; avatarUrl?: string | null; size?: "sm" | "md" }) {
  const sz = size === "sm" ? "w-5 h-5 text-[10px]" : "w-7 h-7 text-xs";
  if (avatarUrl) return <img src={avatarUrl} alt={name} className={cn(sz, "rounded-full object-cover")} />;
  return (
    <div className={cn(sz, "rounded-full bg-primary/10 text-primary font-medium flex items-center justify-center flex-shrink-0")}>
      {name.slice(0, 2).toUpperCase()}
    </div>
  );
}
