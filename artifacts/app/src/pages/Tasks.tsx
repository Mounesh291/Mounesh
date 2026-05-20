import { useState } from "react";
import {
  useListTasks, useCreateTask, useUpdateTask, useDeleteTask, useListProjects, useListMembers,
  getListTasksQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const taskSchema = z.object({
  projectId: z.coerce.number().min(1, "Project is required"),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  status: z.enum(["todo", "in_progress", "done"]),
  priority: z.enum(["low", "medium", "high"]),
  assigneeId: z.coerce.number().optional().nullable(),
  dueDate: z.string().optional().nullable(),
});
type TaskForm = z.infer<typeof taskSchema>;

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

export default function Tasks() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [open, setOpen] = useState(false);

  const params = {
    ...(statusFilter !== "all" ? { status: statusFilter as "todo" | "in_progress" | "done" } : {}),
    ...(priorityFilter !== "all" ? { priority: priorityFilter as "low" | "medium" | "high" } : {}),
    ...(projectFilter !== "all" ? { projectId: Number(projectFilter) } : {}),
  };

  const { data: tasks, isLoading } = useListTasks(params);
  const { data: projects } = useListProjects();
  const { data: members } = useListMembers();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", status: "todo", priority: "medium", assigneeId: null, dueDate: null },
  });

  const onSubmit = (data: TaskForm) => {
    createTask.mutate(
      {
        data: {
          projectId: data.projectId,
          title: data.title,
          description: data.description,
          status: data.status,
          priority: data.priority,
          assigneeId: data.assigneeId ?? null,
          dueDate: data.dueDate ?? null,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: "Task created" });
        },
        onError: () => toast({ title: "Failed to create task", variant: "destructive" }),
      }
    );
  };

  const handleStatusChange = (id: number, status: "todo" | "in_progress" | "done") => {
    updateTask.mutate(
      { id, data: { status } },
      {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() }),
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteTask.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
          toast({ title: "Task deleted" });
        },
      }
    );
  };

  const projectMap = Object.fromEntries((projects ?? []).map(p => [p.id, p]));
  const memberMap = Object.fromEntries((members ?? []).map(m => [m.id, m]));

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{tasks?.length ?? 0} tasks</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-new-task">
          <Plus className="w-4 h-4 mr-1.5" /> New Task
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-4 flex-wrap">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 h-8 text-xs" data-testid="filter-status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="todo">To Do</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="done">Done</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-36 h-8 text-xs" data-testid="filter-priority">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-40 h-8 text-xs" data-testid="filter-project">
            <SelectValue placeholder="Project" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects?.map(p => (
              <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Task table */}
      <div className="border rounded-md bg-card overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto_auto] text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-2 border-b bg-muted/40 gap-4">
          <span>Task</span>
          <span className="w-28">Project</span>
          <span className="w-24">Status</span>
          <span className="w-20">Priority</span>
          <span className="w-24">Assignee</span>
          <span className="w-8" />
        </div>
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="px-4 py-3 border-b last:border-b-0">
              <Skeleton className="h-4 w-full" />
            </div>
          ))
        ) : tasks?.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">
            No tasks found. <button onClick={() => setOpen(true)} className="text-primary hover:underline">Create one?</button>
          </div>
        ) : (
          tasks?.map(task => {
            const project = projectMap[task.projectId];
            const assignee = task.assigneeId ? memberMap[task.assigneeId] : null;
            const isOverdue = task.dueDate && task.status !== "done" && new Date(task.dueDate) < new Date();
            return (
              <div
                key={task.id}
                data-testid={`task-row-${task.id}`}
                className="grid grid-cols-[1fr_auto_auto_auto_auto_auto] items-center gap-4 px-4 py-3 border-b last:border-b-0 hover:bg-muted/20 transition-colors"
              >
                <div className="min-w-0">
                  <p className={cn("text-sm text-foreground truncate", task.status === "done" && "line-through text-muted-foreground")}>{task.title}</p>
                  {task.dueDate && (
                    <p className={cn("text-xs mt-0.5", isOverdue ? "text-red-500" : "text-muted-foreground")}>
                      Due {format(new Date(task.dueDate), "MMM d")}
                    </p>
                  )}
                </div>
                <div className="w-28">
                  {project && (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: project.color }} />
                      <span className="text-xs text-muted-foreground truncate">{project.name}</span>
                    </div>
                  )}
                </div>
                <div className="w-24">
                  <Select
                    value={task.status}
                    onValueChange={(v) => handleStatusChange(task.id, v as "todo" | "in_progress" | "done")}
                  >
                    <SelectTrigger className="h-6 text-xs border-0 shadow-none px-0 w-auto" data-testid={`status-select-${task.id}`}>
                      <span className={cn("text-xs px-2 py-0.5 rounded font-medium", statusColors[task.status])}>
                        {statusLabel[task.status]}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-20">
                  <span className={cn("text-xs px-2 py-0.5 rounded font-medium capitalize", priorityColors[task.priority])}>
                    {task.priority}
                  </span>
                </div>
                <div className="w-24">
                  {assignee ? (
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-medium flex items-center justify-center flex-shrink-0">
                        {assignee.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs text-muted-foreground truncate">{assignee.name.split(" ")[0]}</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground/50">Unassigned</span>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(task.id)}
                  data-testid={`button-delete-task-${task.id}`}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded w-8 flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Task</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Task title" data-testid="input-task-title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Optional description" rows={2} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project</FormLabel>
                      <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? String(field.value) : ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-task-project">
                            <SelectValue placeholder="Select project" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projects?.map(p => (
                            <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="assigneeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assignee</FormLabel>
                      <Select
                        onValueChange={(v) => field.onChange(v === "none" ? null : Number(v))}
                        value={field.value != null ? String(field.value) : "none"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-task-assignee">
                            <SelectValue placeholder="Unassigned" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Unassigned</SelectItem>
                          {members?.map(m => (
                            <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-task-status">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priority</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-task-priority">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due Date</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        data-testid="input-task-duedate"
                        value={field.value ?? ""}
                        onChange={e => field.onChange(e.target.value || null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setOpen(false); form.reset(); }}>Cancel</Button>
                <Button type="submit" disabled={createTask.isPending} data-testid="button-submit-task">
                  {createTask.isPending ? "Creating..." : "Create Task"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
