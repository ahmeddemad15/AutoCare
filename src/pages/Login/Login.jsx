import { Link } from "react-router-dom";
import LoginForm from "./components/LoginForm";

export default function Login() {
  return (
    <div
      dir="ltr"
      className="min-h-screen bg-[#0F172A] flex items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md">
        <Link to="/" className="block text-center mb-8">
          <h1 className="text-3xl font-extrabold text-white">
            AUTO<span className="text-[#22D3EE]">CARE</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2">
            Your car care starts here
          </p>
        </Link>

        <div className="bg-[#172337] border border-slate-700/70 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-600/15 flex items-center justify-center text-3xl mb-4">
              🚗
            </div>
            <h2 className="text-2xl font-bold text-white">Welcome Back!</h2>
            <p className="text-slate-400 text-sm mt-2">
              Sign in to manage your car and services
            </p>
          </div>

          <LoginForm />

          <div className="text-center mt-7 pt-6 border-t border-slate-700">
            <p className="text-slate-400 text-sm">
              Don&apos;t have an account?
              <Link
                to="/register"
                className="text-[#22D3EE] font-bold ml-2 hover:text-cyan-300 transition"
              >
                Create a new account
              </Link>
            </p>
          </div>
        </div>

        <Link
          to="/"
          className="block text-center text-slate-500 text-sm mt-6 hover:text-[#22D3EE] transition"
        >
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}
