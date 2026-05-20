import { useState } from "react";
import { useRoute, Link } from "wouter";
import {
  useGetProject, useGetProjectProgress, useListTasks, useCreateTask, useUpdateTask, useDeleteTask,
  useListMembers, useListProjects,
  getListTasksQueryKey, getGetProjectProgressQueryKey,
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
import { Plus, Trash2, ChevronLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const taskSchema = z.object({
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

const statusOrder = ["todo", "in_progress", "done"] as const;

export default function ProjectDetail() {
  const [, params] = useRoute("/projects/:id");
  const id = Number(params?.id);

  const { data: project, isLoading: projectLoading } = useGetProject(id, {
    query: { enabled: !!id, queryKey: getGetProjectProgressQueryKey(id) },
  });
  const { data: progress } = useGetProjectProgress(id, {
    query: { enabled: !!id, queryKey: getGetProjectProgressQueryKey(id) },
  });
  const { data: tasks, isLoading: tasksLoading } = useListTasks(
    { projectId: id },
    { query: { enabled: !!id, queryKey: getListTasksQueryKey({ projectId: id }) } }
  );
  const { data: members } = useListMembers();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", status: "todo", priority: "medium", assigneeId: null, dueDate: null },
  });

  const onSubmit = (data: TaskForm) => {
    createTask.mutate(
      {
        data: {
          projectId: id,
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
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId: id }) });
          queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(id) });
          setOpen(false);
          form.reset();
          toast({ title: "Task created" });
        },
        onError: () => toast({ title: "Failed to create task", variant: "destructive" }),
      }
    );
  };

  const handleStatusChange = (taskId: number, status: "todo" | "in_progress" | "done") => {
    updateTask.mutate(
      { id: taskId, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId: id }) });
          queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(id) });
        },
      }
    );
  };

  const handleDelete = (taskId: number) => {
    deleteTask.mutate(
      { id: taskId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId: id }) });
          queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(id) });
          toast({ title: "Task deleted" });
        },
      }
    );
  };

  const memberMap = Object.fromEntries((members ?? []).map(m => [m.id, m]));
  const filteredTasks = (tasks ?? []).filter(t => statusFilter === "all" || t.status === statusFilter);

  if (projectLoading) {
    return (
      <div className="p-6">
        <Skeleton className="h-6 w-48 mb-4" />
        <Skeleton className="h-4 w-96" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <p>Project not found.</p>
        <Link href="/projects" className="text-primary hover:underline text-sm mt-2 inline-block">Back to projects</Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <Link href="/projects" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mb-3">
          <ChevronLeft className="w-3.5 h-3.5" /> Projects
        </Link>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full flex-shrink-0 mt-1" style={{ backgroundColor: project.color }} />
            <div>
              <h1 className="text-xl font-semibold text-foreground">{project.name}</h1>
              {project.description && (
                <p className="text-sm text-muted-foreground mt-0.5">{project.description}</p>
              )}
            </div>
          </div>
          <Button size="sm" onClick={() => setOpen(true)} data-testid="button-new-task">
            <Plus className="w-4 h-4 mr-1.5" /> Add Task
          </Button>
        </div>
      </div>

      {/* Progress */}
      {progress && (
        <div className="border rounded-md p-4 bg-card mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-foreground">Progress</span>
            <span className="text-sm font-semibold text-foreground">{progress.completionPercent}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${progress.completionPercent}%` }}
            />
          </div>
          <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
            <span>{progress.todo} to do</span>
            <span>{progress.inProgress} in progress</span>
            <span className="text-green-600">{progress.done} done</span>
            <span className="ml-auto">{progress.total} total</span>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-1 mb-4 border-b">
        {["all", "todo", "in_progress", "done"].map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              "px-3 py-2 text-sm font-medium border-b-2 transition-colors",
              statusFilter === s
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
            data-testid={`tab-${s}`}
          >
            {s === "all" ? "All" : s === "in_progress" ? "In Progress" : s === "todo" ? "To Do" : "Done"}
            {s !== "all" && (
              <span className="ml-1.5 text-xs text-muted-foreground">
                {(tasks ?? []).filter(t => t.status === s).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="border rounded-md bg-card overflow-hidden">
        {tasksLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-4 py-3 border-b last:border-b-0">
              <Skeleton className="h-4 w-full" />
            </div>
          ))
        ) : filteredTasks.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">
            <p>No tasks here.</p>
            <button onClick={() => setOpen(true)} className="text-primary hover:underline mt-1">Add one?</button>
          </div>
        ) : (
          filteredTasks.map(task => {
            const assignee = task.assigneeId ? memberMap[task.assigneeId] : null;
            const isOverdue = task.dueDate && task.status !== "done" && new Date(task.dueDate) < new Date();
            return (
              <div
                key={task.id}
                data-testid={`task-row-${task.id}`}
                className="flex items-center gap-4 px-4 py-3 border-b last:border-b-0 hover:bg-muted/20 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className={cn("text-sm text-foreground truncate", task.status === "done" && "line-through text-muted-foreground")}>
                    {task.title}
                  </p>
                  {task.dueDate && (
                    <p className={cn("text-xs mt-0.5", isOverdue ? "text-red-500" : "text-muted-foreground")}>
                      Due {format(new Date(task.dueDate), "MMM d, yyyy")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {assignee && (
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-medium flex items-center justify-center">
                        {assignee.name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs text-muted-foreground hidden sm:block">{assignee.name.split(" ")[0]}</span>
                    </div>
                  )}
                  <span className={cn("text-xs px-2 py-0.5 rounded font-medium capitalize", priorityColors[task.priority])}>
                    {task.priority}
                  </span>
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
                  <button
                    onClick={() => handleDelete(task.id)}
                    data-testid={`button-delete-task-${task.id}`}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Task to {project.name}</DialogTitle>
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
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue /></SelectTrigger>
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
                          <SelectTrigger><SelectValue /></SelectTrigger>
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
                          <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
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
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due Date</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          value={field.value ?? ""}
                          onChange={e => field.onChange(e.target.value || null)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setOpen(false); form.reset(); }}>Cancel</Button>
                <Button type="submit" disabled={createTask.isPending} data-testid="button-submit-task">
                  {createTask.isPending ? "Creating..." : "Add Task"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
