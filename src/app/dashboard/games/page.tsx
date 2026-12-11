'use client';

import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Gamepad2, Play, BookOpen, Sparkles, Trophy } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const games = [
    {
        title: "BOLA MALUCA",
        description: "Teste a sua coordenação! Mova a esfera azul inclinando o dispositivo. Evite os inimigos vermelhos!",
        href: "/dashboard/bola-maluca",
        icon: <Gamepad2 className="w-12 h-12 text-cyan-400" />,
        badge: "Arcade",
        color: "from-cyan-500/20 to-blue-500/20"
    },
    {
        title: "AVENTURAS FANTÁSTICAS",
        description: "Entre num RPG interativo de escolhas. Decida o seu caminho em histórias clássicas de fantasia e mistério.",
        href: "/dashboard/games/aventuras-fantasticas",
        icon: <BookOpen className="w-12 h-12 text-purple-400" />,
        badge: "RPG",
        color: "from-purple-500/20 to-pink-500/20"
    },
    {
        title: "GERADOR DE AVENTURAS (IA)",
        description: "Crie o seu próprio mundo! Descreva uma premissa e deixe a inteligência artificial narrar o seu destino.",
        href: "/dashboard/games/gerador-de-aventuras",
        icon: <Sparkles className="w-12 h-12 text-yellow-400" />,
        badge: "IA Gen",
        color: "from-yellow-500/20 to-orange-500/20"
    }
];

export default function GamesHubPage() {
    const router = useRouter();
    
    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-background">
                <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="icon" onClick={() => router.push('/dashboard')}>
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <div className="flex items-center gap-2">
                                <div className="bg-primary/10 p-1.5 rounded-md">
                                    <Gamepad2 className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-bold tracking-tight hidden sm:block">Central de Entretenimento</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <ThemeToggle />
                            <UserNav />
                        </div>
                    </div>
                </header>

                <main className="flex-1 flex flex-col items-center py-12 px-4">
                    <div className="w-full max-w-5xl space-y-8">
                        <div className="text-center space-y-2">
                            <h2 className="text-3xl font-black uppercase tracking-tight">Sala de Descompressão</h2>
                            <p className="text-muted-foreground max-w-2xl mx-auto">
                                Um espaço para relaxar entre as aulas. Escolha um desafio e teste as suas habilidades ou criatividade.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {games.map((game) => (
                                <Card key={game.title} className="group relative flex flex-col overflow-hidden border-primary/10 hover:border-primary/30 transition-all hover:shadow-2xl hover:shadow-primary/5">
                                     <div className={cn("aspect-[16/10] bg-gradient-to-br flex items-center justify-center transition-transform duration-500 group-hover:scale-105", game.color)}>
                                         <div className="p-6 bg-background/80 rounded-2xl shadow-xl backdrop-blur-sm group-hover:rotate-6 transition-transform">
                                            {game.icon}
                                         </div>
                                         <Badge className="absolute top-4 right-4 bg-background/50 backdrop-blur-md text-foreground font-black text-[10px] uppercase border-none">
                                            {game.badge}
                                         </Badge>
                                    </div>
                                    <CardHeader className="space-y-1">
                                        <CardTitle className="text-xl font-black uppercase tracking-tight group-hover:text-primary transition-colors">{game.title}</CardTitle>
                                        <CardDescription className="text-sm leading-relaxed">{game.description}</CardDescription>
                                    </CardHeader>
                                    <CardFooter className="mt-auto pt-0">
                                        <Button className="w-full h-11 font-black uppercase text-xs tracking-widest shadow-lg shadow-primary/20" onClick={() => router.push(game.href)}>
                                            <Play className="mr-2 h-4 w-4 fill-current" />
                                            Começar Agora
                                        </Button>
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                        
                        <div className="pt-12 text-center">
                            <div className="inline-flex items-center gap-3 px-6 py-3 bg-muted/50 rounded-full border border-primary/5 text-muted-foreground text-xs font-bold uppercase tracking-widest">
                                <Trophy className="h-4 w-4 text-yellow-500" />
                                Novos desafios e conquistas em breve
                            </div>
                        </div>
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}