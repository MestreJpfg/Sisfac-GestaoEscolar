"use client";

import StudentReportCard from "./student-report-card";
import OfficialFooter from "./official-footer";

interface Boletim {
  [disciplina: string]: {
    etapa1?: number | null;
    etapa2?: number | null;
    etapa3?: number | null;
    etapa4?: number | null;
    mediaFinal?: number | null;
  };
}

interface ReportCardWithDeclarationProps {
    student: any | null;
    boletim: Boletim;
}

export default function ReportCardWithDeclaration({ student, boletim }: ReportCardWithDeclarationProps) {
    if (!student) return null;

    const today = new Date();
    const formattedDate = new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    }).format(today);

    return (
        <div className="bg-white text-black font-sans p-8" style={{ width: '210mm', minHeight: '297mm', fontFamily: 'Arial, sans-serif' }}>
            <div className="flex flex-col h-full">
                {/* Cabeçalho */}
                <header className="flex flex-col items-center text-center text-[9px] font-bold mb-4">
                    <div className="flex items-center gap-4 mb-2">
                       <img src="/logoyuri.png" alt="Logo" width="50" height="50" crossOrigin="anonymous" />
                       <div className="h-8 border-l border-gray-400"></div>
                       <span className="text-lg font-semibold">EDUCAÇÃO</span>
                    </div>
                    <p className="text-[10px] font-bold uppercase">ESCOLA MUNICIPAL PROFESSORA FERNANDA MARIA DE ALENCAR COLARES - EI / EF</p>
                    <p className="text-[7px]">AVENIDA PROFESSOR JOSE ARTHUR DE CARVALHO, Nº 1540, LAGOA REDONDA | INEP: 23070188</p>
                </header>
                
                {/* Título da Declaração */}
                <div className="text-center my-4">
                    <h1 className="text-xl font-bold tracking-wider uppercase">DECLARAÇÃO COM BOLETIM</h1>
                </div>

                {/* Corpo da Declaração */}
                <main className="text-sm leading-relaxed text-justify mb-4">
                    <p className="indent-8 pt-4">
                        Declaramos, para os devidos fins, que <strong className="font-bold">{student.nome || 'N/A'}</strong>, 
                        filho(a) de {student.filiacao_1 || 'N/A'} e {student.filiacao_2 || 'N/A'},
                        está regularmente matriculado(a) nesta instituição de ensino no ano letivo de {today.getFullYear()},
                        cursando a <strong className="font-bold">{student.serie || 'N/A'}</strong> do 
                        <strong className="font-bold"> {student.ensino || 'N/A'}</strong>, na classe <strong className="font-bold">{student.classe || 'N/A'}</strong>, 
                        no turno da <strong className="font-bold">{student.turno || 'N/A'}</strong>.
                    </p>
                </main>

                {/* Boletim */}
                <div className="flex-grow">
                    <StudentReportCard boletim={boletim} ensino={student.ensino} isPrintMode={true} />
                </div>

                {/* Rodapé Padronizado */}
                <footer className="flex flex-col items-center justify-center text-center pt-2 mt-auto">
                     <p className="text-center text-[9px] my-8 uppercase">
                        Fortaleza, {formattedDate}.
                    </p>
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