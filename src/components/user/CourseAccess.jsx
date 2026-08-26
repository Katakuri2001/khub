import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ClientNav } from "../nav/ClientNav";
import { Footer } from "../footers/Footer";
import { getCourse } from '../../api/coursesApi.js';
import placeholder from '../../assets/image/Rectangle 33.png';

const CourseAccess = () => {
    const location = useLocation();
    const [course, setCourse] = useState(location?.state?.course || null);
    const [confirmed, setConfirmed] = useState(location?.state?.confirmed ?? true);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let cancelled = false;
        async function ensureCourse() {
            if (course) return;
            const id = new URLSearchParams(location.search).get('id') || location?.state?.course?.id;
            if (!id) return;
            setLoading(true);
            try {
                const c = await getCourse(id);
                if (!cancelled) setCourse(c);
            } catch (err) {
                console.error('Failed to load course for access page', err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        ensureCourse();
        return () => { cancelled = true; };
    }, [location, course]);

    const lessons = course?.lessons || [
        { id: 1, title: 'Lesson 01: Introduction', duration: '10 mins' },
        { id: 2, title: 'Lesson 02: Basics', duration: '20 mins' },
        { id: 3, title: 'Lesson 03: Tools', duration: '15 mins' },
        { id: 4, title: 'Lesson 04: Practice', duration: '30 mins' }
    ];

    const videoSrc = course?.videoKey || course?.video || course?.cover || '';

    return (
        <div className="w-full min-h-screen bg-linear-to-b from-[#f3f6f9] to-[#dfe7ee]">
            <ClientNav />
            <div className="max-w-6xl mx-auto px-4 py-8">
                {!confirmed && (
                    <div className="mb-6 p-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 rounded">
                        Payment pending confirmation. Access will be granted once admin confirms your payment.
                    </div>
                )}

                <div className="grid grid-cols-12 gap-6">
                    <aside className="col-span-3 bg-white rounded-xl p-4 shadow">
                        <h3 className="font-semibold mb-3">Lesson Videos</h3>
                        <div className="space-y-2">
                            {lessons.map((l) => (
                                <div key={l.id} className="flex items-center justify-between p-3 rounded hover:bg-gray-50 cursor-pointer">
                                    <div>
                                        <div className="text-sm font-medium">{l.title}</div>
                                        <div className="text-xs text-gray-500">{l.duration}</div>
                                    </div>
                                    <div className="text-xs text-gray-400">▶</div>
                                </div>
                            ))}
                        </div>
                    </aside>

                    <main className="col-span-6 bg-white rounded-xl p-6 shadow">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h1 className="text-2xl font-bold">{course?.title || 'Course Title'}</h1>
                                <div className="text-sm text-gray-500">{course?.category || 'Course'} • {course?.duration || '—'}</div>
                            </div>
                            <div className="text-sm text-gray-500">{course?.duration || '30 mins'}</div>
                        </div>

                        <div className="w-full rounded-lg overflow-hidden bg-black/5">
                            {videoSrc ? (
                                // If videoSrc looks like a video file, use video element; else show image placeholder
                                (typeof videoSrc === 'string' && (videoSrc.endsWith('.mp4') || videoSrc.includes('http'))) ? (
                                    <video controls className="w-full h-[360px] bg-black">
                                        <source src={videoSrc} />
                                        Your browser does not support the video tag.
                                    </video>
                                ) : (
                                    <img src={videoSrc || placeholder} alt="course" className="w-full h-[360px] object-cover" />
                                )
                            ) : (
                                <div className="w-full h-[360px] flex items-center justify-center bg-gray-100">Loading media...</div>
                            )}
                        </div>

                        <div className="mt-6">
                            <h3 className="font-semibold mb-2">Description</h3>
                            <p className="text-gray-600">{course?.description || 'You can add the description about each lessons or any key notes.'}</p>
                        </div>
                    </main>

                    <aside className="col-span-3">
                        <div className="bg-white rounded-xl p-4 shadow">
                            <h3 className="font-semibold mb-3">Communication Channel URL</h3>
                            <a href={course?.communication_url || 'https://t.me/yourchannel'} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 border rounded">
                                <img src={placeholder} alt="icon" className="w-8 h-8 rounded" />
                                <span className="text-sm text-blue-600 break-all">{course?.communication_url || 'https://t.me/yourchannel'}</span>
                            </a>

                            <button className="mt-4 w-full py-2 bg-[#49BBBD] text-white rounded">Request Zoom Meeting with Teacher</button>
                        </div>
                    </aside>
                </div>
            </div>

            <Footer />
        </div>
    );
};

export default CourseAccess;
