import { Gift } from "lucide-react"
import type { ReactNode } from "react"
import { Link } from "react-router"

import { LoginForm } from "@/components/login-form"

export function LoginPage() {
    return <AuthLayout><LoginForm className="w-full max-w-xs" /></AuthLayout>
}

export function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <main className="grid min-h-svh lg:grid-cols-2">
            <div className="flex flex-col gap-4 p-6 md:p-10">
                <Link to="/" className="flex items-center gap-2 self-center font-medium md:self-start">
                    <span className="grid size-6 place-items-center rounded-md bg-primary text-primary-foreground">
                        <Gift aria-hidden="true" className="size-4" />
                    </span>
                    Secret MF Santa
                </Link>
                <div className="flex flex-1 items-center justify-center">
                    {children}
                </div>
            </div>
            <div aria-hidden="true" className="hidden place-items-center bg-emerald-950 text-emerald-200 lg:grid">
                <Gift className="size-40" strokeWidth={0.75} />
            </div>
        </main>
    )
}
