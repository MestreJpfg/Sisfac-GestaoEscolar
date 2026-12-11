
'use client';

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { DashboardLayoutMode } from "@/app/dashboard/page";
import { Badge } from "./ui/badge";
import { useRouter } from "next/navigation";

interface StatCardProps {
    title: string;
    value: number | string | React.ReactNode;
    icon: React.ElementType;
    description?: string;
    href?: string;
    layoutMode?: DashboardLayoutMode;
    color?: string;
}

export default function StatCard({ 
    title, 
    value, 
    icon: Icon, 
    description, 
    href,
    layoutMode = 'default',
    color = "from-primary/10 to-primary/5"
}: StatCardProps) {
  const router = useRouter();

  const handleNavigate = () => {
    if (href) router.push(href);
  };
  
  if (layoutMode === 'compact') {
    return (
        <Card 
            className="relative overflow-hidden group hover:border-primary/40 transition-all border-primary/10 h-auto bg-card cursor-pointer hover:scale-[1.02] active:scale-[0.98] shadow-sm"
            onClick={handleNavigate}
        >
            <CardContent className="p-3 relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 overflow-hidden w-full">
                    <div className="bg-primary/10 p-1.5 rounded-md group-hover:bg-primary/20 transition-colors shrink-0">
                        <Icon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <div className="flex flex-col overflow-hidden">
                        <span className="text-[8px] font-black uppercase text-muted-foreground tracking-tighter leading-none mb-0.5 truncate pr-6">{title}</span>
                        <div className="text-sm font-black tracking-tight leading-none text-foreground">{value}</div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
  }

  if (layoutMode === 'detailed') {
    return (
        <Card 
            className="group relative flex flex-col overflow-hidden border-primary/10 hover:border-primary/40 transition-all hover:shadow-2xl hover:shadow-primary/10 bg-card cursor-pointer hover:scale-[1.02] active:scale-[0.98] rounded-2xl"
            onClick={handleNavigate}
        >
            <div className={cn("aspect-[16/7] bg-gradient-to-br flex items-center justify-center transition-transform duration-700 group-hover:scale-110", color)}>
                <div className="p-5 bg-background/90 rounded-2xl shadow-xl backdrop-blur-md group-hover:rotate-3 transition-transform border border-white/10 z-10">
                   <Icon className="w-10 h-10 text-primary" />
                </div>
                
                {/* Rótulo de Valor Integrado ao Topo Direito */}
                <Badge 
                    variant="outline" 
                    className="absolute top-4 right-4 bg-background/60 backdrop-blur-xl text-foreground font-black text-[11px] uppercase border-white/10 px-4 h-7 shadow-lg z-10 tracking-widest"
                >
                   {value}
                </Badge>
                
                {/* Efeito de Overlay Arcade */}
                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>

            <CardHeader className="space-y-1.5 p-6 bg-muted/5">
                <CardTitle className="text-2xl font-black uppercase tracking-tighter group-hover:text-primary transition-colors duration-300">
                    {title}
                </CardTitle>
                <p className="text-[10px] leading-relaxed font-bold text-muted-foreground/50 uppercase tracking-[0.2em]">
                    {description}
                </p>
            </CardHeader>
            
            <div className="absolute inset-0 border-2 border-primary/0 group-hover:border-primary/20 transition-colors pointer-events-none rounded-2xl" />
        </Card>
    );
  }

  // Layout Padrão
  return (
    <Card 
        className="relative overflow-hidden group hover:shadow-lg transition-all border-primary/10 h-full bg-card cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
        onClick={handleNavigate}
    >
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
      
      <CardContent className="relative z-10 px-6 pb-6">
        <div className="text-3xl font-black tracking-tight text-foreground">{value}</div>
        {description && (
          <p className="text-[10px] font-bold uppercase text-muted-foreground/60 mt-1 line-clamp-1 tracking-tighter">
            {description}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
