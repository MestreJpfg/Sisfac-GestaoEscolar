
'use client';

import { BadgeCheck, GraduationCap } from 'lucide-react';
import OfficialFooter from './official-footer';

interface StudentConclusionCertificateProps {
    student: any;
    year?: string;
}

export default function StudentConclusionCertificate({ student, year }: StudentConclusionCertificateProps) {
    if (!student) return null;

    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(today);
    const conclusionYear = year || student.trajectoryData?.find((t: any) => t.anoSerie === '9º ANO')?.anoCivil || today.getFullYear().toString();

    return (
        <div 
            className="bg-white text-black p-12 flex flex-col justify-between relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            {/* Moldura Institucional Dupla */}
            <div className="absolute inset-0 border-[14px]" style={{ borderColor: '#00857F' }}>
                <div className="absolute inset-2 border-2" style={{ borderColor: '#F38A00' }}></div>
            </div>

            {/* Marca d'água de Fundo */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
                <GraduationCap size={650} />
            </div>

            <div className="relative z-10 flex flex-col h-full items-center text-center">
                {/* Cabeçalho de Estado */}
                <header className="w-full flex justify-between items-center mb-10">
                    <img src="/logoyuri.png" alt="Logo" width="85" height="85" crossOrigin="anonymous" />
                    <div className="flex-1 px-10">
                        <h2 className="text-2xl font-black tracking-tighter text-[#00857F] uppercase">
                            Prefeitura Municipal de Fortaleza
                        </h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.3em] mt-1">
                            Secretaria Municipal de Educação • Distrito 06
                        </p>
                    </div>
                    <img src="/selo.png" alt="Selo" width="85" height="85" crossOrigin="anonymous" />
                </header>

                {/* Título Principal */}
                <main className="flex-grow flex flex-col items-center justify-center space-y-10 w-full max-w-5xl">
                    <div className="space-y-2">
                        <h1 className="text-6xl font-black tracking-[0.15em] text-[#b2945b] uppercase italic" style={{ fontFamily: 'Times New Roman, serif' }}>
                            Certificado de Conclusão
                        </h1>
                        <div className="h-1 w-64 bg-[#F38A00] mx-auto rounded-full"></div>
                    </div>
                    
                    <div className="space-y-6">
                        <p className="text-xl font-medium text-gray-600">Certificamos, para os devidos fins legais, que o(a) aluno(a):</p>
                        <p 
                          className="text-7xl text-black border-b-2 border-gray-300 pb-2 px-8 inline-block font-dancing-script" 
                          style={{ fontFamily: 'var(--font-dancing-script), cursive', textTransform: 'none' }}
                        >
                            {student.nome}
                        </p>
                    </div>

                    <div className="max-w-4xl px-10">
                        <p className="text-2xl leading-relaxed text-gray-800 text-center">
                            Concluiu com êxito o <strong className="text-[#00857F] font-black uppercase">Ensino Fundamental</strong> no ano civil de <strong>{conclusionYear}</strong>, 
                            conforme o Regimento Escolar desta Unidade e a Legislação de Ensino em vigor, estando apto(a) a prosseguir seus estudos no <strong className="text-[#F38A00] font-black uppercase">Ensino Médio</strong>.
                        </p>
                        <p className="text-sm font-bold text-gray-400 mt-6 uppercase tracking-widest">
                            RM: {student.rm} • INEP: 23070188
                        </p>
                    </div>
                </main>

                {/* Local, Data e Assinaturas */}
                <footer className="w-full mt-10">
                    <p className="text-lg font-bold text-gray-800 mb-12">
                        Fortaleza, {formattedDate}.
                    </p>
                    <div className="flex justify-around items-end w-full px-24">
                        <div className="flex flex-col items-center">
                            <div className="h-16 w-56 relative mb-1 flex items-end justify-center">
                                <img src="/assinatura.png" alt="Assinatura" width="160" crossOrigin="anonymous" />
                            </div>
                            <div className="w-64 border-t border-black pt-2">
                                <p className="font-black text-[10px] uppercase text-[#00857F]">Direção Geral</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                             <div className="h-16 w-56 mb-1 flex items-center justify-center">
                                <BadgeCheck className="h-14 w-14 text-[#F38A00] opacity-40" />
                             </div>
                            <div className="w-64 border-t border-black pt-2">
                                <p className="font-black text-[10px] uppercase text-[#00857F]">Secretaria Escolar</p>
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
            
            <div className="mt-8 px-12">
                <OfficialFooter />
            </div>
        </div>
    );
}
