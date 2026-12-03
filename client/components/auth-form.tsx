import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, BusFront, LockKeyhole, Mail, Route, UserRound } from 'lucide-react'
import { errorMessage, signIn, signUp } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'

const authSchema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  confirmPassword: z.string().optional(),
})

type AuthFields = z.infer<typeof authSchema>

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate()
  const setUser = useAuthStore((state) => state.setUser)
  const [error, setError] = useState('')
  const registering = mode === 'register'
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFields>({
    resolver: zodResolver(authSchema.superRefine((values, context) => {
      if (registering && (values.name?.trim().length ?? 0) < 2) {
        context.addIssue({ code: 'custom', path: ['name'], message: 'Name must be at least 2 characters.' })
      }
      if (registering && values.password !== values.confirmPassword) {
        context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match.' })
      }
    })),
  })

  async function submit(values: AuthFields) {
    setError('')
    try {
      const email = values.email.trim().toLowerCase()
      const user = registering
        ? await signUp({ name: values.name?.trim() ?? '', email, password: values.password })
        : await signIn(email, values.password)
      setUser(user)
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true })
    } catch (caught) {
      setError(errorMessage(caught, 'Could not authenticate. Please try again.'))
    }
  }

  const validationError = Object.values(errors).find((fieldError) => fieldError?.message)?.message

  return <main className="auth-layout">
    <section className="auth-story">
      <Link to="/" className="wordmark"><span className="wordmark-icon"><Route size={19} /></span> Shuttle<span>Tracker</span></Link>
      <div className="auth-story-content">
        <div className="eyebrow"><span className="status-dot" /> CAMPUS TRANSIT, CONNECTED</div>
        <h1>Your next<br />ride is <span>closer.</span></h1>
        <p>Routes, schedules, and shuttle updates for a calmer campus commute.</p>
        <div className="auth-story-note"><span className="story-bus"><BusFront size={17} /></span><span><strong>One campus. One clear view.</strong><small>Student and transport operations workspaces.</small></span></div>
        <div className="auth-decoration" aria-hidden="true"><i /><i /><i /><i /><svg viewBox="0 0 480 150"><path d="M-20 130C74 110 67 22 161 32s110 113 205 89 73-64 132-93" /></svg></div>
      </div>
      <span className="auth-story-footer">Lovely Professional University · Campus transportation</span>
    </section>
    <section className="auth-panel">
      <Link to="/" className="auth-back"><ArrowLeft size={15} /> Back to home</Link>
      <div className="auth-box">
        <span className="auth-icon"><LockKeyhole size={18} /></span>
        <p className="eyebrow">{registering ? 'GET STARTED' : 'WELCOME BACK'}</p>
        <h2>{registering ? 'Create your account' : 'Sign in to Shuttle Tracker'}</h2>
        <p className="auth-description">{registering ? 'Your campus commute, a little more predictable.' : 'Pick up right where your campus day takes you.'}</p>
        <form className="auth-form" onSubmit={handleSubmit(submit)}>
          {registering && <label className="form-field"><span>Full name</span><div className="input-wrap"><UserRound size={16} /><input autoComplete="name" {...register('name')} placeholder="Your name" minLength={2} maxLength={100} required /></div></label>}
          <label className="form-field"><span>Email address</span><div className="input-wrap"><Mail size={16} /><input autoComplete="email" {...register('email')} type="email" placeholder="you@university.edu" maxLength={254} required /></div></label>
          <label className="form-field"><span>Password</span><div className="input-wrap"><LockKeyhole size={16} /><input autoComplete={registering ? 'new-password' : 'current-password'} {...register('password')} type="password" placeholder={registering ? 'At least 8 characters' : 'Enter your password'} minLength={8} required /></div></label>
          {registering && <label className="form-field"><span>Confirm password</span><div className="input-wrap"><LockKeyhole size={16} /><input autoComplete="new-password" {...register('confirmPassword')} type="password" placeholder="Re-enter your password" minLength={8} required /></div></label>}
          {(error || validationError) && <div className="form-error" role="alert">{error || validationError}</div>}
          <button className="button button--primary auth-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : registering ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-switch">{registering ? 'Already have an account?' : 'New to Shuttle Tracker?'} <Link to={registering ? '/login' : '/register'}>{registering ? 'Sign in' : 'Create an account'}</Link></p>
        <p className="auth-privacy">Your session is protected with a secure HttpOnly cookie. Session credentials are never stored in browser storage.</p>
      </div>
    </section>
  </main>
}
