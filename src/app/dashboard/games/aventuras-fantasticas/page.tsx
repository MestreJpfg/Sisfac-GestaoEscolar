
'use client';

import { useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, BookOpen, Dices, Heart, Star, Sword, Wand2, Sparkles, Swords, Search, Space, Wind, Info, Droplet, ShieldCheck } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { gamebooks, type Gamebook, type StoryNode, type Choice } from '@/lib/gamebooks';
import { Progress } from '@/components/ui/progress';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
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
            toast({ title: `${book.player_stats.stamina_name} alterada em ${node.staminaChange}!` });
        }
        if (node.getItems) {
            setInventory(prev => [...new Set([...prev, ...node.getItems!])]);
            toast({ title: "Itens Adicionados!", description: node.getItems?.join(', ') });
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

    const handleSpellCast = (spellName: string) => {
        if (!spellContext) return;
        const outcome = spellContext.spell_outcomes?.[spellName] || spellContext.default_spell_outcome;
        
        if (outcome) {
            toast({ title: 'Feitiço Lançado!', description: outcome.text || `Você lança ${spellName}.` });
            processNode(outcome.to);
        } else {
            toast({ variant: 'destructive', title: 'Falha Mágica', description: 'Nada acontece...' });
            setGameState('playing');
        }
        setSpellContext(null);
    }
    
    const handleFlee = () => {
        if (!currentCombat || !currentCombat.fleeTo) return;
        setCurrentCombat(null);
        setCombatRoundResult(null);
        processNode(currentCombat.fleeTo);
    };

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
    
    const performLuckTest = () => {
        if (!luckTest) return;
        const diceRoll = Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) + 1;
        const isSuccess = diceRoll <= playerStats.luck;
        setPlayerStats(prev => ({ ...prev, luck: Math.max(0, prev.luck - 1) }));
        const resultNodeId = isSuccess ? luckTest.success.to : luckTest.failure.to;
        setLuckTest(null);
        processNode(resultNodeId);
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
                    <div className="space-y-4">
                        <h2 className="text-4xl font-black uppercase tracking-tight text-white">Podemos iniciar a aventura agora?</h2>
                        <p className="text-muted-foreground text-lg uppercase font-bold tracking-widest opacity-60">Qual dos temas você escolhe?</p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto px-4">
                        <ThemeCard 
                            icon={Swords} 
                            theme="Fantasia Medieval" 
                            title={gamebooks.cidadelaDoCaos.title} 
                            color="text-yellow-500" 
                            onClick={() => startGame('cidadelaDoCaos')} 
                        />
                        <ThemeCard 
                            icon={Space} 
                            theme="Ficção Científica" 
                            title={gamebooks.navePerdida.title} 
                            color="text-orange-500" 
                            onClick={() => startGame('navePerdida')} 
                        />
                        <ThemeCard 
                            icon={Search} 
                            theme="Mistério/Noir" 
                            title={gamebooks.detetiveNoir.title} 
                            color="text-yellow-500" 
                            onClick={() => startGame('detetiveNoir')} 
                        />
                        <ThemeCard 
                            icon={Wind} 
                            theme="Sobrevivência Pós-Apocalíptica" 
                            title={gamebooks.desertoDeFerrugem.title} 
                            color="text-orange-500" 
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
                                <p className="text-[10px] uppercase font-bold text-muted-foreground">Energia Atual</p>
                            </CardContent>
                        </Card>
                         <Card className="bg-red-500/10 border-red-500/20">
                            <CardHeader className="text-center pb-2"><CardTitle className="text-xs uppercase font-black text-red-500/60">{currentCombat.enemyName}</CardTitle></CardHeader>
                            <CardContent className="text-center space-y-1">
                                <p className="text-3xl font-black text-red-500">{currentCombat.enemy.stamina}</p>
                                <p className="text-[10px] uppercase font-bold text-red-500/60">Energia Inimiga</p>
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
                            <Button onClick={restartGame} size="lg" className="px-12 h-14 font-black uppercase tracking-widest shadow-xl shadow-primary/20">Jogar Novamente</Button>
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
            <div className="flex min-h-screen flex-col bg-[#020817] text-white">
                <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-[#020817]/80 backdrop-blur-md">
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
                        <Card className="w-full md:w-80 flex-shrink-0 bg-white/5 border-white/10 shadow-2xl backdrop-blur-xl animate-fade-in-left">
                            <CardHeader className="border-b border-white/5 bg-white/5">
                                <CardTitle className="text-xs font-black uppercase tracking-widest text-white/60">Ficha do Personagem</CardTitle>
                            </CardHeader>
                            <CardContent className="p-6">
                                <Tabs defaultValue="stats" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2 bg-black/40 border border-white/10">
                                        <TabsTrigger value="stats" className="data-[state=active]:bg-primary data-[state=active]:text-black"><Info className="h-4 w-4" /></TabsTrigger>
                                        <TabsTrigger value="inventory" className="data-[state=active]:bg-primary data-[state=active]:text-black"><Sword className="h-4 w-4" /></TabsTrigger>
                                    </TabsList>
                                    <TabsContent value="stats" className="mt-8 space-y-8">
                                        <StatItem icon={Sword} label={selectedBook.player_stats.skill_name} value={playerStats.skill} maxValue={initialPlayerStats.skill} color="text-red-500" />
                                        <StatItem icon={selectedBook.id === 'desertoDeFerrugem' ? Droplet : Heart} label={selectedBook.player_stats.stamina_name} value={playerStats.stamina} maxValue={initialPlayerStats.stamina} color="text-green-500" />
                                        <StatItem icon={Star} label={selectedBook.player_stats.luck_name} value={playerStats.luck} maxValue={initialPlayerStats.luck} color="text-yellow-500" />
                                    </TabsContent>
                                    <TabsContent value="inventory" className="mt-8">
                                        <ScrollArea className="h-64">
                                          <div className="space-y-2">
                                            {inventory.length > 0 ? inventory.map(item => (
                                                <div key={item} className="p-3 bg-black/40 border border-white/5 rounded-xl text-xs font-black uppercase tracking-tight text-white/80">
                                                    {item}
                                                </div>
                                            )) : <p className="text-center text-xs font-bold text-muted-foreground uppercase py-10 opacity-30">Equipamento Vazio</p>}
                                          </div>
                                        </ScrollArea>
                                    </TabsContent>
                                </Tabs>
                            </CardContent>
                        </Card>
                    )}

                    <div className="flex-grow flex flex-col bg-white/5 border border-white/10 rounded-[2rem] p-6 sm:p-10 shadow-2xl relative overflow-hidden">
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

function ThemeCard({ icon: Icon, theme, title, color, onClick }: { icon: any, theme: string, title: string, color: string, onClick: () => void }) {
    return (
        <Card className="bg-white/5 border-white/10 hover:border-primary/50 transition-all hover:scale-[1.02] group cursor-pointer flex flex-col h-full overflow-hidden">
            <CardContent className="p-8 flex flex-col items-center justify-center text-center flex-grow space-y-6">
                <div className={cn("p-4 bg-white/5 rounded-2xl group-hover:rotate-6 transition-transform", color)}>
                    <Icon className="w-12 h-12" />
                </div>
                <div className="space-y-2">
                    <h3 className="font-black text-xl text-white uppercase tracking-tight">{theme}</h3>
                    <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest opacity-60">{title}</p>
                </div>
                <Button onClick={onClick} className="bg-[#f3a607] hover:bg-[#ffb526] text-black font-black uppercase px-8 h-12 shadow-lg shadow-yellow-600/20">Escolher</Button>
            </CardContent>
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
