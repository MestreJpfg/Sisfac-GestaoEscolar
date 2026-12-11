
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
        <Card className="relative overflow-hidden group hover:border-primary/40 transition-all border-primary/10 h-auto bg-card">
            <CardContent className="p-3 relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 overflow-hidden">
                    <div className="bg-primary/10 p-1.5 rounded-md group-hover:bg-primary/20 transition-colors shrink-0">
                        <Icon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <div className="flex flex-col overflow-hidden">
                        <span className="text-[8px] font-black uppercase text-muted-foreground tracking-tighter leading-none mb-0.5 truncate">{title}</span>
                        <div className="text-sm font-black tracking-tight leading-none text-foreground">{value}</div>
                    </div>
                </div>
                <div className="shrink-0 flex items-center">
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
                <div className="p-4 bg-background/90 rounded-2xl shadow-xl backdrop-blur-sm group-hover:rotate-3 transition-transform border border-white/10">
                   <Icon className="w-8 h-8 text-primary" />
                </div>
                <Badge variant="outline" className="absolute top-3 right-3 bg-background/50 backdrop-blur-md text-foreground font-black text-[10px] uppercase border-none px-3 h-6 shadow-sm">
                   {value}
                </Badge>
            </div>
            <CardHeader className="space-y-1 p-5 pb-0">
                <CardTitle className="text-xl font-black uppercase tracking-tight group-hover:text-primary transition-colors">{title}</CardTitle>
                <p className="text-[10px] leading-relaxed font-bold text-muted-foreground/60 uppercase tracking-widest">{description}</p>
            </CardHeader>
            <CardFooter className="mt-auto pt-6 p-5">
                <div className="w-full">
                    {action}
                </div>
            </CardFooter>
            {/* Efeito de brilho no hover */}
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/0 via-primary/0 to-primary/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        </Card>
    );
  }

  // Default Layout
  return (
    <Card className="relative overflow-hidden group hover:shadow-md transition-all border-primary/10 h-full bg-card">
      {/* Ícone de Fundo (Marca d'água) */}
      <div className="absolute -right-4 -bottom-4 text-primary/5 group-hover:text-primary/10 transition-colors pointer-events-none">
        <Icon className="h-24 w-24" />
      </div>
      
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10 pr-12 p-6">
        <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
          {title}
        </CardTitle>
        <div className="p-2 rounded-lg bg-primary/5 group-hover:bg-primary/10 transition-colors">
            <Icon className="h-4 w-4 text-primary/40 group-hover:text-primary transition-colors" />
        </div>
      </CardHeader>
      
      <CardContent className="relative z-10 px-6">
        <div className="text-3xl font-black tracking-tight text-foreground">{value}</div>
        {description && (
          <p className="text-[10px] font-bold uppercase text-muted-foreground/60 mt-1 line-clamp-1 tracking-tighter">
            {description}
          </p>
        )}
      </CardContent>
      
      {action && (
        <CardFooter className="relative z-10 pt-4 pb-6 px-6">
            <div className="w-full">
                {action}
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
