import { useAuth } from "@/hooks/use-auth";
import { format } from "date-fns";
import { useListUsers, getListUsersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, User as UserIcon } from "lucide-react";

export default function Users() {
  const { isAdmin } = useAuth();

  const { data: users, isLoading } = useListUsers({
    query: {
      enabled: isAdmin,
      queryKey: getListUsersQueryKey()
    }
  });

  if (!isAdmin) {
    return null; // Protected route handles redirect
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Personnel Roster</h1>
        <p className="text-muted-foreground">Directory of all authorized operatives in the system.</p>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50 overflow-hidden">
        <CardHeader className="bg-muted/20 border-b border-border/50">
          <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">System Users</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border/50">
            {isLoading ? (
              Array(5).fill(0).map((_, i) => (
                <div key={i} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-md" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                </div>
              ))
            ) : users && users.length > 0 ? (
              users.map(user => (
                <div key={user.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center text-primary font-bold shadow-inner shrink-0">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-medium flex items-center gap-2">
                        {user.name}
                        {user.role === 'admin' && <Shield className="h-3 w-3 text-primary" />}
                      </div>
                      <div className="text-sm text-muted-foreground font-mono">{user.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 sm:justify-end">
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      Joined {format(new Date(user.createdAt), 'MMM yyyy')}
                    </div>
                    <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="uppercase text-[10px] tracking-wider w-20 justify-center">
                      {user.role}
                    </Badge>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground">No personnel records found.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
