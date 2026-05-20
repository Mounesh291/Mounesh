import { useState } from "react";
import { useListMembers, useCreateMember, useDeleteMember, useUpdateMember, getListMembersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const memberSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email required"),
  role: z.enum(["owner", "admin", "member"]),
});
type MemberForm = z.infer<typeof memberSchema>;

const roleColors: Record<string, string> = {
  owner: "bg-purple-100 text-purple-700",
  admin: "bg-blue-100 text-blue-700",
  member: "bg-slate-100 text-slate-600",
};

export default function Members() {
  const { data: members, isLoading } = useListMembers();
  const createMember = useCreateMember();
  const deleteMember = useDeleteMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const form = useForm<MemberForm>({
    resolver: zodResolver(memberSchema),
    defaultValues: { name: "", email: "", role: "member" },
  });

  const onSubmit = (data: MemberForm) => {
    createMember.mutate(
      { data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: "Member added" });
        },
        onError: () => toast({ title: "Failed to add member", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number, name: string) => {
    if (!confirm(`Remove ${name} from the team?`)) return;
    deleteMember.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          toast({ title: "Member removed" });
        },
        onError: () => toast({ title: "Failed to remove member", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Team</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{members?.length ?? 0} members</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-add-member">
          <Plus className="w-4 h-4 mr-1.5" /> Add Member
        </Button>
      </div>

      <div className="border rounded-md bg-card overflow-hidden">
        <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-0 text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-2 border-b bg-muted/40">
          <span>Name</span>
          <span>Email</span>
          <span>Role</span>
          <span />
        </div>
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-4 py-3 border-b last:border-b-0">
              <Skeleton className="h-4 w-full" />
            </div>
          ))
        ) : members?.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">
            <p>No team members yet.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setOpen(true)}>
              Add your first member
            </Button>
          </div>
        ) : (
          members?.map((m) => (
            <div
              key={m.id}
              data-testid={`member-row-${m.id}`}
              className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-4 px-4 py-3 border-b last:border-b-0 hover:bg-muted/20 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={m.name} avatarUrl={m.avatarUrl} />
                <span className="text-sm text-foreground truncate">{m.name}</span>
              </div>
              <span className="text-sm text-muted-foreground truncate">{m.email}</span>
              <span className={cn("text-xs px-2 py-0.5 rounded font-medium capitalize", roleColors[m.role])}>
                {m.role}
              </span>
              <button
                onClick={() => handleDelete(m.id, m.name)}
                data-testid={`button-delete-member-${m.id}`}
                className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Member</DialogTitle>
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
                      <Input placeholder="Full name" data-testid="input-member-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="email@company.com" data-testid="input-member-email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-member-role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="owner">Owner</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="member">Member</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setOpen(false); form.reset(); }}>Cancel</Button>
                <Button type="submit" disabled={createMember.isPending} data-testid="button-submit-member">
                  {createMember.isPending ? "Adding..." : "Add Member"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  if (avatarUrl) return <img src={avatarUrl} alt={name} className="w-7 h-7 rounded-full object-cover" />;
  return (
    <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-medium flex items-center justify-center flex-shrink-0">
      {name.slice(0, 2).toUpperCase()}
    </div>
  );
}
