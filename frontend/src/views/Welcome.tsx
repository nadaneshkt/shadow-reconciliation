export default function Welcome() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="p-6 rounded-2xl shadow-md space-y-4 max-w-md w-full border border-gray-200">
        <h1 className="text-3xl font-semibold">Welcome to Shadow Reconciliation</h1>
        <p>Please choose your path to get started</p>

        <div className="flex space-x-4">
          <a
            href="/login"
            className="flex-1 p-2 text-center rounded-md bg-blue-500 text-gray-50 font-semibold">
            Login
          </a>

          <a
            href="/register"
            className="flex-1 p-2 text-center rounded-md border border-blue-500 font-semibold">
            Register
          </a>
        </div>
      </div>
    </div>
  );
}

