import { useAuth } from "@/hooks/use-auth";
import { useParams, Link, useLocation } from "wouter";
import { format } from "date-fns";
import { 
  useGetTask, 
  getGetTaskQueryKey,
  useUpdateTaskStatus,
  UpdateTaskStatusBodyStatus,
  useDeleteTask
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Clock, Trash2, CheckCircle2, AlertTriangle, FileText } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function TaskDetail() {
  const params = useParams();
  const taskId = Number(params.id);
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: task, isLoading } = useGetTask(taskId, {
    query: {
      enabled: !!taskId,
      queryKey: getGetTaskQueryKey(taskId)
    }
  });

  const updateStatusMutation = useUpdateTaskStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(taskId) });
        toast({ title: "Status Updated" });
      }
    }
  });

  const deleteMutation = useDeleteTask({
    mutation: {
      onSuccess: () => {
        toast({ title: "Task Terminated" });
        if (task?.projectId) {
          setLocation(`/projects/${task.projectId}`);
        } else {
          setLocation("/dashboard");
        }
      }
    }
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'completed': return "bg-green-500/10 text-green-500 border-green-500/20";
      case 'in_progress': return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      default: return "bg-zinc-500/10 text-zinc-500 border-zinc-500/20";
    }
  };

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-8 w-1/3 mb-4" /><Skeleton className="h-64 w-full max-w-2xl" /></div>;
  }

  if (!task) {
    return <div className="p-8 text-center text-muted-foreground">Task not found</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href={`/projects/${task.projectId}`}>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="text-sm font-medium text-muted-foreground tracking-wide uppercase flex items-center gap-2">
          {task.projectName} 
          <span className="text-border">/</span>
          Task {task.id}
        </div>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50 shadow-lg overflow-hidden relative">
        {task.status === 'completed' && (
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
            <CheckCircle2 className="h-48 w-48 text-green-500" />
          </div>
        )}
        
        <CardHeader className="pb-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <CardTitle className="text-2xl sm:text-3xl leading-tight">
              {task.title}
            </CardTitle>
            
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="outline" className={`${getStatusColor(task.status)} font-mono uppercase px-3 py-1`}>
                {task.status.replace('_', ' ')}
              </Badge>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-8">
          {/* Metadata Bar */}
          <div className="flex flex-wrap items-center gap-6 py-4 border-y border-border/50 bg-muted/10 -mx-6 px-6">
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Assigned To</div>
              <div className="font-medium flex items-center gap-2">
                {task.assignedUserName ? (
                  <>
                    <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center text-[10px] text-primary font-bold">
                      {task.assignedUserName.charAt(0)}
                    </div>
                    {task.assignedUserName}
                  </>
                ) : (
                  <span className="text-muted-foreground italic">Unassigned</span>
                )}
              </div>
            </div>
            
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Due Date</div>
              <div className={`font-medium flex items-center gap-1.5 ${task.isOverdue && task.status !== 'completed' ? 'text-destructive' : ''}`}>
                <Clock className="h-4 w-4 opacity-70" />
                {task.dueDate ? format(new Date(task.dueDate), 'PPP') : 'No deadline'}
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <FileText className="h-4 w-4" /> Parameters
            </div>
            <div className="bg-muted/30 p-4 rounded-lg text-sm leading-relaxed whitespace-pre-wrap border border-border/30">
              {task.description || <span className="italic text-muted-foreground opacity-70">No additional parameters provided.</span>}
            </div>
          </div>
        </CardContent>

        <CardFooter className="bg-muted/20 border-t border-border/50 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="text-sm font-medium">Update Status:</div>
            <Select 
              value={task.status} 
              onValueChange={(val: UpdateTaskStatusBodyStatus) => {
                updateStatusMutation.mutate({ taskId, data: { status: val } });
              }}
              disabled={updateStatusMutation.isPending}
            >
              <SelectTrigger className="w-[160px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isAdmin && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" className="w-full sm:w-auto">
                  <Trash2 className="h-4 w-4 mr-2" /> Terminate Task
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action is permanent. The task data will be purged from the system.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={() => deleteMutation.mutate({ taskId })}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Confirm Termination
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
