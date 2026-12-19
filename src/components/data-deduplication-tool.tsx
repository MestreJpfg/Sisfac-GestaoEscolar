
'use client';

import { useState } from 'react';
import { useFirestore } from '@/firebase';
import { collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { Button } from './ui/button';
import { Loader2, UserMinus, ShieldCheck, AlertTriangle } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';

interface DataDeduplicationToolProps {
    onComplete?: () => void;
}

/**
 * Ferramenta para localizar e eliminar duplicados entre Ativos e Ex-Alunos.
 * Critério: RM (ID do documento).
 */
export default function DataDeduplicationTool({ onComplete }: DataDeduplicationToolProps) {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [isProcessing, setIsProcessing] = useState(false);

    const handleDeduplicate = async () => {
        if (!firestore) return;

        setIsProcessing(true);
        toast({
            title: "Processando Saneamento...",
            description: "Cruzando RMs entre as bases Ativa e Histórica.",
        });

        try {
            // 1. Buscar todos os alunos ativos (IDs são RMs)
            const activeSnapshot = await getDocs(collection(firestore, 'alunos'));
            const activeRms = new Set(activeSnapshot.docs.map(d => String(d.id)));

            // 2. Buscar todos os ex-alunos
            const exSnapshot = await getDocs(collection(firestore, 'exalunos'));
            
            let batch = writeBatch(firestore);
            let deletedCount = 0;
            let opsInBatch = 0;

            // 3. Identificar quem está em exalunos mas também está em alunos
            for (const exDoc of exSnapshot.docs) {
                const exRm = String(exDoc.id);
                if (activeRms.has(exRm)) {
                    batch.delete(exDoc.ref);
                    deletedCount++;
                    opsInBatch++;

                    // Limite do Firestore é 500 por lote. Usamos 450 por segurança.
                    if (opsInBatch >= 450) {
                        await batch.commit();
                        batch = writeBatch(firestore);
                        opsInBatch = 0;
                    }
                }
            }

            if (opsInBatch > 0) {
                await batch.commit();
            }

            if (deletedCount > 0) {
                toast({
                    title: "Saneamento Concluído!",
                    description: `${deletedCount} registos duplicados foram removidos do Histórico com sucesso.`,
                });
                if (onComplete) onComplete();
            } else {
                toast({
                    title: "Base íntegra",
                    description: "Não foram encontrados alunos duplicados no Histórico para os ativos atuais.",
                });
            }

        } catch (error: any) {
            console.error("Erro na limpeza de duplicados:", error);
            toast({
                variant: "destructive",
                title: "Erro na Operação",
                description: "Não foi possível completar o saneamento da base. Verifique a sua ligação.",
            });
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button variant="outline" className="w-full border-primary/20 hover:bg-primary/5 font-black uppercase text-[10px] tracking-widest gap-2 shadow-sm" disabled={isProcessing}>
                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserMinus className="h-4 w-4 text-primary" />}
                    Saneamento de Base
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-primary" />
                        Eliminar Duplicados (RM)
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-sm font-medium">
                        Esta ferramenta irá procurar alunos que constam simultaneamente na base de **Ativos** e no **Histórico (Ex-Alunos)**.
                        <br /><br />
                        O critério de cruzamento é o **RM**. Se um aluno for encontrado em ambas as listas, o registo no **Histórico será apagado permanentemente** para garantir a unicidade dos dados.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeduplicate} className="bg-primary hover:bg-primary/90 font-bold uppercase text-xs">
                        Confirmar e Limpar
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
