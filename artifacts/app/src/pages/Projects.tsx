import { useState } from "react";
import { useListProjects, useCreateProject, useDeleteProject, useUpdateProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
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
import { Plus, Trash2, MoreHorizontal, ExternalLink } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const PROJECT_COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6"];

const projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  color: z.string().min(1),
  status: z.enum(["active", "archived"]).default("active"),
});
type ProjectForm = z.infer<typeof projectSchema>;

export default function Projects() {
  const { data: projects, isLoading } = useListProjects();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();
  const updateProject = useUpdateProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: "", description: "", color: "#6366f1", status: "active" },
  });

  const onSubmit = (data: ProjectForm) => {
    createProject.mutate(
      { data: { name: data.name, description: data.description, color: data.color, status: data.status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: "Project created" });
        },
        onError: () => toast({ title: "Failed to create project", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number, name: string) => {
    if (!confirm(`Delete "${name}"? All tasks will be removed.`)) return;
    deleteProject.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          toast({ title: "Project deleted" });
        },
        onError: () => toast({ title: "Failed to delete project", variant: "destructive" }),
      }
    );
  };

  const handleArchive = (id: number, current: "active" | "archived") => {
    updateProject.mutate(
      { id, data: { status: current === "active" ? "archived" : "active" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          toast({ title: current === "active" ? "Project archived" : "Project restored" });
        },
      }
    );
  };

  const active = projects?.filter(p => p.status === "active") ?? [];
  const archived = projects?.filter(p => p.status === "archived") ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Projects</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{projects?.length ?? 0} projects total</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-new-project">
          <Plus className="w-4 h-4 mr-1.5" /> New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border rounded-md p-4">
              <Skeleton className="h-4 w-32 mb-2" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <div className="mb-6">
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">Active</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {active.map(p => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    onDelete={() => handleDelete(p.id, p.name)}
                    onArchive={() => handleArchive(p.id, p.status as "active" | "archived")}
                  />
                ))}
              </div>
            </div>
          )}
          {archived.length > 0 && (
            <div>
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">Archived</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {archived.map(p => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    onDelete={() => handleDelete(p.id, p.name)}
                    onArchive={() => handleArchive(p.id, p.status as "active" | "archived")}
                    dimmed
                  />
                ))}
              </div>
            </div>
          )}
          {projects?.length === 0 && (
            <div className="text-center py-20 text-muted-foreground">
              <p className="text-sm">No projects yet.</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setOpen(true)}>
                Create your first project
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Project</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Project name" data-testid="input-project-name" {...field} />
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
              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Color</FormLabel>
                    <div className="flex gap-2 flex-wrap">
                      {PROJECT_COLORS.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => field.onChange(c)}
                          className={cn("w-6 h-6 rounded-full border-2 transition-transform", field.value === c ? "border-foreground scale-110" : "border-transparent")}
                          style={{ backgroundColor: c }}
                          data-testid={`color-${c}`}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setOpen(false); form.reset(); }}>Cancel</Button>
                <Button type="submit" disabled={createProject.isPending} data-testid="button-submit-project">
                  {createProject.isPending ? "Creating..." : "Create Project"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProjectCard({
  project,
  onDelete,
  onArchive,
  dimmed,
}: {
  project: { id: number; name: string; description: string | null; color: string; status: string };
  onDelete: () => void;
  onArchive: () => void;
  dimmed?: boolean;
}) {
  return (
    <div
      data-testid={`project-card-${project.id}`}
      className={cn("group border rounded-md p-4 bg-card hover:border-primary/30 transition-colors", dimmed && "opacity-60")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0 mt-0.5" style={{ backgroundColor: project.color }} />
          <h3 className="text-sm font-medium text-foreground truncate">{project.name}</h3>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <Link href={`/projects/${project.id}`}>
            <a className="text-muted-foreground hover:text-foreground p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onArchive}>
                {project.status === "active" ? "Archive" : "Restore"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive">Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {project.description && (
        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{project.description}</p>
      )}
    </div>
  );
}
