
'use client';

import { useState, useRef, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Heart, Star, Sword, Sparkles, Loader2, Upload, Paperclip, Gamepad2, Send } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { generateAdventureStep, type AdventureStep, type PlayerState } from '@/ai/flows/adventure-flow';
import * as pdfjs from 'pdfjs-dist';
import { cn } from '@/lib/utils';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type GameState = 'setup' | 'playing' | 'loading' | 'end';

const INITIAL_PLAYER_STATS: PlayerState = {
    skill: 10,
    stamina: 20,
    luck: 10,
    inventory: ["Mochila", "Adaga"],
    storyContext: "Início da aventura.",
};

export default function GeneratedAdventurePage() {
    const router = useRouter();
    const { toast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [gameState, setGameState] = useState<GameState>('setup');
    const [adventurePrompt, setAdventurePrompt] = useState('');
    const [currentStep, setCurrentStep] = useState<AdventureStep | null>(null);
    
    const [playerState, setPlayerState] = useState<PlayerState>(INITIAL_PLAYER_STATS);
    const [initialPlayerState, setInitialPlayerState] = useState<PlayerState>(INITIAL_PLAYER_STATS);

    const startGame = async (prompt: string) => {
        if (!prompt.trim()) {
            toast({ variant: 'destructive', title: 'Ideia em falta', description: 'Por favor, descreva a sua aventura para a IA.' });
            return;
        }
        setGameState('loading');
        setPlayerState(INITIAL_PLAYER_STATS);
        setInitialPlayerState(INITIAL_PLAYER_STATS);
        
        try {
            const nextStep = await generateAdventureStep({
                playerState: INITIAL_PLAYER_STATS,
                playerAction: `Iniciar a aventura com a seguinte premissa: ${prompt}`,
                systemPrompt: prompt,
            });
            setCurrentStep(nextStep);
            setGameState('playing');
        } catch (error) {
            console.error(error);
            toast({ variant: 'destructive', title: 'Erro da IA', description: 'Não foi possível gerar a aventura. Tente novamente.' });
            setGameState('setup');
        }
    };
    
    const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();

        if (file.type === 'application/pdf') {
            reader.onload = async (e) => {
                const arrayBuffer = e.target?.result as ArrayBuffer;
                if (!arrayBuffer) return;
                try {
                    const loadingTask = pdfjs.getDocument(new Uint8Array(arrayBuffer));
                    const pdf = await loadingTask.promise;
                    let fullText = '';
                    for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i);
                        const textContent = await page.getTextContent();
                        const pageText = textContent.items.map(item => ('str' in item) ? item.str : '').join(' ');
                        fullText += pageText + '\n\n';
                    }
                    setAdventurePrompt(fullText);
                } catch (error) {
                    toast({ variant: 'destructive', title: 'Erro no PDF' });
                }
            };
            reader.readAsArrayBuffer(file);
        } else if (file.type.startsWith('text/')) {
            reader.onload = (e) => {
                setAdventurePrompt(e.target?.result as string);
            };
            reader.readAsText(file);
        }
        if (event.target) event.target.value = '';
    };

    const handleChoice = async (choiceText: string) => {
        setGameState('loading');
        try {
            const nextStep = await generateAdventureStep({
                playerState,
                playerAction: choiceText,
                systemPrompt: adventurePrompt
            });
            
            let newStamina = playerState.stamina;
            if (nextStep.status_update?.dano_recebido) {
                 newStamina = playerState.stamina - nextStep.status_update.dano_recebido;
            }

            let newInventory = [...playerState.inventory];
            if (nextStep.status_update?.item_adicionado) newInventory.push(nextStep.status_update.item_adicionado);
            if (nextStep.status_update?.item_removido) newInventory = newInventory.filter(item => item !== nextStep.status_update.item_removido);
            
            setPlayerState(prev => ({
                ...prev,
                stamina: newStamina,
                inventory: newInventory,
                storyContext: nextStep.narrativa
            }));

            setCurrentStep(nextStep);
            setGameState(nextStep.game_over || newStamina <= 0 ? 'end' : 'playing');
        } catch (error) {
            toast({ variant: 'destructive', title: 'Erro ao processar' });
            setGameState('playing');
        }
    };

    const restartGame = () => {
        setGameState('setup');
        setCurrentStep(null);
        setAdventurePrompt('');
    };
    
    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-[#020617] text-white">
                <header className="sticky top-0 z-40 w-full border-b border-yellow-500/20 bg-[#020617]/80 backdrop-blur-md">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={() => gameState === 'setup' ? router.push('/dashboard/games') : restartGame()} className="text-white/60">
                                <ArrowLeft className="h-5 w-5" />
                            </Button>
                            <div className="flex items-center gap-3">
                                <div className="bg-yellow-500/20 p-2 rounded-xl border border-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
                                    <Sparkles className="h-5 w-5 text-yellow-400" />
                                </div>
                                <h1 className="text-lg font-black uppercase tracking-widest text-yellow-400 hidden sm:block">Gerador de Aventuras IA</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <ThemeToggle />
                            <UserNav />
                        </div>
                    </div>
                </header>

                <main className="flex-1 container py-8 px-4 flex flex-col md:flex-row gap-8">
                    {gameState !== 'setup' && (
                        <Card className="w-full md:w-80 flex-shrink-0 bg-white/5 border-white/10 shadow-2xl animate-fade-in-left">
                            <CardHeader className="border-b border-white/5 bg-white/5 p-4">
                                <CardTitle className="text-xs font-black uppercase tracking-widest text-white/40">Ficha do Aventureiro</CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-8">
                                <StatItem icon={Sword} label="Habilidade" value={playerState.skill} maxValue={initialPlayerState.skill} color="text-red-500" />
                                <StatItem icon={Heart} label="Energia" value={playerState.stamina} maxValue={initialPlayerState.stamina} color="text-green-500" />
                                <StatItem icon={Star} label="Sorte" value={playerState.luck} maxValue={initialPlayerState.luck} color="text-yellow-500" />
                                
                                <div className="space-y-3">
                                    <span className="text-[10px] font-black uppercase text-white/40 tracking-widest block">Inventário</span>
                                    <div className="grid grid-cols-1 gap-2">
                                        {playerState.inventory.map(item => (
                                            <div key={item} className="p-2.5 bg-black/40 border border-white/5 rounded-lg text-[11px] font-bold uppercase tracking-tight text-white/70">{item}</div>
                                        ))}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <div className="flex-grow flex flex-col bg-white/5 border border-white/10 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-80 h-80 bg-yellow-500/10 rounded-full blur-[120px] -mr-40 -mt-40"></div>
                        <div className="relative z-10 flex-grow flex flex-col h-full p-6 sm:p-10">
                            {gameState === 'setup' ? (
                                <div className="flex flex-col h-full max-w-2xl mx-auto items-center justify-center space-y-10">
                                    <div className="text-center space-y-4">
                                        <h2 className="text-4xl font-black uppercase tracking-tight">O que vamos forjar hoje?</h2>
                                        <p className="text-muted-foreground font-bold uppercase text-xs tracking-widest opacity-60">Crie o seu mundo através do poder da IA</p>
                                    </div>
                                    
                                    <div className="w-full space-y-4">
                                        <div className="relative group">
                                            <div className="absolute -inset-1 bg-gradient-to-r from-yellow-600 to-orange-600 rounded-2xl blur opacity-25 group-focus-within:opacity-50 transition duration-1000 group-focus-within:duration-200"></div>
                                            <Textarea
                                                id="adventure-prompt"
                                                value={adventurePrompt}
                                                onChange={(e) => setAdventurePrompt(e.target.value)}
                                                placeholder="Ex: Fantasia sombria numa cidade flutuante..."
                                                className="relative bg-[#020617] border-white/10 text-lg min-h-[250px] p-6 rounded-2xl focus:ring-yellow-500/50"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-4 w-full">
                                        <Button onClick={() => startGame(adventurePrompt)} size="lg" className="flex-1 h-14 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest shadow-xl shadow-yellow-500/20">
                                            <Sparkles className="mr-2 h-5 w-5" /> Iniciar Geração
                                        </Button>
                                        <Button variant="outline" size="lg" onClick={() => fileInputRef.current?.click()} className="h-14 border-white/10 bg-white/5 hover:bg-white/10 font-bold uppercase tracking-widest">
                                           <Upload className="mr-2 h-5 w-5" /> Importar
                                        </Button>
                                        <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".txt,.md,.pdf" />
                                    </div>
                                </div>
                            ) : gameState === 'loading' ? (
                                <div className="flex flex-col items-center justify-center h-full space-y-6 text-center animate-pulse">
                                    <Loader2 className="h-20 w-20 animate-spin text-yellow-400" />
                                    <div>
                                        <p className="text-2xl font-black uppercase tracking-widest text-white">Forjando Destino...</p>
                                        <p className="text-xs font-bold text-yellow-500/60 uppercase tracking-widest mt-2">A inteligência artificial está a narrar a sua jornada</p>
                                    </div>
                                </div>
                            ) : !currentStep ? (
                                <div className="text-center py-20 font-black text-red-400">ERRO AO CARREGAR JORNADA</div>
                            ) : (
                                <div className="flex flex-col h-full max-w-4xl mx-auto">
                                    <ScrollArea className="flex-grow pr-6 mb-8">
                                        <p className="text-xl sm:text-2xl leading-relaxed text-white/90 font-serif italic text-justify selection:bg-yellow-500 selection:text-black">
                                            {currentStep.narrativa}
                                        </p>
                                    </ScrollArea>

                                    <div className="mt-auto space-y-4 pt-8 border-t border-white/5">
                                        {gameState === 'end' ? (
                                            <div className="text-center space-y-6">
                                                <p className="text-5xl font-black text-yellow-500 uppercase tracking-widest animate-pulse">Fim da Aventura</p>
                                                <Button onClick={restartGame} size="lg" className="px-12 h-14 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest">Nova História</Button>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 gap-3">
                                                {currentStep.opcoes?.map((choice, index) => (
                                                    <Button 
                                                        key={index} 
                                                        variant="outline" 
                                                        className="w-full justify-start text-left h-auto py-5 px-6 gap-4 border-white/10 hover:border-yellow-500/50 hover:bg-yellow-500/5 group transition-all" 
                                                        onClick={() => handleChoice(choice.texto)}
                                                    >
                                                        <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-yellow-500/20 transition-colors">
                                                            <Send className="h-3 w-3 text-white/40 group-hover:text-yellow-400" />
                                                        </div>
                                                        <span className="text-sm sm:text-base font-bold uppercase tracking-tight text-white/80 group-hover:text-white">{choice.texto}</span>
                                                    </Button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}

function StatItem({ icon: Icon, label, value, maxValue, color }: { icon: any, label: string, value: number, maxValue: number, color: string }) {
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
