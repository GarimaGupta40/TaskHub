import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  useGetProject, 
  getGetProjectQueryKey,
  useCreateTask,
  useUpdateProject,
  useListUsers,
  getListUsersQueryKey,
  useAddProjectMember,
  useRemoveProjectMember,
  CreateTaskBodyStatus,
  User
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowLeft, CalendarIcon, Plus, UserPlus, UserMinus, ShieldAlert, CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const taskSchema = z.object({
  title: z.string().min(1, "Title required"),
  description: z.string().optional(),
  assignedUserId: z.coerce.number().optional().nullable(),
  status: z.nativeEnum(CreateTaskBodyStatus).default(CreateTaskBodyStatus.pending),
  dueDate: z.date().optional().nullable(),
});

export default function ProjectDetail() {
  const params = useParams();
  const projectId = Number(params.id);
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);

  const { data: project, isLoading } = useGetProject(projectId, {
    query: {
      enabled: !!projectId,
      queryKey: getGetProjectQueryKey(projectId)
    }
  });

  const { data: users } = useListUsers({
    query: {
      queryKey: getListUsersQueryKey(),
      enabled: isAdmin
    }
  });

  const createTaskMutation = useCreateTask({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        toast({ title: "Task added to sequence" });
        setIsTaskDialogOpen(false);
        taskForm.reset();
      }
    }
  });

  const addMemberMutation = useAddProjectMember({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        toast({ title: "Operative added to project" });
      }
    }
  });

  const removeMemberMutation = useRemoveProjectMember({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        toast({ title: "Operative removed" });
      }
    }
  });

  const taskForm = useForm<z.infer<typeof taskSchema>>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      status: CreateTaskBodyStatus.pending,
    },
  });

  function onTaskSubmit(values: z.infer<typeof taskSchema>) {
    createTaskMutation.mutate({
      projectId,
      data: {
        ...values,
        dueDate: values.dueDate ? values.dueDate.toISOString() : null,
      } as any // API type mismatch mitigation
    });
  }

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'completed': return "bg-green-500/10 text-green-500 border-green-500/20";
      case 'in_progress': return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default: return "bg-zinc-500/10 text-zinc-500 border-zinc-500/20";
    }
  };

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-12 w-64 mb-8" /><Skeleton className="h-96 w-full" /></div>;
  }

  if (!project) {
    return <div className="p-8 text-center">Project not found</div>;
  }

  const availableUsers = users?.filter(u => !project.members.find(pm => pm.id === u.id)) || [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/projects">
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{project.name}</h1>
            <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 font-mono text-xs uppercase">
              ID: {project.id}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        {/* Main Content Area */}
        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader className="pb-3 border-b border-border/50">
              <div className="flex items-center justify-between">
                <CardTitle>Task Sequence</CardTitle>
                {isAdmin && (
                  <Dialog open={isTaskDialogOpen} onOpenChange={setIsTaskDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="h-8 text-xs">
                        <Plus className="mr-1 h-3 w-3" /> Add Task
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>New Task Assignment</DialogTitle>
                      </DialogHeader>
                      <Form {...taskForm}>
                        <form onSubmit={taskForm.handleSubmit(onTaskSubmit)} className="space-y-4">
                          <FormField
                            control={taskForm.control}
                            name="title"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Title</FormLabel>
                                <FormControl><Input {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={taskForm.control}
                            name="description"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Details</FormLabel>
                                <FormControl><Textarea {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={taskForm.control}
                              name="assignedUserId"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Assign To</FormLabel>
                                  <Select 
                                    onValueChange={(v) => field.onChange(v === "none" ? null : Number(v))} 
                                    value={field.value ? String(field.value) : "none"}
                                  >
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="Unassigned" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="none">Unassigned</SelectItem>
                                      {project.members.map(m => (
                                        <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={taskForm.control}
                              name="dueDate"
                              render={({ field }) => (
                                <FormItem className="flex flex-col pt-2">
                                  <FormLabel className="mb-1">Due Date</FormLabel>
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <FormControl>
                                        <Button
                                          variant={"outline"}
                                          className={cn("w-full pl-3 text-left font-normal", !field.value && "text-muted-foreground")}
                                        >
                                          {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                        </Button>
                                      </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                      <Calendar
                                        mode="single"
                                        selected={field.value || undefined}
                                        onSelect={field.onChange}
                                        initialFocus
                                      />
                                    </PopoverContent>
                                  </Popover>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                          <DialogFooter>
                            <Button type="submit" disabled={createTaskMutation.isPending}>
                              Save Task
                            </Button>
                          </DialogFooter>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </CardHeader>
            <div className="divide-y divide-border/50">
              {project.tasks && project.tasks.length > 0 ? (
                project.tasks.map(task => (
                  <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/50 transition-colors">
                    <div className="space-y-1">
                      <Link href={`/tasks/${task.id}`}>
                        <div className="font-medium hover:text-primary cursor-pointer">{task.title}</div>
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {task.assignedUserName ? (
                          <span className="flex items-center gap-1 bg-muted px-2 py-0.5 rounded-sm">
                            <span className="w-2 h-2 rounded-full bg-primary"></span>
                            {task.assignedUserName}
                          </span>
                        ) : (
                          <span className="italic">Unassigned</span>
                        )}
                        {task.dueDate && (
                          <span className={`flex items-center gap-1 ${task.isOverdue ? 'text-destructive font-medium' : ''}`}>
                            <Clock className="h-3 w-3" />
                            {format(new Date(task.dueDate), 'MMM d')}
                          </span>
                        )}
                      </div>
                    </div>
                    <Badge variant="outline" className={getStatusColor(task.status)}>
                      {task.status.replace('_', ' ').toUpperCase()}
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-muted-foreground">No tasks generated.</div>
              )}
            </div>
          </Card>
        </div>

        {/* Sidebar Area */}
        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm">Project Brief</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 text-sm">
              {project.description || <span className="text-muted-foreground italic">No details provided.</span>}
              <div className="mt-4 pt-4 border-t border-border/50 text-xs text-muted-foreground">
                Created: {format(new Date(project.createdAt), 'PP')}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader className="pb-3 border-b border-border/50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Assigned Operatives</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-3">
                {project.members.map(member => (
                  <div key={member.id} className="flex items-center justify-between group">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                        {member.name.charAt(0)}
                      </div>
                      <span className="text-sm font-medium">{member.name}</span>
                    </div>
                    {isAdmin && project.ownerId !== member.id && (
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="h-6 w-6 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => removeMemberMutation.mutate({ projectId, data: { userId: member.id } })}
                      >
                        <UserMinus className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {isAdmin && availableUsers.length > 0 && (
                <div className="pt-4 border-t border-border/50">
                  <Select onValueChange={(val) => {
                    addMemberMutation.mutate({ projectId, data: { userId: Number(val) } });
                  }}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Add Operative..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableUsers.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
