'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { useAuth, useFirestore } from '@/firebase';
import { 
  signInWithEmailAndPassword, 
  type User, 
  GoogleAuthProvider, 
  signInWithPopup, 
  fetchSignInMethodsForEmail,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Eye, EyeOff, KeyRound } from 'lucide-react';
import Image from 'next/image';
import AppFooter from '@/components/app-footer';
import Link from 'next/link';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

const loginSchema = z.object({
  email: z.string().email({ message: 'Por favor, insira um email válido.' }),
  password: z.string().min(6, { message: 'A senha deve ter pelo menos 6 caracteres.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const GoogleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg role="img" viewBox="0 0 24 24" {...props} xmlns="http://www.w3.org/2000/svg">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
);

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleAuthSuccess = async (user: User) => {
    if (!firestore || !user) {
      setIsLoading(false);
      setIsGoogleLoading(false);
      return;
    }
  
    const userDocRef = doc(firestore, 'users', user.uid);
    
    try {
      const userDoc = await getDoc(userDocRef);
      const adminEmails = ['mestrejpfg@gmail.com', 'fortalezaem@gmail.com', 'mestrejp@hotmail.com']; 
      const userEmail = user.email?.toLowerCase() || '';
      const isMasterAdmin = adminEmails.includes(userEmail);

      if (userDoc.exists()) {
          const userData = userDoc.data();
          const updates: any = {};
          
          if (!userData.createdAt) updates.createdAt = new Date().toISOString();
          
          if (isMasterAdmin && (userData.profileId !== 'Administrador' || !userData.profileCompleted)) {
              updates.profileId = 'Administrador';
              updates.profileCompleted = true; 
          }

          if (Object.keys(updates).length > 0) {
              setDocumentNonBlocking(userDocRef, updates, { merge: true });
          }
          
          router.push(userData?.profileCompleted || isMasterAdmin ? '/dashboard' : '/profile');
      } else {
          const newUserData = {
              uid: user.uid,
              name: user.displayName || userEmail.split('@')[0] || 'Novo Utilizador',
              email: userEmail,
              profileId: isMasterAdmin ? 'Administrador' : 'Aluno',
              customPermissions: [],
              createdAt: new Date().toISOString(),
              photoURL: user.photoURL || null,
              profileCompleted: isMasterAdmin, 
          };
      
          setDocumentNonBlocking(userDocRef, newUserData);
          router.push(isMasterAdmin ? '/dashboard' : '/profile');
      }
    } catch (error: any) {
        if (auth.currentUser) {
            const permissionError = new FirestorePermissionError({
              path: userDocRef.path,
              operation: 'get'
            });
            errorEmitter.emit('permission-error', permissionError);
        }
        setIsLoading(false);
        setIsGoogleLoading(false);
    }
  };
  
  const handleForgotPassword = async () => {
    const email = form.getValues('email');
    if (!email || !z.string().email().safeParse(email).success) {
      toast({ 
        variant: 'destructive', 
        title: 'Email necessário', 
        description: 'Por favor, introduza um email válido no campo acima para resetar a sua senha.' 
      });
      return;
    }

    if (!auth) return;
    
    setIsResetting(true);
    try {
      await sendPasswordResetEmail(auth, email);
      toast({ 
        title: 'Email Enviado', 
        description: 'Um link para redefinir a sua senha foi enviado para o seu email.' 
      });
    } catch (error: any) {
      toast({ 
        variant: 'destructive', 
        title: 'Erro no Reset', 
        description: 'Não foi possível enviar o email de recuperação. Verifique o endereço.' 
      });
    } finally {
      setIsResetting(false);
    }
  };

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    if (!auth) {
        setIsLoading(false);
        return;
    }
    try {
      const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
      await handleAuthSuccess(userCredential.user);
    } catch (error: any) {
      let title = 'Erro no Login';
      let description = 'Credenciais inválidas. Verifique o seu email e senha.';
      
      if (error.code === 'auth/too-many-requests') {
          description = 'Muitas tentativas falhadas. A sua conta foi bloqueada temporariamente.';
      } else {
          try {
            const methods = await fetchSignInMethodsForEmail(auth, data.email);
            if (methods.includes('google.com')) {
                title = "Conta Google Detectada";
                description = "Este email está associado a um login com Google. Utilize o botão 'Entrar com Google'.";
            }
          } catch (fetchError) {}
      }
      toast({ variant: 'destructive', title, description });
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    if (!auth) {
        setIsGoogleLoading(false);
        return;
    }
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      await handleAuthSuccess(result.user);
    } catch (error: any) {
      let message = 'Não foi possível autenticar. Tente novamente.';
      
      if (error.code === 'auth/popup-closed-by-user') {
          message = 'A janela de autenticação foi fechada antes da conclusão.';
      } else if (error.code === 'auth/popup-blocked') {
          message = 'O navegador bloqueou a janela de autenticação. Por favor, permita pop-ups para este site e tente novamente.';
      } else if (error.code === 'auth/operation-not-allowed') {
          message = 'O login com Google não está ativado no seu projeto Firebase.';
      } else if (error.code === 'auth/unauthorized-domain') {
          message = 'Este domínio não está autorizado para autenticação no Firebase.';
      }

      toast({ 
        variant: 'destructive', 
        title: 'Erro no Login com Google', 
        description: message 
      });
      setIsGoogleLoading(false);
    }
  };

  if (!isMounted) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <main className="flex-grow flex items-center justify-center p-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
        <main className="flex-grow flex items-center justify-center p-4 sm:p-8">
        <Card className="w-full max-w-md mx-auto shadow-2xl border-primary/10">
            <CardHeader className="text-center pb-2">
              <div className="mx-auto mb-4 w-24 h-24 relative">
                <Image src="/logoyuri.png" alt="Logo Yuri" width={96} height={96} className="object-contain rounded-xl" priority />
              </div>
              <CardTitle className="text-3xl font-bold tracking-tight">Bem-vindo!</CardTitle>
              <CardDescription className="text-base">Gestão Escolar Eficiente e Segura</CardDescription>
            </CardHeader>
            <CardContent>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Email Institucional</FormLabel>
                        <FormControl>
                        <Input placeholder="nome@escola.pt" {...field} className="h-11" />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                    <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Palavra-passe</FormLabel>
                          <button 
                            type="button" 
                            onClick={handleForgotPassword}
                            disabled={isResetting}
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            {isResetting ? 'A processar...' : 'Esqueceu a senha?'}
                          </button>
                        </div>
                        <div className="relative">
                            <FormControl>
                                <Input 
                                type={showPassword ? 'text' : 'password'} 
                                placeholder="Sua senha" 
                                {...field} 
                                className="h-11 pr-10"
                                />
                            </FormControl>
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground transition-colors"
                            >
                                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            </button>
                        </div>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                <Button type="submit" className="w-full h-11 text-base font-bold shadow-lg" disabled={isLoading || isGoogleLoading}>
                    {isLoading || isGoogleLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <KeyRound className="mr-2 h-5 w-5" />}
                    {isLoading || isGoogleLoading ? 'A entrar...' : 'Entrar no Sistema'}
                </Button>
                </form>
            </Form>
             <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-4 text-muted-foreground font-medium">
                    Ou autentique-se com
                    </span>
                </div>
            </div>
             <Button variant="outline" className="w-full h-11 border-primary/20 hover:bg-primary/5 transition-colors" onClick={handleGoogleSignIn} disabled={isLoading || isGoogleLoading}>
                {isGoogleLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <GoogleIcon className="mr-2 h-5 w-5" />}
                Continuar com Google
            </Button>
             <p className="mt-8 text-center text-sm text-muted-foreground">
                Ainda não tem acesso?{' '}
                <Link href="/signup" className="font-bold text-primary hover:underline">
                  Solicitar Registro
                </Link>
            </p>
            </CardContent>
        </Card>
        </main>
        <AppFooter />
    </div>
  );
}
