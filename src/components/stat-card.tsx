
'use client';

import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { DashboardLayoutMode } from "@/app/dashboard/page";
import { Badge } from "./ui/badge";

interface StatCardProps {
    title: string;
    value: number | string | React.ReactNode;
    icon: React.ElementType;
    description?: string;
    action?: React.ReactNode;
    layoutMode?: DashboardLayoutMode;
    color?: string;
}

export default function StatCard({ 
    title, 
    value, 
    icon: Icon, 
    description, 
    action, 
    layoutMode = 'default',
    color = "from-primary/10 to-primary/5"
}: StatCardProps) {
  
  if (layoutMode === 'compact') {
    return (
        <Card className="relative overflow-hidden group hover:border-primary/40 transition-all border-primary/10 h-auto">
            <CardContent className="p-3 relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="bg-primary/10 p-2 rounded-md group-hover:bg-primary/20 transition-colors">
                        <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[9px] font-black uppercase text-muted-foreground tracking-tighter leading-none mb-0.5">{title}</span>
                        <div className="text-base font-black tracking-tight leading-none">{value}</div>
                    </div>
                </div>
                <div className="shrink-0 scale-75 origin-right">
                    {action}
                </div>
            </CardContent>
        </Card>
    );
  }

  if (layoutMode === 'detailed') {
    return (
        <Card className="group relative flex flex-col overflow-hidden border-primary/10 hover:border-primary/40 transition-all hover:shadow-2xl hover:shadow-primary/5 bg-card">
            <div className={cn("aspect-[16/6] bg-gradient-to-br flex items-center justify-center transition-transform duration-500 group-hover:scale-105", color)}>
                <div className="p-4 bg-background/80 rounded-xl shadow-xl backdrop-blur-sm group-hover:rotate-6 transition-transform">
                   <Icon className="w-8 h-8 text-primary" />
                </div>
                <Badge variant="outline" className="absolute top-3 right-3 bg-background/50 backdrop-blur-md text-foreground font-black text-[9px] uppercase border-none px-2 h-5">
                   {value}
                </Badge>
            </div>
            <CardHeader className="space-y-1 p-4 pb-0">
                <CardTitle className="text-lg font-black uppercase tracking-tight group-hover:text-primary transition-colors">{title}</CardTitle>
                <p className="text-[11px] leading-relaxed font-bold text-muted-foreground/60 uppercase">{description}</p>
            </CardHeader>
            <CardFooter className="mt-auto pt-4 p-4">
                <div className="w-full">
                    {action}
                </div>
            </CardFooter>
        </Card>
    );
  }

  // Default Layout
  return (
    <Card className="relative overflow-hidden group hover:shadow-md transition-all border-primary/10 h-full">
      {/* Ícone de Fundo (Marca d'água) */}
      <div className="absolute -right-4 -bottom-4 text-primary/5 group-hover:text-primary/10 transition-colors pointer-events-none">
        <Icon className="h-24 w-24" />
      </div>
      
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10 pr-12">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-5 w-5 text-primary/40 group-hover:text-primary transition-colors" />
      </CardHeader>
      
      <CardContent className="relative z-10">
        <div className="text-3xl font-bold tracking-tight">{value}</div>
        {description && (
          <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
            {description}
          </p>
        )}
      </CardContent>
      
      {action && (
        <CardFooter className="relative z-10 pt-2 pb-4">
            <div className="w-full">
                {action}
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
