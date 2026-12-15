'use client';

import { Star, BadgeCheck } from 'lucide-react';
import OfficialFooter from './official-footer';

interface GoodPracticesCertificateProps {
    selection: any;
}

export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);

    return (
        <div 
            className="bg-white text-black p-10 flex flex-col justify-between relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            {/* Moldura Clássica */}
            <div className="absolute inset-0 border-[12px]" style={{ borderColor: '#00857F' }}>
                <div className="absolute inset-2 border-2" style={{ borderColor: '#F38A00' }}></div>
            </div>

            {/* Fundo Decorativo (Marca d'água) */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                <Star size={600} />
            </div>

            <div className="relative z-10 flex flex-col h-full items-center text-center">
                {/* Cabeçalho */}
                <header className="w-full flex justify-between items-center mb-12">
                    <img src="/logoyuri.png" alt="Logo" width="80" height="80" crossOrigin="anonymous" />
                    <div className="flex-1 px-10">
                        <h2 className="text-2xl font-black tracking-tight text-[#00857F] uppercase">
                            Escola Municipal Professora Fernanda Maria de Alencar Colares
                        </h2>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-1">
                            Reconhecimento Institucional de Mérito e Atitude
                        </p>
                    </div>
                    <img src="/selo.png" alt="Selo" width="80" height="80" crossOrigin="anonymous" />
                </header>

                {/* Título do Certificado */}
                <main className="flex-grow flex flex-col items-center justify-center space-y-8 w-full max-w-4xl">
                    <h1 className="text-7xl font-black tracking-[0.1em] text-[#b2945b] uppercase italic" style={{ fontFamily: 'Times New Roman, serif' }}>
                        Certificado de Honra
                    </h1>
                    
                    <div className="space-y-4">
                        <p className="text-xl font-medium text-gray-600">Concedemos este título de mérito ao discente:</p>
                        <p 
                          className="text-7xl text-black border-b-4 border-[#F38A00] pb-2 inline-block font-dancing-script" 
                          style={{ fontFamily: 'var(--font-dancing-script), cursive', textTransform: 'none' }}
                        >
                            {selection.studentName}
                        </p>
                    </div>

                    <div className="bg-gray-50/80 p-8 rounded-3xl border-2 border-dashed border-[#00857F]/30 max-w-2xl">
                        <p className="text-2xl leading-relaxed text-gray-700 italic">
                            Pela sua conduta exemplar e destaque em: <br/>
                            <strong className="text-3xl text-[#00857F] not-italic uppercase font-black">
                                "{selection.reason}"
                            </strong>
                        </p>
                        <p className="text-sm font-bold text-gray-500 mt-4 uppercase tracking-tighter">
                            Ano Letivo: {selection.year} • Turma: {selection.serie} {selection.classe}
                        </p>
                    </div>
                </main>

                {/* Rodapé e Assinaturas */}
                <footer className="w-full mt-12">
                    <p className="text-lg font-bold text-gray-800 mb-12">
                        Fortaleza, {formattedDate}.
                    </p>
                    <div className="flex justify-around items-end w-full px-20">
                        <div className="flex flex-col items-center">
                            <div className="h-20 w-48 relative mb-1 flex items-end justify-center">
                                <img src="/assinatura.png" alt="Assinatura" width="160" crossOrigin="anonymous" />
                            </div>
                            <div className="w-64 border-t border-black pt-2">
                                <p className="font-black text-[10px] uppercase text-[#00857F]">Direção Escolar</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                             <div className="h-20 w-48 mb-1 flex items-center justify-center">
                                <BadgeCheck className="h-16 w-16 text-[#F38A00] opacity-30" />
                             </div>
                            <div className="w-64 border-t border-black pt-2">
                                <p className="font-black text-[10px] uppercase text-[#00857F]">Coordenação Pedagógica</p>
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
            
            <div className="mt-6 px-10">
                <OfficialFooter />
            </div>
        </div>
    );
}
