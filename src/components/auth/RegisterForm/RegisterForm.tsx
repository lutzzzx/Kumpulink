'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { registerUser } from '@/actions/auth.actions'
import { RegisterSchema } from '@/schemas/auth.schema'
import styles from './RegisterForm.module.css'

export function RegisterForm(): React.JSX.Element {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [validationErrors, setValidationErrors] = useState<{ name?: string; email?: string; password?: string }>({})

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setValidationErrors({})

    const parsed = RegisterSchema.safeParse({ name, email, password })
    if (!parsed.success) {
      const fieldErrors: { name?: string; email?: string; password?: string } = {}
      parsed.error.issues.forEach((err) => {
        if (err.path[0] === 'name') fieldErrors.name = err.message
        if (err.path[0] === 'email') fieldErrors.email = err.message
        if (err.path[0] === 'password') fieldErrors.password = err.message
      })
      setValidationErrors(fieldErrors)
      return
    }

    setLoading(true)

    try {
      const res = await registerUser({ name, email, password })
      if (res.success) {
        setSuccess('Account created! Redirecting you to sign in...')
        setTimeout(() => {
          router.push('/login')
        }, 1800)
      } else {
        setError(res.error || 'Failed to register. Please try again.')
        setLoading(false)
      }
    } catch {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <Card variant="raised" className={styles.cardContainer}>
      <form className={styles.formContainer} onSubmit={handleSubmit}>
        <div className={styles.headerBlock}>
          <span className={styles.badge}>Get Started</span>
          <h1 className={styles.title}>Create your account</h1>
          <p className={styles.subtitle}>Build your private, self-organized bookmark collection.</p>
        </div>

        {error && (
          <div className={styles.errorAlert} role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className={styles.successAlert} role="status">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>{success}</span>
          </div>
        )}

        <Input
          label="Full Name"
          type="text"
          placeholder="Alex Rivera"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={validationErrors.name}
          disabled={loading || !!success}
          autoComplete="name"
          required
        />

        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={validationErrors.email}
          disabled={loading || !!success}
          autoComplete="email"
          required
        />

        <div className={styles.passwordField}>
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={validationErrors.password}
            disabled={loading || !!success}
            autoComplete="new-password"
            className={styles.passwordInput}
            required
          />
          <button
            type="button"
            className={styles.toggleVisibilityBtn}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            disabled={loading || !!success}
          >
            {showPassword ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={styles.submitBtn}
          disabled={loading || !!success}
        >
          {loading ? 'Creating Account...' : 'Create Free Account'}
        </Button>

        <div className={styles.divider}>
          <span>Already have an account?</span>
        </div>

        <p className={styles.footer}>
          <Link href="/login" className={styles.link}>
            Sign in instead →
          </Link>
        </p>
      </form>
    </Card>
  )
}
