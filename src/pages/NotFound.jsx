import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-animated text-white">
      <Navbar />
      <main className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
        <p className="font-Lexend text-sm font-semibold uppercase tracking-[0.2em] text-[#00CBB8]">404 — Page not found</p>
        <h1 className="mt-4 font-Lexend text-3xl font-bold sm:text-5xl">This page isn&apos;t here</h1>
        <p className="mt-4 max-w-xl text-slate-300">The link may be outdated, or the page may have moved. Browse courses or return to the home page.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/Course" className="btn-neon rounded-full px-6 py-3 font-semibold">Browse courses</Link>
          <Link to="/" className="rounded-full border border-white/20 px-6 py-3 font-semibold text-white hover:border-[#00CBB8] hover:text-[#00CBB8]">Go home</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
