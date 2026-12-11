
'use client';

import { useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, BookOpen, Dices, Heart, Star, Sword, Wand2, Sparkles, Swords, Search, Rocket, Tornado, Info, Droplet, ShieldCheck, Play } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { gamebooks, type Gamebook, type StoryNode, type Choice } from '@/lib/gamebooks';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type GameState = 'setup' | 'playing' | 'end' | 'combat' | 'test_luck' | 'cast_spell';

interface PlayerStats {
    skill: number;
    stamina: number;
    luck: number;
}

interface CurrentCombat {
    enemyName: string;
    player: PlayerStats;
    enemy: PlayerStats;
    canFlee: boolean;
    fleeTo: string | number | null;
}

interface CombatRoundResult {
    playerRoll: number;
    enemyRoll: number;
    playerAttack: number;
    enemyAttack: number;
    winner: 'player' | 'enemy' | 'draw';
    damage: number;
    isLucky: boolean | null;
}

export default function AventurasFantasticasPage() {
    const router = useRouter();
    const { toast } = useToast();

    const [gameState, setGameState] = useState<GameState>('setup');
    const [selectedBook, setSelectedBook] = useState<Gamebook | null>(null);
    const [currentNodeId, setCurrentNodeId] = useState<string | number>('start');
    
    const [playerStats, setPlayerStats] = useState<PlayerStats>({ skill: 0, stamina: 0, luck: 0 });
    const [initialPlayerStats, setInitialPlayerStats] = useState<PlayerStats>({ skill: 0, stamina: 0, luck: 0 });
    const [inventory, setInventory] = useState<string[]>([]);
    
    const [currentCombat, setCurrentCombat] = useState<CurrentCombat | null>(null);
    const [combatRoundResult, setCombatRoundResult] = useState<CombatRoundResult | null>(null);
    const [combatLog, setCombatLog] = useState<string[]>([]);
    const [luckTest, setLuckTest] = useState<Choice | null>(null);
    const [hasTestedLuckThisRound, setHasTestedLuckThisRound] = useState(false);
    const [spellContext, setSpellContext] = useState<StoryNode | null>(null);

    const processNode = useCallback((nodeId: string | number, book: Gamebook | null = selectedBook) => {
        if (!book) return;
        const node = book.nodes[nodeId];
        if (!node) return;

        setCurrentNodeId(nodeId);
        let currentStamina = playerStats.stamina;

        if (node.staminaChange) {
            currentStamina += node.staminaChange;
            setPlayerStats(prev => ({...prev, stamina: Math.max(0, prev.stamina + node.staminaChange!)}));
            toast({ title: `${book.player_stats.stamina_name} alterada!` });
        }
        if (node.getItems) {
            setInventory(prev => [...new Set([...prev, ...node.getItems!])]);
            toast({ title: "Itens Adicionados!" });
        }
        
        if (currentStamina <= 0) {
            setGameState('end');
            return;
        }

        if (node.event === 'combat' && node.combat) {
            setCurrentCombat({
                enemyName: node.combat.enemy,
                player: { ...playerStats },
                enemy: { skill: node.combat.skill, stamina: node.combat.stamina, luck: 0 },
                canFlee: node.combat.can_flee || false,
                fleeTo: node.combat.flee_to || null
            });
            setCombatLog([`Você encontra: ${node.combat.enemy}!`]);
            setGameState('combat');
        } else if (node.autoNavigate) {
             setTimeout(() => processNode(node.autoNavigate!.to, book), 500);
        } else if (node.event === 'test_luck' && node.choices) {
            setLuckTest(node.choices[0]);
            setGameState('test_luck');
        } else if (node.event === 'cast_spell') {
            setSpellContext(node);
            setGameState('cast_spell');
        } else if (!node.choices || node.choices.length === 0) {
            setGameState('end');
        } else {
            setGameState('playing');
        }

    }, [selectedBook, playerStats, toast]);

    const startGame = useCallback((bookKey: keyof typeof gamebooks) => {
        const book = gamebooks[bookKey];
        setSelectedBook(book);
        setCurrentNodeId('start');

        const initialStats = {
            skill: book.player_stats.initial_skill,
            stamina: book.player_stats.initial_stamina,
            luck: book.player_stats.initial_luck
        };
        setPlayerStats(initialStats);
        setInitialPlayerStats(initialStats);
        setInventory(book.inventory || []);
        
        setGameState('playing');
        setCombatLog([]);
        setCombatRoundResult(null);
        setCurrentCombat(null);
        processNode('start', book);
    }, [processNode]);

    const handleChoice = useCallback((choice: Choice) => {
        if (choice.type === 'spell') {
            const node = selectedBook?.nodes[currentNodeId];
            if(node) {
                setSpellContext(node);
                setGameState('cast_spell');
            }
        } else {
            processNode(choice.to);
        }
    }, [processNode, selectedBook, currentNodeId]);

    const handleCombatRound = () => {
        if (!currentCombat) return;

        const playerRoll = Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
        const enemyRoll = Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
        const playerAttack = playerRoll + currentCombat.player.skill;
        const enemyAttack = enemyRoll + currentCombat.enemy.skill;

        let winner: 'player' | 'enemy' | 'draw';
        let newLog = [`Você rolou ${playerRoll} (Ataque ${playerAttack})`, `O inimigo rolou ${enemyRoll} (Ataque ${enemyAttack})`];
        let newEnemyStamina = currentCombat.enemy.stamina;
        let newPlayerStamina = playerStats.stamina;

        if (playerAttack > enemyAttack) {
            winner = 'player';
            newLog.push(`Você venceu a ronda!`);
            newEnemyStamina -= 2;
        } else if (enemyAttack > playerAttack) {
            winner = 'enemy';
            newLog.push(`Você levou 2 de dano.`);
            newPlayerStamina -= 2;
        } else {
            winner = 'draw';
            newLog.push(`Empate!`);
        }
        
        setCombatLog(prev => [...prev, ...newLog]);
        setHasTestedLuckThisRound(false);
        setCombatRoundResult({ playerRoll, enemyRoll, playerAttack, enemyAttack, winner, damage: 2, isLucky: null });
        setCurrentCombat(prev => prev ? ({ ...prev, enemy: {...prev.enemy, stamina: newEnemyStamina }}) : null);
        setPlayerStats(prev => ({...prev, stamina: newPlayerStamina }));

        if (newEnemyStamina <= 0) setTimeout(() => resolveCombat(true), 1500);
        else if (newPlayerStamina <= 0) setTimeout(() => resolveCombat(false), 1500);
    };

    const handleTestLuckInCombat = () => {
        if (!combatRoundResult || !currentCombat) return;
        const diceRoll = Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
        const isSuccess = diceRoll <= playerStats.luck;
        setPlayerStats(prev => ({ ...prev, luck: Math.max(0, prev.luck - 1) }));
        setHasTestedLuckThisRound(true);

        let newEnemyStamina = currentCombat.enemy.stamina;
        let newPlayerStamina = playerStats.stamina;
        let logMessage = '';

        if (combatRoundResult.winner === 'player') {
            if (isSuccess) { logMessage = "Sorte! Dano extra (Total 4)"; newEnemyStamina -= 2; }
            else { logMessage = "Azar! Golpe fraco (Total 1)"; newEnemyStamina += 1; }
            setCurrentCombat(prev => prev ? ({ ...prev, enemy: {...prev.enemy, stamina: newEnemyStamina }}) : null);
        } else if (combatRoundResult.winner === 'enemy') {
             if (isSuccess) { logMessage = "Sorte! Reduziu o dano (Total 1)"; newPlayerStamina += 1; }
             else { logMessage = "Azar! Dano extra (Total 3)"; newPlayerStamina -= 1; }
             setPlayerStats(prev => ({...prev, stamina: newPlayerStamina }));
        }

        setCombatLog(prev => [...prev, `Teste de Sorte: ${logMessage}`]);
        setCombatRoundResult(prev => prev ? ({ ...prev, isLucky: isSuccess }) : null);

        if (newEnemyStamina <= 0) setTimeout(() => resolveCombat(true), 1500);
        else if (newPlayerStamina <= 0) setTimeout(() => resolveCombat(false), 1500);
    };

    const resolveCombat = (playerWon: boolean) => {
        if (!selectedBook?.nodes[currentNodeId].combat) return;
        const combatNode = selectedBook.nodes[currentNodeId].combat!;
        setCurrentCombat(null);
        setCombatRoundResult(null);
        if (playerWon) {
             toast({ title: "Vitória!" });
             processNode(combatNode.success.to);
        } else {
            setPlayerStats(prev => ({ ...prev, stamina: 0 }));
            processNode(combatNode.failure.to);
        }
    };
    
    const restartGame = () => {
        setGameState('setup');
        setSelectedBook(null);
        setCurrentNodeId('start');
        setCombatLog([]);
    };

    const currentNode = useMemo(() => selectedBook?.nodes[currentNodeId] || null, [selectedBook, currentNodeId]);

    const availableChoices = useMemo(() => {
        return currentNode?.choices?.filter(choice => {
            if (!choice.requires) return true;
            if (choice.requires.item && !inventory.includes(choice.requires.item)) return false;
            return true;
        }) || [];
    }, [currentNode, inventory]);

    const renderGameContent = () => {
        if (gameState === 'setup') {
            return (
                <div className="text-center animate-fade-in space-y-12 py-10">
                    <div className="space-y-2">
                        <h2 className="text-4xl font-black uppercase tracking-tighter text-white">Escolha sua Jornada</h2>
                        <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest opacity-60">Selecione uma aventura fantástica para começar</p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto px-4">
                        <ThemeCard 
                            icon={Swords} 
                            badge="Fantasia"
                            theme="CIDADELA DO CAOS" 
                            description="Enfrente o poderoso feiticeiro Balthus Dire em sua cidadela."
                            color="from-yellow-500/20 to-orange-500/20" 
                            onClick={() => startGame('cidadelaDoCaos')} 
                        />
                        <ThemeCard 
                            icon={Rocket} 
                            badge="Ficção"
                            theme="NAVE PERDIDA" 
                            description="Explore uma nave à deriva no espaço profundo e sobreviva."
                            color="from-cyan-500/20 to-blue-500/20" 
                            onClick={() => startGame('navePerdida')} 
                        />
                        <ThemeCard 
                            icon={Search} 
                            badge="Mistério"
                            theme="DETETIVE NOIR" 
                            description="Investigue um assassinato misterioso na NY dos anos 40."
                            color="from-purple-500/20 to-pink-500/20" 
                            onClick={() => startGame('detetiveNoir')} 
                        />
                        <ThemeCard 
                            icon={Tornado} 
                            badge="Sobrevivência"
                            theme="DESERTO FERRUGEM" 
                            description="Sobreviva ao calor inclemente e mutantes no deserto."
                            color="from-red-500/20 to-orange-500/20" 
                            onClick={() => startGame('desertoDeFerrugem')} 
                        />
                    </div>
                </div>
            );
        }
        
        if (gameState === 'combat' && currentCombat) {
             return (
                <div className="flex flex-col h-full animate-fade-in max-w-2xl mx-auto space-y-8">
                    <h2 className="text-4xl font-black text-center text-red-500 uppercase tracking-widest">Combate!</h2>
                    <div className="grid grid-cols-2 gap-6">
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader className="text-center pb-2"><CardTitle className="text-xs uppercase font-black text-white/40">Você</CardTitle></CardHeader>
                            <CardContent className="text-center space-y-1">
                                <p className="text-3xl font-black text-white">{playerStats.stamina}</p>
                                <p className="text-[10px] uppercase font-bold text-muted-foreground">Energia</p>
                            </CardContent>
                        </Card>
                         <Card className="bg-red-500/10 border-red-500/20">
                            <CardHeader className="text-center pb-2"><CardTitle className="text-xs uppercase font-black text-red-500/60">{currentCombat.enemyName}</CardTitle></CardHeader>
                            <CardContent className="text-center space-y-1">
                                <p className="text-3xl font-black text-red-500">{currentCombat.enemy.stamina}</p>
                                <p className="text-[10px] uppercase font-bold text-red-500/60">Inimigo</p>
                            </CardContent>
                        </Card>
                    </div>
                    <ScrollArea className="flex-grow border border-white/5 rounded-2xl p-4 h-48 bg-black/40 shadow-inner">
                        <div className="space-y-2">
                            {combatLog.map((log, i) => (
                                <p key={i} className={cn(
                                    "text-xs font-bold uppercase tracking-tight",
                                    log.includes('Você') ? "text-primary/80" : "text-red-400/80"
                                )}>{log}</p>
                            ))}
                        </div>
                    </ScrollArea>
                    <div className="space-y-3">
                         {combatRoundResult === null ? (
                            <Button className="w-full h-14 text-lg font-black uppercase tracking-widest bg-red-600 hover:bg-red-500 shadow-lg shadow-red-600/20" onClick={handleCombatRound}>
                                <Dices className="mr-2 h-6 w-6" /> Atacar Agora
                            </Button>
                         ) : (
                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {!hasTestedLuckThisRound && playerStats.luck > 0 && (
                                     <Button variant="outline" className="h-14 font-black uppercase text-xs border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10" onClick={handleTestLuckInCombat}>
                                        <Star className="mr-2 h-4 w-4" /> Testar Sorte
                                    </Button>
                                )}
                                <Button className={cn("h-14 font-black uppercase text-xs", hasTestedLuckThisRound ? "w-full col-span-2" : "flex-1")} onClick={() => setCombatRoundResult(null)}>Próxima Ronda</Button>
                             </div>
                         )}
                    </div>
                </div>
            );
        }

        if (!currentNode) return <div className="text-white text-center py-20 font-black">História não encontrada.</div>;
        
        const isEndNode = (!currentNode.choices || availableChoices.length === 0) && !currentNode.event && !currentNode.autoNavigate;
        
        return (
            <div className="flex flex-col h-full animate-fade-in max-w-4xl mx-auto">
                <ScrollArea className="flex-grow pr-6 mb-8">
                    <div className="prose prose-invert max-w-none">
                        <p className="text-xl sm:text-2xl leading-relaxed text-white/90 font-serif italic text-justify selection:bg-primary selection:text-black">
                            {currentNode.text}
                        </p>
                    </div>
                </ScrollArea>

                <div className="mt-auto space-y-4 pt-8 border-t border-white/5">
                    {isEndNode || playerStats.stamina <= 0 ? (
                        <div className="text-center space-y-6">
                            <p className="text-5xl font-black text-primary uppercase tracking-widest animate-pulse">
                                {playerStats.stamina <= 0 ? "Você Morreu" : "Fim da Jornada"}
                            </p>
                            <Button onClick={restartGame} size="lg" className="px-12 h-14 font-black uppercase tracking-widest shadow-xl shadow-primary/20 bg-yellow-500 text-black hover:bg-yellow-400">Jogar Novamente</Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-3">
                            {availableChoices.map((choice, index) => (
                                <Button 
                                    key={index} 
                                    variant="outline" 
                                    className="w-full justify-start text-left h-auto py-5 px-6 gap-4 border-white/10 hover:border-primary/50 hover:bg-primary/5 group transition-all" 
                                    onClick={() => handleChoice(choice)}
                                >
                                    <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                                        <span className="text-xs font-black text-white/40 group-hover:text-primary">{index + 1}</span>
                                    </div>
                                    <span className="text-sm sm:text-base font-bold uppercase tracking-tight text-white/80 group-hover:text-white">{choice.text}</span>
                                </Button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-[#020617] text-white">
                <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-[#020617]/80 backdrop-blur-md">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={() => gameState === 'setup' ? router.push('/dashboard/games') : restartGame()} className="text-white/60 hover:text-white">
                                <ArrowLeft className="h-5 w-5" />
                            </Button>
                            <div className="flex items-center gap-3">
                                <div className="bg-primary/20 p-2 rounded-xl border border-primary/20">
                                    <BookOpen className="h-5 w-5 text-primary" />
                                </div>
                                <h1 className="text-lg font-black uppercase tracking-widest text-primary hidden sm:block">Aventuras Fantásticas</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <ThemeToggle />
                            <UserNav />
                        </div>
                    </div>
                </header>

                <main className="flex-1 container py-8 px-4 flex flex-col md:flex-row gap-8">
                    {gameState !== 'setup' && selectedBook && (
                        <Card className="w-full md:w-80 flex-shrink-0 bg-white/5 border-white/10 shadow-2xl backdrop-blur-xl animate-fade-in-left h-fit">
                            <CardHeader className="border-b border-white/5 bg-white/5">
                                <CardTitle className="text-[10px] font-black uppercase tracking-widest text-white/40 text-center">Ficha de Personagem</CardTitle>
                            </CardHeader>
                            <CardContent className="p-6">
                                <Tabs defaultValue="stats" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2 bg-black/40 border border-white/10 mb-6">
                                        <TabsTrigger value="stats" className="data-[state=active]:bg-primary data-[state=active]:text-black"><Info className="h-4 w-4" /></TabsTrigger>
                                        <TabsTrigger value="inventory" className="data-[state=active]:bg-primary data-[state=active]:text-black"><Sword className="h-4 w-4" /></TabsTrigger>
                                    </TabsList>
                                    <TabsContent value="stats" className="space-y-8">
                                        <StatItem icon={Sword} label={selectedBook.player_stats.skill_name} value={playerStats.skill} maxValue={initialPlayerStats.skill} color="text-red-500" />
                                        <StatItem icon={selectedBook.id === 'desertoDeFerrugem' ? Droplet : Heart} label={selectedBook.player_stats.stamina_name} value={playerStats.stamina} maxValue={initialPlayerStats.stamina} color="text-green-500" />
                                        <StatItem icon={Star} label={selectedBook.player_stats.luck_name} value={playerStats.luck} maxValue={initialPlayerStats.luck} color="text-yellow-500" />
                                    </TabsContent>
                                    <TabsContent value="inventory">
                                        <ScrollArea className="h-64">
                                          <div className="space-y-2">
                                            {inventory.length > 0 ? inventory.map(item => (
                                                <div key={item} className="p-3 bg-black/40 border border-white/5 rounded-xl text-[10px] font-black uppercase tracking-tight text-white/80">
                                                    {item}
                                                </div>
                                            )) : <p className="text-center text-[10px] font-bold text-muted-foreground uppercase py-10 opacity-30 tracking-widest">Equipamento Vazio</p>}
                                          </div>
                                        </ScrollArea>
                                    </TabsContent>
                                </Tabs>
                            </CardContent>
                        </Card>
                    )}

                    <div className="flex-grow flex flex-col bg-white/5 border border-white/10 rounded-[2.5rem] p-6 sm:p-10 shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-[100px] -mr-32 -mt-32"></div>
                        <div className="relative z-10 flex-grow flex flex-col h-full">
                           {renderGameContent()}
                        </div>
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}

function ThemeCard({ icon: Icon, theme, description, badge, color, onClick }: { icon: any, theme: string, description: string, badge: string, color: string, onClick: () => void }) {
    return (
        <Card className="group relative flex flex-col overflow-hidden border-white/10 hover:border-primary/30 transition-all hover:shadow-2xl hover:shadow-primary/5 bg-[#0a0a0a]">
            <div className={cn("aspect-[16/10] bg-gradient-to-br flex items-center justify-center transition-transform duration-500 group-hover:scale-105", color)}>
                <div className="p-6 bg-background/80 rounded-2xl shadow-xl backdrop-blur-sm group-hover:rotate-6 transition-transform">
                <Icon className="w-12 h-12 text-primary" />
                </div>
                <Badge className="absolute top-4 right-4 bg-background/50 backdrop-blur-md text-foreground font-black text-[10px] uppercase border-none">
                {badge}
                </Badge>
            </div>
            <CardHeader className="space-y-1">
                <CardTitle className="text-xl font-black uppercase tracking-tight group-hover:text-primary transition-colors">{theme}</CardTitle>
                <CardDescription className="text-xs leading-relaxed font-medium">{description}</CardDescription>
            </CardHeader>
            <CardFooter className="mt-auto pt-0">
                <Button className="w-full h-11 font-black uppercase text-xs tracking-widest shadow-lg shadow-primary/20 bg-white text-black hover:bg-gray-200" onClick={onClick}>
                    <Play className="mr-2 h-4 w-4 fill-current" />
                    Iniciar Aventura
                </Button>
            </CardFooter>
        </Card>
    );
}

function StatItem({ icon: Icon, label, value, maxValue, color }: { icon: React.ElementType, label: string, value: number, maxValue: number, color: string }) {
    const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
    return (
        <div className="space-y-2">
            <div className="flex justify-between items-end">
                <div className="flex items-center gap-2">
                    <Icon className={cn("h-4 w-4", color)} />
                    <span className="text-[10px] font-black uppercase text-white/40 tracking-widest">{label}</span>
                </div>
                <span className="text-sm font-black text-white">{value} <span className="text-white/20">/ {maxValue}</span></span>
            </div>
            <Progress value={percentage} className="h-1.5 bg-white/5" indicatorClassName={cn(
                percentage > 50 ? 'bg-green-500' : percentage > 20 ? 'bg-yellow-500' : 'bg-red-500'
            )}/>
        </div>
    )
}
