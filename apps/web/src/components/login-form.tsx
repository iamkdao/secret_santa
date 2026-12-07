import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router"

import { Button } from "@workspace/ui/components/button"
import { Field, FieldGroup, FieldLabel } from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"

export function LoginForm({ className }: { className: string }) {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError("")

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: data.get("username"),
          password: data.get("password"),
        }),
      })
      if (response.ok && response.headers.get("content-type")?.includes("application/json")) {
        navigate("/", { replace: true })
      } else if (response.status === 401) {
        setError("Invalid username or password.")
      } else if (response.status === 429) {
        setError("Too many attempts. Try again in a minute.")
      } else {
        setError("Could not log in. Try again.")
      }
    } catch {
      setError("Could not reach the server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <form className={className} method="post" onSubmit={signIn}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Log in to your account</h1>
        </div>
        <Field>
          <FieldLabel htmlFor="username">Username</FieldLabel>
          <Input id="username" name="username" autoComplete="username" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Field>
          <Button type="submit" disabled={pending}>{pending ? "Logging in…" : "Log in"}</Button>
        </Field>
        <Link to="/register" className="text-center text-sm underline">Create an account</Link>
      </FieldGroup>
    </form>
  )
}
