'use client';

import { redirect } from 'next/navigation';

export default function BolaMalucaPage() {
    // Redirecionamento permanente para evitar ciclos de renderização por sensores
    redirect('/dashboard/games');
}
