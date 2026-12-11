'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { useFirestore } from '@/firebase';
import { collection, getDocs, query } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Button } from './ui/button';
import { HardDriveDownload, Loader2, FileSpreadsheet } from 'lucide-react';

export default function DataExporter() {
  const [isExporting, setIsExporting] = useState(false);
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleExport = async () => {
    if (!firestore) return;

    setIsExporting(true);
    toast({ title: 'Preparando Arquivo...', description: 'Processando base de dados de alunos.' });

    try {
      const q = query(collection(firestore, 'alunos'));
      const querySnapshot = await getDocs(q);
      const studentsData = querySnapshot.docs.map((doc) => doc.data());

      if (studentsData.length === 0) {
        toast({ variant: 'destructive', title: 'Nada para exportar', description: 'A base de alunos está vazia.' });
        setIsExporting(false);
        return;
      }

      // Processamento de Dados (Flattening do Boletim)
      const flattenedData = studentsData.map((student) => {
        const flat: any = {
            RM: student.rm || '',
            NOME: student.nome || '',
            ENSINO: student.ensino || '',
            SERIE: student.serie || '',
            TURMA: student.classe || '',
            TURNO: student.turno || '',
            NASCIMENTO: student.data_nascimento || '',
            STATUS: student.status || 'ATIVO',
            NEE: student.nee ? 'SIM' : 'NÃO',
            TELEFONES: Array.isArray(student.telefones) ? student.telefones.join('; ') : (student.telefones || ''),
            MAE_RESPONSAVEL: student.filiacao_1 || '',
            PAI: student.filiacao_2 || '',
        };

        // Adicionar Notas do Ciclo Atual (Primeiro Ano Encontrado no Objeto)
        if (student.boletim) {
          const years = Object.keys(student.boletim).sort().reverse();
          if (years.length > 0) {
              const currentYear = years[0];
              const notas = student.boletim[currentYear].notas || {};
              
              Object.keys(notas).forEach(discKey => {
                  const subject = notas[discKey];
                  const colBase = `${discKey.toUpperCase()}_${currentYear}`;
                  flat[`${colBase}_B1`] = subject.etapa1 ?? '-';
                  flat[`${colBase}_B2`] = subject.etapa2 ?? '-';
                  flat[`${colBase}_B3`] = subject.etapa3 ?? '-';
                  flat[`${colBase}_B4`] = subject.etapa4 ?? '-';
                  flat[`${colBase}_MEDIA`] = subject.mediaFinal ?? '-';
              });
          }
        }
        return flat;
      });

      const worksheet = XLSX.utils.json_to_sheet(flattenedData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Alunos Ativos');

      XLSX.writeFile(workbook, `Backup_Escolar_${new Date().toISOString().split('T')[0]}.xlsx`);

      toast({ title: 'Exportação Concluída!', description: `${studentsData.length} registos gerados.` });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Erro ao Gerar Backup' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button onClick={handleExport} variant="outline" className="w-full h-11 font-black uppercase text-[10px] tracking-widest gap-2 shadow-sm" disabled={isExporting}>
      {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 text-green-600" />}
      <span>{isExporting ? 'A Processar...' : 'Exportar XLSX'}</span>
    </Button>
  );
}
