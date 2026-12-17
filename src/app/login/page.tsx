"use client";
import Link from "next/link";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (res.ok) {
        router.push("/admin");
      } else {
        setError(data.error || "Sign-in failed. Please try again.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    // A night panel in both themes: the night tokens turn the card, fields and button dark, the button marigold.
    <div className="night grid min-h-screen place-items-center bg-night-deep p-6">
      <Card className="w-full max-w-100 gap-0 px-6 py-8 sm:px-8 sm:py-12">
        <div className="mb-8 text-center">
          <small className="block text-xs tracking-[0.08em] text-muted-foreground">Hotel</small>
          <span className="font-heading text-lg">Ganga Imperial</span>
        </div>
        <h1 className="mb-2 text-center text-xl">Admin login</h1>
        <p className="mx-auto mb-8 text-center text-sm text-muted-foreground">Sign in to manage your hotel</p>

        {/* Always mounted so screen readers announce wrong-password and rate-limit messages when they appear. */}
        <div role="alert" aria-live="assertive">
          {error && (
            // No role of its own: the live region around it announces it.
            <Alert variant="destructive" role={undefined} id="login-error" className="mb-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <form className="grid gap-6" onSubmit={handleSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="email" className="font-normal text-muted-foreground">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              aria-invalid={!!error || undefined}
              aria-describedby={error ? "login-error" : undefined}
              autoFocus
              className="bg-background placeholder:text-muted-foreground/70"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password" className="font-normal text-muted-foreground">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Your password"
              required
              aria-invalid={!!error || undefined}
              aria-describedby={error ? "login-error" : undefined}
              className="bg-background placeholder:text-muted-foreground/70"
            />
          </div>
          <Button className="w-full text-base" type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <Link
          href="/"
          className="mt-6 flex min-h-11 items-center justify-center text-sm text-muted-foreground hover:text-foreground"
        >
          Back to website
        </Link>
      </Card>
    </div>
  );
}
