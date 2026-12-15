
'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface GoodPracticesCertificateProps {
    selection: any;
}

/**
 * IMPORTANTE: Para que este certificado funcione, a imagem enviada deve ser salva 
 * na pasta 'public' com o nome 'background-certificado.jpg'.
 */
export default function GoodPracticesCertificate({ selection }: GoodPracticesCertificateProps) {
    if (!selection) return null;

    // Normalização dos dados
    const studentName = selection.studentName?.toUpperCase() || '';
    const serie = selection.serie?.toUpperCase() || '';
    const classe = selection.classe?.toUpperCase() || '';
    const turno = selection.turno?.toUpperCase() || '';

    return (
        <div 
            className="bg-white text-black p-0 flex flex-col relative overflow-hidden" 
            style={{ width: '297mm', height: '210mm', boxSizing: 'border-box' }}
        >
            {/* IMAGEM DE FUNDO (MODELO ENVIADO) */}
            <img 
                src="/background-certificado.jpg" 
                alt="Background Certificado" 
                className="absolute inset-0 w-full h-full object-fill"
                crossOrigin="anonymous"
            />

            {/* ÁREA CENTRAL DO TEXTO (DECLARAÇÃO) */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-48 pt-10">
                <div className="max-w-[90%] space-y-6">
                    <p className="text-[22px] text-gray-800 tracking-wide uppercase leading-relaxed font-serif">
                        A ESCOLA PROFESSORA FERNANDA Mª DE<br/>
                        ALENCAR COLARES TEM A HONRA DE<br/>
                        HOMENAGEAR A (O) ESTUDANTE
                    </p>

                    <div className="py-2">
                        <h2 
                            className="text-[52px] text-black font-dancing-script leading-none" 
                            style={{ fontFamily: 'var(--font-dancing-script), cursive' }}
                        >
                            {selection.studentName}
                        </h2>
                    </div>

                    <p className="text-[22px] text-gray-800 tracking-wide uppercase leading-relaxed font-serif">
                        DO <strong className="font-black">{serie} {classe} {turno}</strong> EM RECONHECIMENTO<br/>
                        À SUA MUDANÇA SIGNIFICATIVA E POSITIVA
                    </p>
                </div>
            </div>

            {/* PREENCHIMENTO DO CAMPO #ALUNO (CANTO INFERIOR DIREITO) */}
            <div className="absolute bottom-[44px] right-[88px] w-[200px] text-left">
                 <p className="text-[10px] font-black uppercase text-gray-700 truncate tracking-tighter">
                    {selection.studentName}
                 </p>
            </div>
        </div>
    );
}
