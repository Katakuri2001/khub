import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchCourse } from '../api/coursesApi';
import { createSubscription, fetchSubscriptions } from '../api/subscriptionsApi';
import { getPaymentQr } from '../api/settingsApi';
import { uploadFile } from '../api/request';
import { getStoredUser } from '../utils/auth';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { IconLock, IconExternalLink, IconUpload, IconCheck, IconCart } from '../components/Icons';

const TAX_RATE = 0.05;

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user] = useState(() => getStoredUser());
  const [course, setCourse] = useState(location?.state?.course || null);
  const [plan, setPlan] = useState('full');
  const [qr, setQr] = useState(null);
  const [screenshot, setScreenshot] = useState('');
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const qrData = await getPaymentQr();
        if (!cancelled && qrData) setQr(qrData);
        if (!course) {
          const id = new URLSearchParams(location.search).get('id') || location?.state?.course?.id;
          if (id) {
            const data = await fetchCourse(id);
            if (!cancelled) setCourse(data);
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [location.search, course]);

  const price = Number(course?.price) || 0;
  const total = Math.round((price + price * TAX_RATE) * 100) / 100;
  const firstPayment = Math.round((total / 2) * 100) / 100;
  const secondPayment = Math.round((total - firstPayment) * 100) / 100;

  useEffect(() => {
    let alive = true;
    async function loadExisting() {
      if (!user || !course?.id) return;
      try {
        const subs = await fetchSubscriptions();
        const list = Array.isArray(subs) ? subs : [];
        const mine = list.find((s) => String(s.courseId) === String(course.id));
        if (alive && mine && mine.paymentPlan) setPlan(mine.paymentPlan === 'half' ? 'half' : 'full');
      } catch {
        /* best effort */
      }
    }
    loadExisting();
    return () => {
      alive = false;
    };
  }, [user, course?.id]);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const result = await uploadFile(file);
      if (result?.url) setScreenshot(result.url);
      else setError('Upload returned no URL. Please try again.');
    } catch {
      setError('Failed to upload screenshot. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const complete = async () => {
    if (!course) return setError('No course selected.');
    if (!user || (!user.email && !user.id)) {
      navigate('/login');
      return;
    }
    if (!screenshot) return setError('Please upload your payment screenshot to proceed.');
    setProcessing(true);
    setError('');
    try {
      await createSubscription({
        courseId: course.id || course._id,
        course_id: course.id || course._id,
        userEmail: user.email || user.username,
        user_email: user.email || user.username,
        paymentPlan: plan,
        payment_plan: plan,
        screenshotUrl: screenshot,
        screenshot_url: screenshot,
      });
      navigate('/my-courses', { state: { justSubscribed: true, plan } });
    } catch (err) {
      setError(err?.message || 'Transaction failed. Please contact support.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#020617] via-[#0f172a] to-[#020617] text-[#2F327D] flex flex-col font-sans">
      <Navbar />
      <div className="flex-grow container mx-auto px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-[#f6f8fc] border border-[#2F327D]/10 p-4 sm:p-6 lg:p-8 rounded-3xl backdrop-blur-md relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[100px] rounded-full group-hover:bg-cyan-500/20 transition-all duration-700" />
              <h1 className="text-2xl sm:text-3xl font-bold mb-2 bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent inline-flex items-center gap-3">
                <IconLock className="text-[#00CBB8] text-2xl" /> Secure Checkout
              </h1>
              <p className="text-[#696984]/90 mb-8">Choose a payment plan, scan the official QR Code, then upload your proof.</p>

              <div className="mb-8">
                <h3 className="text-lg font-semibold text-[#2F327D] mb-4">Payment Plan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setPlan('full')}
                    className={`relative p-5 rounded-2xl border text-left transition-all duration-300 transform hover:scale-[1.02] ${plan === 'full'
                      ? 'border-cyan-400/60 bg-gradient-to-br from-cyan-500/15 to-blue-600/10 shadow-[0_0_25px_rgba(6,182,212,0.25)]'
                      : 'border-[#2F327D]/10 bg-[#f6f8fc] hover:border-[#2F327D]/10'}`}
                  >
                    {plan === 'full' && (
                      <span className="absolute -top-3 right-4 px-3 py-0.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 text-black text-xs font-bold">
                        RECOMMENDED
                      </span>
                    )}
                    <div className="flex items-center gap-2 mb-2 text-[#00CBB8] font-semibold">
                      <IconCheck /> Pay in Full
                    </div>
                    <div className="text-2xl font-bold text-[#2F327D]">${total.toFixed(2)}</div>
                    <p className="text-sm text-[#696984]/90 mt-2">One single payment. Unlock all content as soon as the admin verifies your payment.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlan('half')}
                    className={`relative p-5 rounded-2xl border text-left transition-all duration-300 transform hover:scale-[1.02] ${plan === 'half'
                      ? 'border-purple-400/60 bg-gradient-to-br from-purple-500/15 to-indigo-600/10 shadow-[0_0_25px_rgba(147,51,234,0.25)]'
                      : 'border-[#2F327D]/10 bg-[#f6f8fc] hover:border-[#2F327D]/10'}`}
                  >
                    <div className="flex items-center gap-2 mb-2 text-purple-300 font-semibold">
                      <IconCart /> 2-Time Payment
                    </div>
                    <div className="text-2xl font-bold text-[#2F327D]">
                      ${firstPayment.toFixed(2)} <span className="text-sm font-normal text-[#696984]/90">× 2</span>
                    </div>
                    <p className="text-sm text-[#696984]/90 mt-2">Pay half now to unlock the first half of the course. Pay the rest anytime to unlock everything.</p>
                  </button>
                </div>
              </div>

              <div className="bg-[#f6f8fc] border border-[#00CBB8]/30 p-4 sm:p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6 mb-8 transform transition-all hover:border-[#00CBB8]/60 hover:shadow-[var(--khub-shadow-md)]">
                <div className="space-y-2 text-center sm:text-left">
                  <h3 className="text-lg font-semibold text-[#2F327D]">Payment Instructions (QR)</h3>
                  <p className="text-sm text-[#696984]/90">
                    Send exactly <span className="text-[#00CBB8] font-semibold">${(plan === 'half' ? firstPayment : total).toFixed(2)}</span> for this{' '}
                    {plan === 'half' ? 'first installment' : 'payment'}.
                  </p>
                </div>
                <div className="flex-shrink-0">
                  {qr ? (
                    <a
                      href={qr}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 px-6 py-3 rounded-xl font-medium shadow-[0_0_15px_rgba(6,182,212,0.4)] transition-all"
                    >
                      <IconExternalLink /> View QR Code
                    </a>
                  ) : (
                    <div className="px-6 py-3 bg-[#f6f8fc] rounded-xl border border-dashed border-[#2F327D]/10 text-gray-500">
                      No QR Provided
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-8 rounded-2xl border border-[#2F327D]/10 bg-[#f6f8fc] p-4 sm:p-6 backdrop-blur-sm">
                <h3 className="text-lg font-semibold text-[#2F327D] mb-4">How to pay with QR</h3>
                <ol className="list-decimal list-inside space-y-2 text-sm text-[#696984]">
                  <li>Open your mobile banking app (KBZPay, Wave, CB Pay, or similar).</li>
                  <li>
                    Tap <span className="text-[#00CBB8]">“Scan QR”</span> or <span className="text-[#00CBB8]">“Transfer”</span>.
                  </li>
                  <li>Scan the QR code or open the payment link shown above.</li>
                  <li>
                    Enter the <span className="text-[#2F327D] font-medium">exact amount</span> shown for your chosen plan.
                  </li>
                  <li>Complete the transfer, then take a screenshot of the confirmation screen.</li>
                  <li>Upload that screenshot in the section below.</li>
                </ol>
              </div>

              <div className="space-y-4 relative z-10">
                <h3 className="text-xl font-semibold text-[#2F327D]">Upload Payment Proof</h3>
                <p className="text-sm text-[#696984]/90 mb-2">
                  Once you have transferred the funds, attach your screenshot.
                </p>
                <div className="relative border-2 border-dashed border-cyan-500/30 rounded-2xl bg-cyan-950/20 hover:bg-cyan-900/40 hover:border-cyan-400/50 transition-all group overflow-hidden">
                  {uploading ? (
                    <div className="h-48 flex flex-col items-center justify-center text-[#00CBB8]">
                      <svg className="animate-spin h-8 w-8 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span className="font-medium animate-pulse">Uploading file securely...</span>
                    </div>
                  ) : screenshot ? (
                    <div className="h-48 flex flex-col items-center justify-center text-emerald-400">
                      <IconCheck className="text-4xl mb-2" />
                      <span className="font-medium">Screenshot Attached</span>
                      <button onClick={() => setScreenshot('')} className="mt-3 text-xs text-red-400 hover:underline">
                        Remove
                      </button>
                    </div>
                  ) : (
                    <label className="h-48 flex flex-col items-center justify-center cursor-pointer text-[#696984]/90 hover:text-[#00CBB8]">
                      <IconUpload className="text-3xl mb-3 group-hover:-translate-y-1 transition-transform" />
                      <span className="font-medium">Click to browse files</span>
                      <input type="file" className="hidden" accept="image/*" onChange={handleFile} />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="lg:sticky lg:top-24 bg-[#f6f8fc] border border-[#2F327D]/10 rounded-3xl p-4 sm:p-6 lg:p-8 backdrop-blur-md shadow-2xl">
              <h2 className="text-2xl font-semibold mb-6">Order Summary</h2>
              <div className="flex gap-4 mb-8">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-gray-800 flex-shrink-0 relative border border-[#2F327D]/10">
                  {course?.cover || course?.thumbnail ? (
                    <img src={course.cover || course.thumbnail} alt="Course" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-700" />
                  )}
                </div>
                <div className="flex flex-col justify-center overflow-hidden">
                  <h3 className="font-semibold text-[#2F327D] truncate text-lg">{course?.title || 'Loading Course...'}</h3>
                  <p className="text-sm text-[#696984]/90 truncate mt-1">{course?.description || 'Please wait...'}</p>
                </div>
              </div>
              <div className={`mb-6 p-4 rounded-xl border transition-colors ${plan === 'full' ? 'border-cyan-500/30 bg-cyan-500/5' : 'border-purple-500/30 bg-purple-500/5'}`}>
                <div className="flex justify-between items-center text-[#696984] mb-2">
                  <span>{plan === 'full' ? 'Full payment' : 'First installment (50%)'}</span>
                  <span className="font-medium text-[#2F327D]">${(plan === 'half' ? firstPayment : total).toFixed(2)}</span>
                </div>
                {plan === 'half' && (
                  <>
                    <div className="flex justify-between items-center text-[#696984] mb-2">
                      <span>Second installment (later)</span>
                      <span className="font-medium text-[#696984]/90">${secondPayment.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">You will unlock the second half after the admin verifies this final installment.</p>
                  </>
                )}
                <div className="flex justify-between items-center text-[#696984]/90 text-sm mt-2">
                  <span>Incl. processing tax (5%)</span>
                  <span>${Math.round(price * TAX_RATE * 100) / 100}</span>
                </div>
              </div>
              <div className="space-y-4 mb-8">
                <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent my-4" />
                <div className="flex justify-between items-center">
                  <span className="text-xl font-semibold">Due Now</span>
                  <span className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                    ${(plan === 'half' ? firstPayment : total).toFixed(2)}
                  </span>
                </div>
              </div>
              {error && (
                <div className="mb-4 p-3 bg-red-500/15 border border-red-500/40 text-red-300 rounded-xl text-sm">
                  {error}
                </div>
              )}
              <button
                onClick={complete}
                disabled={processing || !screenshot}
                className={`w-full py-3 sm:py-4 rounded-xl flex items-center justify-center gap-2 font-bold text-base sm:text-lg transition-all ${
                  !screenshot || processing
                    ? 'bg-gray-700 text-[#696984]/90 cursor-not-allowed'
                    : plan === 'full'
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:scale-[1.02] text-white shadow-[0_0_20px_rgba(6,182,212,0.4)]'
                      : 'bg-gradient-to-r from-purple-500 to-indigo-600 hover:scale-[1.02] text-white shadow-[0_0_20px_rgba(147,51,234,0.4)]'
                }`}
              >
                {processing ? 'Processing Transaction...' : `Complete Purchase (${plan === 'half' ? 'Installment 1 of 2' : 'Full'})`}
              </button>
              <p className="text-xs text-center text-gray-500 mt-4">
                By completing the purchase, you agree to our Terms of Service. Access is granted upon Admin verification.
              </p>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
