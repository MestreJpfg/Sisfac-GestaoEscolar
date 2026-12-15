
'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface GoodPracticesCertificateProps {
    selection: any;
}

export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    // Normalize data for display
    const studentName = selection.studentName?.toUpperCase() || '';
    const serie = selection.serie?.toUpperCase() || '';
    const classe = selection.classe?.toUpperCase() || '';
    const turno = selection.turno?.toUpperCase() || '';
    const currentYear = selection.year || new Date().getFullYear().toString();

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box', fontFamily: "'Times New Roman', serif" }}
        >
            {/* COMPLEX ORNATE BORDER SYSTEM */}
            <div className="absolute inset-0 pointer-events-none z-50 p-4">
                <div className="w-full h-full border-[12px] border-[#b2945b] relative shadow-inner">
                    {/* Corner Ornaments */}
                    {[0, 90, 180, 270].map((rot) => (
                        <div key={rot} className="absolute w-32 h-32" style={{ 
                            top: rot === 0 || rot === 270 ? -8 : 'auto',
                            bottom: rot === 90 || rot === 180 ? -8 : 'auto',
                            left: rot === 0 || rot === 90 ? -8 : 'auto',
                            right: rot === 180 || rot === 270 ? -8 : 'auto',
                            transform: `rotate(${rot}deg)`,
                            color: '#b2945b'
                        }}>
                             <svg viewBox="0 0 100 100" fill="currentColor">
                                <path d="M0 0 L 100 0 L 100 5 L 15 5 L 15 100 L 0 100 Z" opacity="0.3" />
                                <path d="M0 0 C 40 0, 0 40, 0 80 L 12 80 C 12 40, 40 12, 80 12 L 80 0 Z" />
                                <circle cx="20" cy="20" r="6" />
                                <path d="M30 5 L 60 5 L 60 10 L 30 10 Z" />
                                <path d="M5 30 L 5 60 L 10 60 L 10 30 Z" />
                             </svg>
                        </div>
                    ))}
                    
                    {/* Inner Decorative Line */}
                    <div className="absolute inset-3 border border-[#b2945b]/40"></div>
                </div>
            </div>

            {/* Background Watermark Patterns */}
            <div className="absolute top-[40%] left-[8%] w-[400px] h-[400px] opacity-[0.04] pointer-events-none text-[#b2945b]">
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="0.2">
                    {Array.from({length: 12}).map((_, i) => (
                        <circle key={i} cx="50" cy="50" r={10 + i * 4} strokeDasharray="1,2" />
                    ))}
                </svg>
            </div>
            <div className="absolute bottom-[5%] right-[20%] w-[500px] h-[500px] opacity-[0.06] pointer-events-none text-[#b2945b]">
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="0.1">
                   {Array.from({length: 15}).map((_, i) => (
                       <line key={i} x1="0" y1={i*7} x2="100" y2={i*7} transform="rotate(-45 50 50)" />
                   ))}
                </svg>
            </div>

            <div className="relative z-10 flex flex-col h-full px-28 py-24">
                {/* Header Section */}
                <header className="flex justify-between items-start w-full mb-8">
                    {/* Left: Fortaleza Logo */}
                    <div className="flex flex-col items-center w-32">
                        <img src="/logoyuri.png" alt="Prefeitura de Fortaleza" width="100" className="object-contain" crossOrigin="anonymous" />
                        <div className="mt-2 text-center">
                            <p className="text-[14px] font-bold uppercase tracking-[0.2em] leading-none">Fortaleza</p>
                            <p className="text-[8px] font-medium tracking-[0.1em]">PREFEITURA</p>
                            <p className="text-[11px] font-bold mt-0.5">Educação</p>
                        </div>
                    </div>

                    {/* Center: Motif and Title */}
                    <div className="flex flex-col items-center flex-1">
                        {/* Floral Decoration */}
                        <div className="mb-6 scale-125 opacity-90">
                            <svg width="120" height="40" viewBox="0 0 120 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <circle cx="60" cy="20" r="10" fill="#e6b800" />
                                <circle cx="60" cy="20" r="7" fill="#ffd700" />
                                <path d="M40 25 Q 60 5 80 25" stroke="#b2945b" strokeWidth="1.5" strokeLinecap="round" />
                                <circle cx="45" cy="30" r="3" fill="#666" fillOpacity="0.4" />
                                <circle cx="75" cy="30" r="3" fill="#666" fillOpacity="0.4" />
                                <path d="M55 20 L 65 20 M 60 15 L 60 25" stroke="white" strokeWidth="1" />
                            </svg>
                        </div>
                        <h1 className="text-[42px] font-serif text-[#b2945b] font-black tracking-wider drop-shadow-sm uppercase italic">
                            MEDALHA DE BOAS PRÁTICAS
                        </h1>
                    </div>

                    {/* Right: FC Shield Logo */}
                    <div className="w-32 flex justify-end">
                        <div className="relative w-22 h-28 bg-[#00a651] rounded-b-[40%] rounded-t-lg border-2 border-black flex flex-col items-center justify-center shadow-xl">
                            <div className="text-[6px] text-white font-black text-center leading-tight mb-3 px-1 uppercase tracking-tighter">
                                Escola Municipal Profª<br/>Fernanda Mª de Alencar Colares
                            </div>
                            <div className="text-5xl font-black text-white tracking-tighter">FC</div>
                        </div>
                    </div>
                </header>

                {/* Recognition Statement */}
                <main className="flex-grow flex flex-col items-center justify-center text-center px-6">
                    <p className="text-[28px] leading-[1.8] text-gray-800 tracking-wide font-serif uppercase max-w-[95%]">
                        A ESCOLA PROFESSORA FERNANDA Mª DE ALENCAR COLARES TEM A HONRA DE HOMENAGEAR A (O) ESTUDANTE <strong className="text-black font-black underline decoration-[#b2945b] underline-offset-8 decoration-2">{studentName}</strong>, DO <strong className="text-black font-black">{serie} {classe} {turno}</strong> COM A <span className="text-[#b2945b] font-black">MEDALHA DE BOAS PRÁTICAS</span> EM RECONHECIMENTO À SUA MUDANÇA SIGNIFICATIVA E POSITIVA, CONTRIBUINDO PARA A MELHORIA DA ESCOLA.
                    </p>
                </main>

                {/* Footer Section */}
                <footer className="flex justify-between items-end w-full mt-auto pt-8">
                    {/* Signatures Panel */}
                    <div className="flex flex-col gap-12 pl-10 pb-4">
                        <div className="flex flex-col items-center">
                            <p className="font-dancing-script text-4xl text-[#3b5998] mb-[-12px] opacity-90 scale-x-110 tracking-tight">Jamile Moura Almeida</p>
                            <div className="w-64 border-t-2 border-black pt-1">
                                <p className="text-[12px] font-black text-center uppercase tracking-[0.3em] text-gray-700">Diretora</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                            <div className="h-10 w-44 flex items-center justify-center mb-[-12px] opacity-75">
                                <img src="/assinatura.png" alt="Signature" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                            </div>
                            <div className="w-64 border-t-2 border-black pt-1">
                                <p className="text-[12px] font-black text-center uppercase tracking-[0.3em] text-gray-700">Coordenadora</p>
                            </div>
                        </div>
                    </div>

                    {/* Medal Seal and Name Tag */}
                    <div className="flex flex-col items-center pr-10">
                        {/* The Gold Medal Seal */}
                        <div className="relative w-48 h-48 flex items-center justify-center">
                            {/* Outer Gold Disk with ribbons */}
                            <div className="absolute inset-0 bg-gradient-to-br from-[#b2945b] via-[#f7e4a1] to-[#8c6d31] rounded-full shadow-2xl border-2 border-white/20"></div>
                            
                            {/* Ribbon Decorations */}
                            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-36 h-20 -z-10 flex gap-6">
                                <div className="w-14 h-full bg-[#b2945b] skew-x-12 origin-top border-x border-[#8c6d31]"></div>
                                <div className="w-14 h-full bg-[#b2945b] -skew-x-12 origin-top border-x border-[#8c6d31]"></div>
                            </div>

                            {/* Inner Disk Details */}
                            <div className="absolute inset-2 rounded-full border-[1px] border-[#8c6d31]/50 border-dashed"></div>
                            <div className="absolute inset-4 rounded-full border-4 border-white/30 border-double"></div>

                            {/* Seal Center Content */}
                            <div className="z-10 flex flex-col items-center text-center px-4">
                                <div className="text-[9px] font-black text-[#6d511a] uppercase leading-tight mb-3 tracking-tighter">
                                    Medalha de Boas Práticas
                                </div>
                                {/* Miniature School Shield */}
                                <div className="w-16 h-20 bg-[#00a651] rounded-b-[40%] rounded-t-sm border-[1.5px] border-white shadow-lg flex flex-col items-center justify-center p-0.5">
                                    <div className="text-[4px] text-white font-black leading-none mb-1.5 uppercase px-0.5">
                                        Escola Municipal Profª<br/>Fernanda Mª Colares
                                    </div>
                                    <div className="text-2xl font-black text-white tracking-tighter">FC</div>
                                </div>
                                <div className="text-[12px] font-black text-[#6d511a] mt-3 tracking-widest">{currentYear}</div>
                            </div>
                        </div>
                        
                        {/* Repeat Name as Reference */}
                        <div className="mt-10 text-[14px] font-serif font-black italic text-gray-500 tracking-widest uppercase">
                             #{studentName}:
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
