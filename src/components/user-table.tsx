'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "./ui/card";
import { User, Search, Edit, ArrowUpDown, Loader2, Trash2, CheckCircle2, Clock } from "lucide-react";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";

export interface SortConfig {
  key: string;
  direction: 'ascending' | 'descending';
}

interface UserTableProps {
  users: any[];
  profiles: any[];
  onEdit: (user: any) => void;
  onDelete: (user: any) => void;
  onSort: (key: string) => void;
  sortConfig: SortConfig;
}

const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    const names = name.split(' ');
    if (names.length > 1) {
      return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
};

const isColorLight = (hexColor: string) => {
    if (!hexColor) return false;
    const color = hexColor.charAt(0) === '#' ? hexColor.substring(1, 7) : hexColor;
    const r = parseInt(color.substring(0, 2), 16);
    const g = parseInt(color.substring(2, 4), 16);
    const b = parseInt(color.substring(4, 6), 16);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 155;
};


export default function UserTable({ users, profiles, onEdit, onDelete, onSort, sortConfig }: UserTableProps) {
  
  const SortableHeader = ({ sortKey, children, className }: { sortKey: string, children: React.ReactNode, className?: string }) => {
    const isSorted = sortConfig.key === sortKey;
    
    return (
        <TableHead className={cn("text-left", className)}>
            <Button variant="ghost" onClick={() => onSort(sortKey)} className="px-2 py-1 h-auto -ml-2 font-black uppercase text-[10px] tracking-widest text-muted-foreground/60">
                {children}
                <ArrowUpDown className={cn("ml-2 h-3 w-3 opacity-30", isSorted && "opacity-100 text-primary")} />
            </Button>
        </TableHead>
    );
  }
  
  if (users.length === 0) {
    return (
      <Card className="border-dashed bg-muted/5">
        <CardContent className="p-12 text-center">
          <Search className="mx-auto h-12 w-12 text-muted-foreground/20" />
          <p className="mt-4 text-sm font-bold uppercase tracking-widest text-muted-foreground">Nenhum utilizador filtrado</p>
        </CardContent>
      </Card>
    );
  }

  const findProfile = (profileId: string) => {
    return profiles.find(p => p.id === profileId);
  };

  return (
    <Card className="border-primary/10 shadow-md overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <SortableHeader sortKey="name">Utilizador</SortableHeader>
                <SortableHeader sortKey="profileId">Cargo / Nível</SortableHeader>
                <TableHead className="text-center font-black uppercase text-[10px] tracking-widest text-muted-foreground/60">Estado Perfil</TableHead>
                <SortableHeader sortKey="createdAt" className="hidden lg:table-cell text-center">Registado em</SortableHeader>
                <TableHead className="text-right pr-6 font-black uppercase text-[10px] tracking-widest text-muted-foreground/60">Gestão</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const profile = findProfile(user.profileId);
                const profileName = profile ? profile.name : user.profileId;
                const profileColor = profile ? profile.color : '#808080';
                const textColor = isColorLight(profileColor) ? 'text-black' : 'text-white';
                const isCompleted = user.profileCompleted === true;

                return (
                    <TableRow key={user.uid} className="hover:bg-primary/5 transition-colors border-primary/5 group">
                    <TableCell className="py-4">
                        <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
                                <AvatarImage src={user.photoURL} alt={user.name} />
                                <AvatarFallback className="bg-primary/10 text-primary font-black">{getInitials(user.name)}</AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                                <span className="font-bold text-sm uppercase group-hover:text-primary transition-colors">{user.name || 'Sem Nome'}</span>
                                <span className="text-[10px] text-muted-foreground font-mono">{user.email}</span>
                            </div>
                        </div>
                    </TableCell>
                    <TableCell>
                        <Badge 
                            className={cn("font-black text-[9px] uppercase border-none", textColor)}
                            style={{ backgroundColor: profileColor }}
                        >
                            {profileName || 'Utilizador'}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        {isCompleted ? (
                             <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700 font-bold text-[9px] uppercase gap-1 px-2">
                                <CheckCircle2 className="h-2.5 w-2.5" /> Completo
                             </Badge>
                        ) : (
                            <Badge variant="outline" className="border-orange-200 bg-orange-50 text-orange-700 font-bold text-[9px] uppercase gap-1 px-2">
                                <Clock className="h-2.5 w-2.5" /> Pendente
                             </Badge>
                        )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-center">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">
                             {user.createdAt ? format(new Date(user.createdAt), "dd/MM/yyyy", { locale: ptBR }) : '---'}
                        </span>
                    </TableCell>
                    <TableCell className="text-right pr-4">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => onEdit(user)} className="h-8 w-8 text-primary hover:bg-primary/10">
                              <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => onDelete(user)} className="h-8 w-8 text-destructive hover:bg-destructive/10">
                              <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                    </TableCell>
                    </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
