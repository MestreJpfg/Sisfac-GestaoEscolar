
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import AuthGuard from "@/components/auth-guard";
import { ThemeToggle } from '@/components/theme-toggle';
import { UserNav } from '@/components/user-nav';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Play, Repeat, Trophy, Gamepad2 } from 'lucide-react';
import AppFooter from '@/components/app-footer';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const PLAYER_SIZE = 30;
const ENEMY_SIZE = 50;
const ITEM_SIZE = 20;
const POWERUP_SIZE = 25;
const INITIAL_NUM_ENEMIES = 3;
const ENEMY_SPEED_BASE = 1;
const ENEMY_SPEED_INCREMENT = 0.05;
const SENSITIVITY = 0.5;
const ENEMY_SPAWN_INTERVAL = 20000;
const POWERUP_SPAWN_INTERVAL = 10000;
const POWERUP_EFFECT_DURATION = 5000;

type GameStatus = 'permissions' | 'ready' | 'playing' | 'gameOver';

interface Vector { x: number; y: number; }
interface GameObject { id: string; type: 'enemy' | 'powerup'; position: Vector; velocity: Vector; size: number; color: string; }
interface Player { position: Vector; velocity: Vector; size: number; }
interface Collectible { position: Vector; size: number; }

export default function BolaMalucaPage() {
    const router = useRouter();
    const { toast } = useToast();
    
    const gameAreaRef = useRef<HTMLDivElement>(null);
    const animationFrameId = useRef<number>();
    
    const playerRef = useRef<Player>({ position: { x: -100, y: -100 }, velocity: { x: 0, y: 0 }, size: PLAYER_SIZE });
    const playerDivRef = useRef<HTMLDivElement>(null);
    const itemRef = useRef<Collectible>({ position: { x: -100, y: -100 }, size: ITEM_SIZE });
    const itemDivRef = useRef<HTMLDivElement>(null);
    const gameTimeRef = useRef({ startTime: 0, lastTime: 0, lastEnemySpawnTime: 0, lastPowerUpSpawnTime: 0 });

    const [status, setStatus] = useState<GameStatus>('permissions');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);
    const [time, setTime] = useState(0);
    const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied'>('prompt');
    const [isNewHighScore, setIsNewHighScore] = useState(false);
    const [gameObjects, setGameObjects] = useState<GameObject[]>([]);
    const [isPowerUpActive, setIsPowerUpActive] = useState(false);

    useEffect(() => {
        const savedHighScore = localStorage.getItem('bolaMalucaHighScore');
        if (savedHighScore) setHighScore(parseInt(savedHighScore, 10));
    }, []);
    
     const vibrate = useCallback((pattern: number | number[]) => {
        if ('vibrate' in navigator) {
            try { navigator.vibrate(pattern); } catch (error) { console.warn("Vibration failed", error); }
        }
    }, []);
    
    const getRandomHSLColor = () => {
        const hue = Math.floor(Math.random() * 360);
        return `hsl(${hue}, 100%, 50%)`;
    };

    const spawnEnemy = useCallback(() => {
        const gameArea = gameAreaRef.current;
        if (!gameArea) return;
        const { width, height } = gameArea.getBoundingClientRect();
        
        const speed = ENEMY_SPEED_BASE;
        const newEnemy: GameObject = {
            id: `enemy_${Date.now()}_${Math.random()}`,
            type: 'enemy',
            position: { x: Math.random() * (width - ENEMY_SIZE), y: Math.random() * (height - ENEMY_SIZE) },
            velocity: {
                x: (Math.random() * speed + 0.5) * (Math.random() < 0.5 ? 1 : -1),
                y: (Math.random() * speed + 0.5) * (Math.random() < 0.5 ? 1 : -1),
            },
            size: ENEMY_SIZE,
            color: 'hsl(340, 100%, 50%)',
        };
        setGameObjects(prev => [...prev, newEnemy]);
    }, []);

    const spawnPowerUp = useCallback(() => {
        const gameArea = gameAreaRef.current;
        if (!gameArea || gameObjects.some(obj => obj.type === 'powerup')) return;
        const { width, height } = gameArea.getBoundingClientRect();

        const newPowerUp: GameObject = {
            id: `powerup_${Date.now()}`,
            type: 'powerup',
            position: { x: (width - POWERUP_SIZE) / 2, y: (height - POWERUP_SIZE) / 2 },
            velocity: { x: 0, y: 0 },
            size: POWERUP_SIZE,
            color: 'hsl(270, 100%, 60%)',
        };
        setGameObjects(prev => [...prev, newPowerUp]);
    }, [gameObjects]);
    
    const resetGame = useCallback((isStartingGame: boolean) => {
        const gameArea = gameAreaRef.current;
        if (!gameArea) return;
        const { width, height } = gameArea.getBoundingClientRect();
        
        setIsNewHighScore(false);
        setIsPowerUpActive(false);

        playerRef.current.position = { x: (width - PLAYER_SIZE) / 2, y: (height - PLAYER_SIZE) / 2 };
        playerRef.current.velocity = { x: 0, y: 0 };

        setGameObjects(Array.from({ length: INITIAL_NUM_ENEMIES }).map((_, i) => {
            const speed = ENEMY_SPEED_BASE;
            return {
                id: `enemy_initial_${i}`,
                type: 'enemy',
                position: { x: Math.random() * (width - ENEMY_SIZE), y: Math.random() * (height - ENEMY_SIZE) },
                velocity: {
                    x: (Math.random() * speed + 0.5) * (Math.random() < 0.5 ? 1 : -1),
                    y: (Math.random() * speed + 0.5) * (Math.random() < 0.5 ? 1 : -1),
                },
                size: ENEMY_SIZE,
                color: 'hsl(340, 100%, 50%)',
            }
        }));
        
        itemRef.current.position = { x: Math.random() * (width - ITEM_SIZE), y: Math.random() * (height - ITEM_SIZE) };
        setScore(0);
        setTime(0);

        if (isStartingGame) {
            const now = performance.now();
            gameTimeRef.current = { startTime: now, lastTime: now, lastEnemySpawnTime: now, lastPowerUpSpawnTime: now };
        }
    }, []);

     useEffect(() => {
        if (permissionState !== 'granted') return;
        const checkLayoutReady = () => {
            const gameArea = gameAreaRef.current;
            if (!gameArea || gameArea.getBoundingClientRect().width === 0) {
                 requestAnimationFrame(checkLayoutReady);
                 return;
            }
            resetGame(false);
            setStatus('ready');
        };
        checkLayoutReady();
    }, [permissionState, resetGame]);

    const requestPermissions = async () => {
        if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
            try {
                const permission = await (DeviceOrientationEvent as any).requestPermission();
                if (permission === 'granted') setPermissionState('granted');
                else setPermissionState('denied');
            } catch (error) { setPermissionState('denied'); }
        } else setPermissionState('granted');
    };

    const checkCollision = (obj1: { position: Vector, size: number }, obj2: { position: Vector, size: number }) => {
        const dx = (obj1.position.x + obj1.size / 2) - (obj2.position.x + obj2.size / 2);
        const dy = (obj1.position.y + obj1.size / 2) - (obj2.position.y + obj2.size / 2);
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < (obj1.size / 2 + obj2.size / 2);
    };
    
    useEffect(() => {
        const gameLoop = () => {
            if (status !== 'playing') return;
            const gameArea = gameAreaRef.current;
            if (!gameArea) return;
            const { width, height } = gameArea.getBoundingClientRect();
            const timeState = gameTimeRef.current;
            const player = playerRef.current;
            
            const currentTime = performance.now();
            if (currentTime - timeState.lastTime >= 1000) {
                setTime(prevTime => prevTime + 1);
                timeState.lastTime = currentTime;
            }
            
            if (currentTime - timeState.lastEnemySpawnTime > ENEMY_SPAWN_INTERVAL) { spawnEnemy(); timeState.lastEnemySpawnTime = currentTime; }
            if (currentTime - timeState.lastPowerUpSpawnTime > POWERUP_SPAWN_INTERVAL) { spawnPowerUp(); timeState.lastPowerUpSpawnTime = currentTime; }

            player.position.x += player.velocity.x;
            player.position.y += player.velocity.y;
            if (player.position.x < 0) player.position.x = 0;
            if (player.position.x > width - player.size) player.position.x = width - player.size;
            if (player.position.y < 0) player.position.y = 0;
            if (player.position.y > height - player.size) player.position.y = height - player.size;
            
            if (playerDivRef.current) playerDivRef.current.style.transform = `translate3d(${player.position.x}px, ${player.position.y}px, 0)`;
            if (itemDivRef.current) itemDivRef.current.style.transform = `translate3d(${itemRef.current.position.x}px, ${itemRef.current.position.y}px, 0)`;

            setGameObjects(prevObjects => prevObjects.map(obj => {
                const newPos = { x: obj.position.x + obj.velocity.x, y: obj.position.y + obj.velocity.y };
                const newVel = { ...obj.velocity };
                if (obj.type === 'enemy') {
                    if (newPos.x <= 0 || newPos.x >= width - obj.size) newVel.x *= -1;
                    if (newPos.y <= 0 || newPos.y >= height - obj.size) newVel.y *= -1;
                }
                return { ...obj, position: newPos, velocity: newVel, color: (obj.type === 'enemy' && isPowerUpActive) ? getRandomHSLColor() : obj.color };
            }));

            if (checkCollision(player, itemRef.current)) {
                vibrate(50);
                setScore(s => s + 1);
                setGameObjects(prevObjects => prevObjects.map(obj => {
                    if (obj.type !== 'enemy') return obj;
                    const currentSpeed = Math.sqrt(obj.velocity.x**2 + obj.velocity.y**2);
                    const speedMultiplier = (currentSpeed + ENEMY_SPEED_INCREMENT) / currentSpeed;
                    return isFinite(speedMultiplier) ? {...obj, velocity: {x: obj.velocity.x * speedMultiplier, y: obj.velocity.y * speedMultiplier}} : obj;
                }));
                itemRef.current.position = { x: Math.random() * (width - itemRef.current.size), y: Math.random() * (height - itemRef.current.size) };
            }
            
            setGameObjects(prevObjects => {
                for (const obj of prevObjects) {
                    if (checkCollision(player, obj)) {
                        if (obj.type === 'powerup') {
                            vibrate(100); setIsPowerUpActive(true);
                            setTimeout(() => setIsPowerUpActive(false), POWERUP_EFFECT_DURATION);
                            return prevObjects.filter(o => o.id !== obj.id);
                        }
                        if (obj.type === 'enemy') { vibrate([200, 50, 200]); setStatus('gameOver'); return prevObjects; }
                    }
                }
                return prevObjects;
            });
            animationFrameId.current = requestAnimationFrame(gameLoop);
        };

        if (status === 'playing') animationFrameId.current = requestAnimationFrame(gameLoop);
        else {
             if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
             if (status === 'gameOver' && score > highScore) {
                setIsNewHighScore(true); setHighScore(score);
                localStorage.setItem('bolaMalucaHighScore', String(score));
             }
        }
        return () => { if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current); };
    }, [status, score, highScore, spawnEnemy, spawnPowerUp, vibrate, isPowerUpActive]);
    
    useEffect(() => {
        if (permissionState !== 'granted' || status !== 'playing') return;
        const handleOrientation = (event: DeviceOrientationEvent) => {
            const { beta, gamma } = event;
            if (beta === null || gamma === null) return;
            playerRef.current.velocity = { x: Math.max(-5, Math.min(5, gamma * SENSITIVITY)), y: Math.max(-5, Math.min(5, beta * SENSITIVITY)) };
        };
        window.addEventListener('deviceorientation', handleOrientation);
        return () => window.removeEventListener('deviceorientation', handleOrientation);
    }, [permissionState, status]);
    
    const startGame = () => {
        if (gameAreaRef.current && gameAreaRef.current.getBoundingClientRect().width > 0) { resetGame(true); setStatus('playing'); }
    };
    
    return (
        <AuthGuard>
            <div className="flex min-h-screen flex-col bg-[#020617] text-gray-100">
                <header className="sticky top-0 z-40 w-full border-b border-cyan-500/20 bg-[#020617]/80 backdrop-blur-md">
                    <div className="container flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="ghost" size="icon" onClick={() => router.push('/dashboard/games')} className="text-white/60">
                                <ArrowLeft className="h-5 w-5" />
                            </Button>
                            <div className="flex items-center gap-3">
                                <div className="bg-cyan-500/20 p-2 rounded-xl border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
                                    <Gamepad2 className="h-5 w-5 text-cyan-400" />
                                </div>
                                <h1 className="text-lg font-black uppercase tracking-widest text-cyan-400 hidden sm:block">BOLA MALUCA ARCADE</h1>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <ThemeToggle />
                            <UserNav />
                        </div>
                    </div>
                </header>

                <main className="flex-1 flex flex-col items-center justify-center p-4">
                    <div className="w-full max-w-sm flex justify-between items-center mb-4 font-mono px-2">
                         <div className="flex items-center gap-2 text-lg">
                            <Trophy className="h-5 w-5 text-yellow-400" />
                            <span className="text-xs font-black uppercase text-white/40">Score:</span>
                            <span className="font-bold text-xl text-yellow-400">{score}</span>
                        </div>
                         <div className="flex items-center gap-2 text-lg">
                            <span className="text-xs font-black uppercase text-white/40">Time:</span>
                            <span className="font-bold text-xl text-white">{time}s</span>
                        </div>
                    </div>
                    
                    <Card className="w-full max-w-sm aspect-[9/16] bg-black border-2 border-cyan-500/20 shadow-2xl shadow-cyan-500/5 overflow-hidden rounded-[2.5rem]">
                        <CardContent 
                            ref={gameAreaRef} 
                            className="p-0 h-full w-full relative bg-grid"
                            style={{ '--grid-color': 'hsl(180 100% 50% / 0.05)', '--grid-size': '30px' } as React.CSSProperties}
                        >
                            {status !== 'permissions' && permissionState === 'granted' && (
                                <>
                                    <div ref={playerDivRef} style={{ position: 'absolute', left: 0, top: 0, width: playerRef.current.size, height: playerRef.current.size, backgroundColor: 'hsl(180, 100%, 50%)', borderRadius: '50%', boxShadow: '0 0 20px 5px hsl(180, 100%, 50%, 0.5)', willChange: 'transform', transform: `translate3d(${playerRef.current.position.x}px, ${playerRef.current.position.y}px, 0)`, display: status === 'playing' ? 'block' : 'none' }}/>
                                    <div ref={itemDivRef} style={{ position: 'absolute', left: 0, top: 0, width: itemRef.current.size, height: itemRef.current.size, backgroundColor: 'hsl(50, 100%, 50%)', borderRadius: '50%', boxShadow: '0 0 20px 5px hsl(50, 100%, 50%, 0.5)', willChange: 'transform', transform: `translate3d(${itemRef.current.position.x}px, ${itemRef.current.position.y}px, 0)`, display: status === 'playing' ? 'block' : 'none' }}/>
                                    {status === 'playing' && gameObjects.map((obj) => (
                                        <div key={obj.id} style={{ position: 'absolute', left: 0, top: 0, width: obj.size, height: obj.size, backgroundColor: obj.color, borderRadius: '50%', boxShadow: `0 0 25px 5px ${obj.color}40`, willChange: 'transform', transform: `translate3d(${obj.position.x}px, ${obj.position.y}px, 0)`, animation: obj.type === 'powerup' ? 'pulse-strong 1.5s infinite' : 'none' }}/>
                                    ))}
                                </>
                            )}
                            
                            <div className={cn("absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center transition-all duration-500", (status === 'playing') ? 'opacity-0 pointer-events-none' : 'opacity-100')}>
                                {status === 'permissions' && (
                                     <div className="text-center space-y-8 p-6">
                                        <h2 className="text-4xl font-black text-cyan-400 uppercase tracking-tighter">Sensores de Movimento</h2>
                                        <p className="text-white/60 font-bold uppercase text-xs tracking-widest leading-loose">O jogo utiliza o giroscópio para controlar a esfera. Permita o acesso para continuar.</p>
                                        <Button onClick={requestPermissions} size="lg" className="h-14 bg-cyan-500 hover:bg-cyan-400 text-black font-black uppercase tracking-widest w-full">Conceder Acesso</Button>
                                    </div>
                                )}
                                {status === 'ready' && (
                                    <div className="text-center space-y-8 p-6">
                                        <div className="space-y-2">
                                            <h2 className="text-5xl font-black text-cyan-400 uppercase tracking-tighter">Bola Maluca</h2>
                                            <p className="text-white/40 font-bold uppercase text-[10px] tracking-widest">Incline para mover • Colete o Amarelo • Evite o Vermelho</p>
                                        </div>
                                        <div className="bg-white/5 p-6 rounded-3xl border border-white/5">
                                            <p className="text-[10px] font-black uppercase text-white/40 tracking-widest mb-1">Recorde Atual</p>
                                            <p className="text-4xl font-black text-white">{highScore}</p>
                                        </div>
                                        <Button onClick={startGame} size="lg" className="h-16 bg-cyan-500 hover:bg-cyan-400 text-black font-black uppercase tracking-widest w-full shadow-2xl shadow-cyan-500/20"><Play className="mr-2 h-6 w-6 fill-current" /> Iniciar Arena</Button>
                                    </div>
                                )}
                                {status === 'gameOver' && (
                                     <div className="text-center space-y-8 p-6">
                                        <h2 className="text-6xl font-black text-red-500 uppercase tracking-tighter animate-bounce">Game Over</h2>
                                        {isNewHighScore && <p className="text-2xl font-black text-yellow-400 uppercase tracking-widest">Novo Recorde!</p>}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                                                <p className="text-[9px] font-black uppercase text-white/40 mb-1">Pontos</p>
                                                <p className="text-2xl font-black">{score}</p>
                                            </div>
                                            <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                                                <p className="text-[9px] font-black uppercase text-white/40 mb-1">Melhor</p>
                                                <p className="text-2xl font-black text-cyan-400">{highScore}</p>
                                            </div>
                                        </div>
                                        <Button onClick={startGame} size="lg" className="h-16 bg-white hover:bg-gray-200 text-black font-black uppercase tracking-widest w-full shadow-2xl"><Repeat className="mr-2 h-6 w-6" /> Tentar Novamente</Button>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </main>
                <AppFooter />
            </div>
        </AuthGuard>
    );
}
