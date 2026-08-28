import { useNavigate, useLocation } from 'react-router-dom';
import { IconArrowLeft } from '../Icons';

export default function BackButton({ fallback = '/', className = '' }) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = () => {
    if (window.history.length > 1 && location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(fallback);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Go back"
      title="Go back"
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 backdrop-blur-sm transition hover:border-[#00CBB8]/50 hover:text-[#00CBB8] ${className}`}
    >
      <IconArrowLeft className="h-5 w-5" />
    </button>
  );
}
