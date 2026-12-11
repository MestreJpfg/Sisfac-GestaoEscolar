"use client";

import Image from "next/image";
import OfficialFooter from "./official-footer";

interface StudentTransferDeclarationProps {
    student: any | null;
}

export default function StudentTransferDeclaration({ student }: StudentTransferDeclarationProps) {
    if (!student) return null;

    const today = new Date();
    const currentYear = today.getFullYear();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    }).format(today);

    return (
        <div id={`transfer-declaration-${student.rm}`} className="bg-white text-black font-sans" style={{ width: '210mm', height: '297mm', fontFamily: 'Arial, sans-serif' }}>
            <div className="flex flex-col h-full p-8">
                {/* Cabeçalho */}
                <header className="flex flex-col items-center text-center text-[9px] font-bold mb-4">
                    <div className="flex items-center gap-4 mb-4">
                       <img src="/logoyuri.png" alt="Logo da Prefeitura de Fortaleza" width="50" height="50" crossOrigin="anonymous" />
                       <div className="h-10 border-l border-gray-400"></div>
                       <span className="text-xl font-semibold">EDUCAÇÃO</span>
                    </div>
                    <p className="text-xs font-bold uppercase">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES - EI / EF</p>
                    <p className="text-[8px] font-bold uppercase tracking-tight">COORDENADORIA DO DISTRITO DE EDUCACAO 6</p>
                    <p className="text-[8px] font-normal">AVENIDA PROFESSOR JOSE ARTHUR DE CARVALHO, Nº 1540, LAGOA REDONDA (85) 34883209 CODEDU: 7183 | MEC-INEP: 23070188</p>
                </header>
                
                {/* Título da Declaração */}
                <div className="text-center my-8">
                    <h1 className="text-2xl font-bold tracking-wider uppercase">DECLARAÇÃO DE TRANSFERÊNCIA</h1>
                </div>

                {/* Corpo da Declaração com Marca d'Água */}
                <main className="relative text-base leading-relaxed text-justify flex-grow">
                    <div className="absolute inset-0 flex items-center justify-center -z-10 opacity-15">
                        <img src="/selo.png" alt="Selo da Escola" width="400" height="400" crossOrigin="anonymous" />
                    </div>
                    <div className="space-y-6 pt-4">
                        <p className="indent-12">
                            Declaramos, para os devidos fins, que o(a) aluno(a) <strong className="font-bold">{student.nome || 'N/A'}</strong>, 
                            nascido(a) em {student.data_nascimento || 'N/A'}, filho(a) de {student.filiacao_1 || 'N/A'} e {student.filiacao_2 || 'N/A'},
                            esteve regularmente matriculado(a) nesta instituição de ensino no ano letivo de {currentYear}, cursando o(a) <strong className="font-bold">{student.serie || 'N/A'}</strong> do 
                            <strong className="font-bold"> {student.ensino || 'N/A'}</strong>, na classe <strong className="font-bold">{student.classe || 'N/A'}</strong>, 
                            no turno da <strong className="font-bold">{student.turno || 'N/A'}</strong>.
                        </p>
                        <p className="indent-12">
                            Informamos que foi solicitada a <strong className="font-bold">transferência</strong> do(a) referido(a) aluno(a) para outra unidade escolar.
                        </p>
                    </div>
                     <p className="mt-16 mb-8 text-center text-base">
                        Fortaleza, {formattedDate}.
                    </p>
                </main>

                {/* Rodapé Padronizado */}
                <footer className="flex flex-col items-center justify-center text-center pt-2 mt-auto">
                    <div className="w-full max-w-[220px] mx-auto text-center mb-4">
                        <div className="relative h-16 w-full mb-1">
                            <img src="/assinatura.png" alt="Assinatura Gestão Escolar" style={{ width: '100%', height: '100%', objectFit: 'contain' }} crossOrigin="anonymous" />
                        </div>
                        <div className="border-t border-black w-full pt-1">
                            <p className="font-bold text-xs">DIRETOR(A)</p>
                        </div>
                    </div>
                    <OfficialFooter />
                </footer>
            </div>
        </div>
    );
}
