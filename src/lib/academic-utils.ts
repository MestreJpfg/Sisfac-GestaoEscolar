'use client';

export const normalizeAcademicString = (str: string): string => {
  if (typeof str !== 'string') return '';
  return str.trim().toLowerCase()
    .replace(/[áàâã]/g, 'a')
    .replace(/[éèê]/g, 'e')
    .replace(/[íìî]/g, 'i')
    .replace(/[óòôõ]/g, 'o')
    .replace(/[úùû]/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/º/g, '')
    .replace(/\./g, '')
    .replace(/\//g, '-') 
    .replace(/[\[\]*~]/g, '') 
    .replace(/\s+/g, '_');
};

export const calculateSubjectAverage = (notas: any): number | null => {
    if (!notas || typeof notas !== 'object') return null;
    
    const etapaGrades = [notas.etapa1, notas.etapa2, notas.etapa3, notas.etapa4];
    const validGrades = etapaGrades
        .map(g => {
            if (g === null || g === undefined || String(g).trim() === '') return null;
            const numericGrade = typeof g === 'string' ? parseFloat(g.replace(',', '.')) : g;
            return isNaN(numericGrade) ? null : numericGrade;
        })
        .filter((g): g is number => g !== null);

    if (validGrades.length === 0) {
        return (notas.mediaFinal !== null && notas.mediaFinal !== undefined && !isNaN(notas.mediaFinal)) 
            ? notas.mediaFinal 
            : null;
    }

    return validGrades.reduce((sum, grade) => sum + grade, 0) / validGrades.length;
};

/**
 * Filtro rigoroso: Só considera as 9 disciplinas oficiais.
 * Tudo o resto (incluindo metadados ou variações de importação) é considerado "Metadata" e ignorado.
 */
export const isMetadataKey = (key: string, studentEnsino?: string): boolean => {
    if (!key) return true;
    const n = normalizeAcademicString(key);
    
    // Whitelist das 9 disciplinas oficiais e suas variantes comuns
    const isLinguaPortuguesa = n.includes('portuguesa') || n === 'portugues' || n === 'port' || n === 'lp' || n.includes('gramatica');
    const isMatematica = n === 'matematica' || n === 'mat';
    const isCiencias = n === 'ciencias' || n === 'cn' || n === 'ci' || n === 'cien' || n.includes('natureza');
    const isHistoria = n === 'historia' || n === 'his';
    const isGeografia = n === 'geografia' || n === 'geo';
    const isIngles = n === 'ingles' || n === 'ing' || n.includes('inglesa');
    const isEdFisica = n.includes('fisica') || n === 'edf' || n === 'edfis';
    const isReligiao = n.includes('religioso') || n === 'rel' || n === 'er' || n === 'religiao' || n === 'ensinoreligioso';
    const isArte = n.includes('arte') || n.includes('literatura');

    // Se NÃO for uma das 9 disciplinas oficiais, IGNORAR (é metadado como "NOME DA ORIGEM", "NUMERO", etc)
    if (!(isLinguaPortuguesa || isMatematica || isCiencias || isHistoria || isGeografia || isIngles || isEdFisica || isReligiao || isArte)) {
        return true;
    }

    // Regras de segmentação de Arte (F1 vs F2)
    if (studentEnsino) {
        const ensino = studentEnsino.toUpperCase();
        const isFund1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI') || ensino.includes('FUNDAMENTAL 1');
        const isFund2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII') || ensino.includes('FUNDAMENTAL 2');

        // Fundamental 1 usa apenas "Arte", ignora "Literatura"
        if (isFund1 && n.includes('literatura')) return true;
        // Fundamental 2 usa obrigatoriamente "Arte/Literatura", ignora "Arte" simples
        if (isFund2 && n === 'arte') return true;
    }

    return false;
};

export const calculateAnnualAverage = (boletimAno: any, studentEnsino?: string): number => {
    if (!boletimAno || !boletimAno.notas || typeof boletimAno.notas !== 'object') {
        return 0;
    }

    const disciplineKeys = Object.keys(boletimAno.notas);
    const allSubjectAverages: number[] = [];
    
    disciplineKeys.forEach(key => {
        if (isMetadataKey(key, studentEnsino)) return;
        
        const average = calculateSubjectAverage(boletimAno.notas[key]);
        if (average !== null) {
            allSubjectAverages.push(average);
        }
    });

    if (allSubjectAverages.length === 0) {
        return 0;
    }

    const sum = allSubjectAverages.reduce((acc, curr) => acc + curr, 0);
    return sum / allSubjectAverages.length;
};