import LoginButton from '@/components/LoginButton'

export default function LoginPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <h1 className="text-3xl font-bold mb-2">Carbonbelt</h1>
        <p className="text-gray-500 mb-10">
          Sign in with your World App wallet to continue.
        </p>
        <LoginButton />
      </div>
    </main>
  )
}
