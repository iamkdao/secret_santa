import { useState, type FormEvent } from "react"
import { Link } from "react-router"

import { Button } from "@workspace/ui/components/button"
import { Field, FieldGroup, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

import { AuthLayout } from "../login/LoginPage"

export function RegisterPage() {
    const [pending, setPending] = useState(false)
    const [error, setError] = useState("")
    const [created, setCreated] = useState(false)

    async function register(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        setPending(true)
        setError("")
        setCreated(false)

        try {
            const response = await fetch("/api/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: data.get("name"),
                    username: data.get("username"),
                    dob: data.get("dob"),
                    password: data.get("password"),
                    budgetCents: Math.round(Number(data.get("budget")) * 100) ?? null,
                }),
            })
            if (response.status === 201) {
                form.reset()
                setCreated(true)
            } else if (response.status === 429) {
                setError("Too many attempts. Try again in a minute.")
            } else if (response.status === 409) {
                setError("That username is already taken.")
            } else if (response.status === 400 && response.headers.get("content-type")?.includes("application/json")) {
                const body = await response.json()
                setError(body.error ?? "Check the participant details and try again.")
            } else {
                setError("Could not register the participant. Try again.")
            }
        } catch {
            setError("Could not reach the server. Try again.")
        } finally {
            setPending(false)
        }
    }

    return (
        <AuthLayout>
            <form className="w-full max-w-xs" method="post" onSubmit={register}>
                <FieldGroup>
                    <div className="flex flex-col items-center gap-1 text-center">
                        <h1 className="text-2xl font-bold">Create an account</h1>
                    </div>
                    <Field>
                        <FieldLabel htmlFor="name">Name</FieldLabel>
                        <Input id="name" name="name" autoComplete="off" maxLength={100} required />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="username">Username</FieldLabel>
                        <Input id="username" name="username" autoComplete="off" maxLength={40} required />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="dob">Date of birth</FieldLabel>
                        <Input id="dob" name="dob" type="date" required />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="password">Password</FieldLabel>
                        <Input id="password" name="password" type="password" autoComplete="new-password" required />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="budget">Wishlist budget ($)</FieldLabel>
                        <Input id="budget" name="budget" type="number" min="0" max="21474836.47" step="0.01" />
                    </Field>
                    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
                    {created && <p className="text-sm" role="status">Your account is ready. You can now log in.</p>}
                    <Field>
                        <Button type="submit" disabled={pending}>{pending ? "Registering…" : "Register"}</Button>
                    </Field>
                    <Link to="/login" className="text-center text-sm underline">Back to log in</Link>
                </FieldGroup>
            </form>
        </AuthLayout>
    )
}
