import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { format } from "date-fns";
import { 
  useGetDashboardSummary, 
  getGetDashboardSummaryQueryKey,
  useGetMyTasks,
  getGetMyTasksQueryKey,
  useGetOverdueTasks,
  getGetOverdueTasksQueryKey,
  GetMyTasksStatus,
  useUpdateTaskStatus,
  UpdateTaskStatusBodyStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, CheckCircle2, Clock, FolderKanban, ListTodo, AlertTriangle, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [taskFilter, setTaskFilter] = useState<GetMyTasksStatus | "all">("all");

  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary({
    query: {
      queryKey: getGetDashboardSummaryQueryKey()
    }
  });

  const { data: myTasks, isLoading: loadingTasks } = useGetMyTasks({
    query: {
      ...(taskFilter !== "all" ? { status: taskFilter } : {}),
    }
  }, {
    query: {
      queryKey: getGetMyTasksQueryKey({ ...(taskFilter !== "all" ? { status: taskFilter } : {}) })
    }
  });

  const { data: overdueTasks, isLoading: loadingOverdue } = useGetOverdueTasks({
    query: {
      queryKey: getGetOverdueTasksQueryKey()
    }
  });

  const updateStatusMutation = useUpdateTaskStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMyTasksQueryKey({}) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetOverdueTasksQueryKey() });
        toast({ title: "Task updated" });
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

  const getStatusLabel = (status: string) => {
    return status.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Welcome, {user?.name}</h1>
        <p className="text-muted-foreground">Here is your command overview for today.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card/50 backdrop-blur-sm border-border/50 shadow-sm transition-all hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Assigned</CardTitle>
            <ListTodo className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.myTasks || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50 shadow-sm transition-all hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.inProgressTasks || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50 shadow-sm transition-all hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.overdueTasks || 0}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur-sm border-border/50 shadow-sm transition-all hover:shadow-md hover:border-primary/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loadingSummary ? <Skeleton className="h-8 w-12" /> : summary?.totalProjects || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 md:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Your Tasks</h2>
            <Select value={taskFilter} onValueChange={(v: any) => setTaskFilter(v)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tasks</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <div className="divide-y divide-border/50">
              {loadingTasks ? (
                Array(3).fill(0).map((_, i) => (
                  <div key={i} className="p-4 flex gap-4">
                    <Skeleton className="h-12 w-full" />
                  </div>
                ))
              ) : myTasks && myTasks.length > 0 ? (
                myTasks.map((task) => (
                  <div key={task.id} className="p-4 flex items-start justify-between hover:bg-muted/50 transition-colors group">
                    <div className="space-y-1">
                      <Link href={`/tasks/${task.id}`}>
                        <span className="font-medium hover:text-primary cursor-pointer transition-colors">
                          {task.title}
                        </span>
                      </Link>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="bg-muted px-2 py-0.5 rounded-sm">{task.projectName}</span>
                        {task.dueDate && (
                          <span className={`flex items-center gap-1 ${task.isOverdue ? 'text-destructive font-medium' : ''}`}>
                            <Clock className="h-3 w-3" />
                            {format(new Date(task.dueDate), 'MMM d, yyyy')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={getStatusColor(task.status)}>
                        {getStatusLabel(task.status)}
                      </Badge>
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                        {task.status !== 'completed' && (
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="h-8 w-8 p-0 text-green-500 hover:text-green-600 hover:bg-green-500/10"
                            onClick={() => updateStatusMutation.mutate({ 
                              taskId: task.id, 
                              data: { status: 'completed' } 
                            })}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                        )}
                        <Link href={`/tasks/${task.id}`}>
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
                  <CheckCircle2 className="h-8 w-8 opacity-20" />
                  <p>No tasks matching this filter.</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight text-destructive flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Needs Attention
          </h2>
          
          <Card className="border-destructive/20 bg-destructive/5 backdrop-blur-sm">
            <div className="divide-y divide-destructive/10">
              {loadingOverdue ? (
                <div className="p-4"><Skeleton className="h-8 w-full" /></div>
              ) : overdueTasks && overdueTasks.length > 0 ? (
                overdueTasks.map((task) => (
                  <div key={task.id} className="p-4 space-y-2 hover:bg-destructive/10 transition-colors">
                    <Link href={`/tasks/${task.id}`}>
                      <div className="font-medium hover:underline cursor-pointer">{task.title}</div>
                    </Link>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{task.projectName}</span>
                      <span className="text-destructive font-medium">
                        Due: {task.dueDate ? format(new Date(task.dueDate), 'MMM d') : 'Unknown'}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-sm text-muted-foreground">
                  No overdue tasks. All clear.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
