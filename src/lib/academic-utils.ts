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
 * Verifica se uma chave do objeto de notas é um metadado administrativo ou
 * uma disciplina que deve ser ignorada para o segmento específico.
 */
export const isMetadataKey = (key: string, studentEnsino?: string): boolean => {
    const normKey = normalizeAcademicString(key);
    
    // Lista exaustiva de metadados que NÃO são disciplinas
    const exactMetadata = [
        'aluno', 'nome', 'rm', 'matricula', 'id', 'censo', 'id_censo', 'cpf', 
        'cpf_aluno', 'serie', 'classe', 'turma', 'turno', 'ensino', 'filiacao', 
        'filiacao_1', 'filiacao_2', 'cpffiliacao1', 'nascimento', 'data_nascimento',
        'telefone', 'telefones', 'endereco', 'responsavel', 'mae', 'pai', 
        'situacao', 'status', 'data', 'resultado', 'info', 'updatedat', 'createdat',
        'transporte_escolar', 'carteira_estudante', 'nee', 'n', 'num', 'numero',
        'seq', 'sequencial', 'frequencia', 'freq', 'faltas', 'total_faltas', 'media_global',
        'resultado_final', 'parecer', 'conselho', 'situacao_final', 'idade', 'sexo',
        'cor_raca', 'escola', 'unidade', 'observacoes', 'obs'
    ];

    if (exactMetadata.includes(normKey)) return true;
    
    // Ignorar chaves muito curtas ou puramente numéricas (frequentemente lixo de Excel)
    if (normKey.length <= 2 || /^\d+$/.test(normKey)) return true;

    // Regras de segmentação de Arte
    if (studentEnsino) {
        const ensino = studentEnsino.toUpperCase();
        const isFund1 = ensino.includes('FUNDAMENTAL I') || ensino.includes('EFI');
        const isFund2 = ensino.includes('FUNDAMENTAL II') || ensino.includes('EFII');

        // Fundamental 1 usa "Arte", ignora variações de "Literatura"
        if (isFund1 && (normKey.includes('literatura') || normKey.includes('arte-literatura'))) return true;
        // Fundamental 2 usa "Arte/Literatura", ignora "Arte" simples
        if (isFund2 && normKey === 'arte') return true;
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
