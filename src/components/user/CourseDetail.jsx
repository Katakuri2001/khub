// import { ClientNav } from "./nav/ClientNav";
import retangle77 from '../../assets/image/Rectangle 77.png'
import { FaStar } from "react-icons/fa";
import retangle1 from '../../assets/image/Group 122.png'
import { FaRegClock } from "react-icons/fa";
import group from '../../assets/image/Group 281.png'
import retangle2 from '../../assets/image/Group 122.png'
import s3 from '../../assets/image/Rectangle 33.png'
import { RxDashboard } from "react-icons/rx";
import { MdKeyboardArrowLeft } from "react-icons/md";
import { MdKeyboardArrowRight } from "react-icons/md";
import React, { Suspense } from 'react';
import { getCourse, listCourses } from '../../api/coursesApi.js';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { ClientNav } from "../nav/ClientNav.jsx";
import Footer from "../footers/Footer.jsx";

export const CourseDetail = () => {
    const [playerOpen, setPlayerOpen] = React.useState(false);
    const [selectedKey, setSelectedKey] = React.useState(null);
    const [selectedUploadId, setSelectedUploadId] = React.useState(null);
    const [loadingCoursePlay, setLoadingCoursePlay] = React.useState(false);
    const [courseDetail, setCourseDetail] = React.useState(null);
    const navigate = useNavigate();

    function openPlayerWithKey(key) {
        setSelectedUploadId(null);
        setSelectedKey(key);
        setPlayerOpen(true);
    }

    function openPlayerWithId(id) {
        setSelectedKey(null);
        setSelectedUploadId(id);
        setPlayerOpen(true);
    }

    function closePlayer() {
        setPlayerOpen(false);
        setSelectedKey(null);
        setSelectedUploadId(null);
        setLoadingCoursePlay(false);
    }

    // Example demo key — replace with your actual upload key or pass uploadId from course data
    const demoVideoKey = 'sample-video.mp4';

    // Courses list state
    const [courses, setCourses] = React.useState([]);
    const params = useParams();
    const location = useLocation();

    // read query param ?id= or route param :id
    const requestedId = params?.id || new URLSearchParams(location.search).get('id');

    React.useEffect(() => {
        let cancelled = false;
        async function load() {
            try {
                const rows = await listCourses();
                if (!cancelled) setCourses(rows || []);
            } catch (err) {
                console.error('Failed to load courses', err);
            }
        }
        load();
        return () => { cancelled = true; };
    }, []);

    // If page was opened with ?id= or route param, auto-fetch and play
    React.useEffect(() => {
        if (!requestedId) return;
        // attempt to parse numeric id
        const idNum = isNaN(Number(requestedId)) ? requestedId : Number(requestedId);
        fetchCourseAndPlay(idNum);
    }, [requestedId]);

    // Fetch course metadata and attempt to play video associated with it.
    async function fetchCourseAndPlay(courseId = 1) {
        setLoadingCoursePlay(true);
        try {
            const course = await getCourse(courseId);
            if (course) setCourseDetail(course);
            // look for common video fields, be flexible with naming
            const videoKey = course?.videoKey || course?.video_key || course?.video || course?.cover;
            const uploadId = course?.uploadId || course?.upload_id || course?.videoUploadId || course?.video_upload_id;

            if (videoKey) {
                openPlayerWithKey(videoKey);
                return;
            }
            if (uploadId) {
                openPlayerWithId(uploadId);
                return;
            }

            // If none found, try to use cover as a fallback (might be an R2 key)
            if (course?.cover) {
                openPlayerWithKey(course.cover);
                return;
            }

            alert('No video key or upload id found for this course');
        } catch (err) {
            console.error('Failed to fetch course', err);
            alert('Failed to fetch course data');
        } finally {
            setLoadingCoursePlay(false);
        }
    }

    // Lazy load player component to avoid increasing initial bundle size
    const VideoPlayer = React.lazy(() => import('./VideoplayerUsingR2.jsx'));
    return (
        <div className="w-full 2xl:w-[1920px] relative overflow-hidden">
            <div className="w-full">
                <ClientNav />
            </div>
            <div className="w-full h-[500px]">
                <img src={retangle77} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="w-full h-auto flex justify-evenly bg-linear-to-b from-[#6d6d6d] to-[#878787] py-[30px]">
                <div className="flex flex-col items-end">
                    <div className=" flex justify-center gap-x-[20px] ">
                        <div className="w-[180px] h-[55px] bg-[#383838] rounded-2xl cursor-pointer flex justify-center items-center">
                            <h1 className="text-white font-semibold">Write a Review</h1>
                        </div>
                        <div className="w-[180px] h-[55px] bg-[#49BBBD] rounded-2xl cursor-pointer flex justify-center items-center">
                            <h1 className="text-white font-semibold">Overview</h1>
                        </div>
                    </div>
                    <div className="w-full h-auto flex justify-evenly mt-[50px]">
                        <div className="w-[700px] h-[500px] bg-[#9DCCFF]/30 rounded-2xl p-[30px] ">
                            <div className="flex justify-between">
                                <div className="w-[180px] h-[150px] bg-white p-[20px] rounded-2xl">
                                    <h1 className="text-center text-gray-500 font-semibold text-[20px]">4 out of 5</h1>
                                    <div className="flex w-full mt-[20px] justify-center gap-x-[10px] items-center">
                                        <FaStar className="text-yellow-500" />
                                        <FaStar className="text-yellow-500" />
                                        <FaStar className="text-yellow-500" />
                                        <FaStar className="text-yellow-500" />
                                        <FaStar className="text-yellow-500" />
                                    </div>
                                    <p className="text-center mt-[20px] text-gray-500">Top Rating</p>
                                </div>
                                <div className="flex flex-col gap-y-[15px]">
                                    <div className="flex gap-x-[20px] items-center">
                                        <h1 className="text-black">5 Stars</h1>
                                        <div className="w-[270px] h-[5px] bg-white rounded-2xl">
                                            <div className="w-[60%] h-full bg-[#49BBBD]">
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex gap-x-[20px] items-center">
                                        <h1 className="text-black">4 Stars</h1>
                                        <div className="w-[270px] h-[5px] bg-white rounded-2xl">
                                            <div className="w-[60%] h-full bg-[#49BBBD]">
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex gap-x-[20px] items-center">
                                        <h1 className="text-black">2 Stars</h1>
                                        <div className="w-[270px] h-[5px] bg-white rounded-2xl">
                                            <div className="w-[60%] h-full bg-[#49BBBD]">
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex gap-x-[20px] items-center">
                                        <h1 className="text-black">1 Stars</h1>
                                        <div className="w-[270px] h-[5px] bg-white rounded-2xl">
                                            <div className="w-[60%] h-full bg-[#49BBBD]">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-[40px] w-full">
                                <div className="flex justify-between items-center w-full">
                                    <div className="">
                                        <div className="flex gap-x-[10px]">
                                            <div className="w-[50px] h-[50px] overflow-hidden bg-gray-400 flex rounded-[50%] justify-center items-baseline">
                                                <img src={retangle1} alt="" className="w-full h-full object-cover" />
                                            </div>
                                            <div>
                                                <h1 className="text-[17px]">Kelly</h1>
                                                <div className="flex gap-[5px] mt-[10px]">
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="mt-[20px]">
                                            <p>This is rating for each course written by each students.</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-x-[20px]">
                                        <FaRegClock className="text-white text-[20px]" />
                                        <p className="text-white">3 Hours</p>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center w-full mt-[30px]">
                                    <div className="">
                                        <div className="flex gap-x-[10px]">
                                            <div className="w-[50px] h-[50px] overflow-hidden bg-gray-400 flex rounded-[50%] justify-center items-baseline">
                                                <img src={retangle1} alt="" className="w-full h-full object-cover" />
                                            </div>
                                            <div>
                                                <h1 className="text-[17px]">Kelly</h1>
                                                <div className="flex gap-[5px] mt-[10px]">
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                    <FaStar className="text-yellow-500 text-[12px]" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="mt-[20px]">
                                            <p>This is rating for each course written by each students.</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-x-[20px]">
                                        <FaRegClock className="text-white text-[20px]" />
                                        <p className="text-white">3 Hours</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="w-[360px]">
                    <div className="bg-white rounded-2xl p-5 shadow-lg">
                        <div className="h-[150px] w-full overflow-hidden rounded-md">
                            <img src={(courseDetail?.cover && String(courseDetail.cover).startsWith('/r2/')) ? courseDetail.cover : (courseDetail?.cover || group)} alt={courseDetail?.title || 'Course'} className="w-full h-full object-cover" />
                        </div>
                        <div className="mt-4">
                            <h2 className="text-lg font-semibold text-[#252641]">{courseDetail?.title || 'Course Title'}</h2>
                            <p className="text-sm text-gray-500 mt-1">{courseDetail?.author_username || courseDetail?.author || 'Instructor'}</p>
                            <div className="flex items-end justify-between mt-4">
                                <div>
                                    <div className="text-2xl font-bold text-[#252641]">{courseDetail?.price ? `$ ${courseDetail.price}` : '$80'}</div>
                                    {courseDetail?.original_price && <div className="text-sm text-gray-400 line-through">${courseDetail.original_price}</div>}
                                </div>
                                <div className="text-sm text-green-500">{courseDetail?.discount || '20% Off'}</div>
                            </div>
                            <button
                                className="w-full mt-4 py-2 bg-[#49BBBD] text-white rounded"
                                onClick={() => navigate('/checkout', { state: { course: courseDetail || { id: requestedId } } })}
                            >
                                Buy Now
                            </button>
                            <div className="mt-4 text-xs text-gray-400">This course includes access to all modules and resources.</div>
                        </div>
                    </div>
                </div>
            </div>
            <section className="w-full lg:px-[50px] px-[20px] py-[70px] bg-linear-to-b from-[#283342] to-[#47566a]">
                <div className="w-full flex justify-between items-start lg:items-center mb-[50px]">
                    <h1 className="font-Poppins font-semibold text-white text-[14px] sm:text-[26px] w-[70%]">Recommendend Courses</h1>
                    <h1 className="text-[#49BBBD] font-Poppins text-[13px] lg:text-[17px] font-semibold text-[#49BBBD">See all</h1>
                </div>
                <div className="w-full overflow-hidden">
                    <div className=" flex w-full flex-wrap gap-x-[40px] gap-y-6 items-start">
                        {courses && courses.length > 0 ? (
                            courses.map((c) => {
                                const videoKey = c?.videoKey || c?.video_key || c?.video || c?.cover;
                                const uploadId = c?.uploadId || c?.upload_id || c?.videoUploadId || c?.video_upload_id;
                                const img = (c?.cover && String(c.cover).startsWith('/r2/')) ? `${c.cover}` : (c?.cover || s3);
                                return (
                                    <div key={c.id} className="w-[330px] bg-white h-auto rounded-2xl overflow-hidden py-[20px] px-[16px]">
                                        <div className="w-full h-[200px] rounded-2xl overflow-hidden">
                                            <img src={img} alt={c.title || 'course'} className="w-full h-full object-cover cursor-pointer" onClick={() => videoKey ? openPlayerWithKey(videoKey) : (uploadId ? openPlayerWithId(uploadId) : fetchCourseAndPlay(c.id))} />
                                        </div>
                                        <div className="mt-[12px] flex justify-between items-center">
                                            <div className="flex items-center gap-x-[10px]">
                                                <RxDashboard />
                                                <h1 className="font-Poppins text-gray-500">{c.category || 'Course'}</h1>
                                            </div>
                                            <div className="flex items-center gap-x-[10px]">
                                                <FaRegClock />
                                                <h1 className="text-gray-500">{c.duration || '—'}</h1>
                                            </div>
                                        </div>
                                        <h1 className="font-Poppins text-[#252641] font-semibold text-[18px] mt-[10px]">{c.title || 'Untitled'}</h1>
                                        <p className="mt-[10px] font-Poppins text-gray-400">{(c.description && c.description.length > 120) ? c.description.slice(0, 120) + '...' : (c.description || '')}</p>
                                        <div className="w-full mt-[14px] flex justify-between items-center">
                                            <div className="flex gap-x-[10px] items-center">
                                                <div className="w-[35px]  h-[35px] rounded-[50%] overflow-hidden bg-gray-500 cursor-pointer">
                                                    <img src={retangle2} alt="" className="w-full h-full object-cover" />
                                                </div>
                                                <h1 className="font-Poppins text-black font-semibold text-[14px]">{c.author_username || c.author || 'Instructor'}</h1>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className="text-[16px] font-bold text-[#49BBBD]">{c.price ? `$ ${c.price}` : 'Free'}</div>
                                                <button className="px-3 py-1 bg-[#49BBBD] text-white rounded" onClick={() => videoKey ? openPlayerWithKey(videoKey) : (uploadId ? openPlayerWithId(uploadId) : fetchCourseAndPlay(c.id))}>Play</button>
                                                <button className="px-3 py-1 bg-slate-800 text-white rounded" onClick={() => fetchCourseAndPlay(c.id)} disabled={loadingCoursePlay}>{loadingCoursePlay ? 'Loading...' : 'Play (meta)'}</button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="w-full text-white">No courses found — showing demo cards.</div>
                        )}
                    </div>
                </div>
                <div className="w-full flex justify-center md:justify-end items-center mt-[40px]">
                    <div className="flex items-center gap-x-[20px]">
                        <div className="flex justify-center items-center w-[50px] h-[50px] group hover:bg-black transition-all duration-150 active:bg-red-700 bg-[#49BBBD] rounded-[5px] cursor-pointer">
                            <MdKeyboardArrowLeft className="text-white text-[30px]" />
                        </div>
                        <div className="flex justify-center items-center w-[50px] h-[50px] group hover:bg-black transition-all duration-150 active:bg-red-700 bg-[#49BBBD] rounded-[5px] cursor-pointer">
                            <MdKeyboardArrowRight className="text-white text-[30px]" />
                        </div>
                    </div>
                </div>
            </section>
            
            {playerOpen && (
                <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-white">Loading player...</div>}>
                    <VideoPlayer uploadKey={selectedKey} uploadId={selectedUploadId} onClose={closePlayer} />
                </Suspense>
            )}
        </div>
    )
}