'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppLayout from '@/components/AppLayout';
import StudentCourseCard from '@/components/StudentCourseCard';
import {
  courseApi,
  analyticsApi,
  assignmentApi,
  CourseWithMeta,
  StudentAnalytics,
  TimelineItem,
} from '@/lib/api';
import {
  BookOpen,
  CheckSquare,
  TrendingUp,
  Target,
  ArrowRight,
  Plus,
  Clock,
  Sparkles,
  AlertCircle,
  CheckCircle,
  ClipboardList,
} from 'lucide-react';

export default function DashboardPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [courses, setCourses] = useState<CourseWithMeta[]>([]);
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [courseForm, setCourseForm] = useState({ code: '', title: '', description: '' });
  const [enrollCode, setEnrollCode] = useState('');
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrollSuccess, setEnrollSuccess] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Hydrate instantly from cache on mount (Stale-While-Revalidate)
  useEffect(() => {
    try {
      const cached = localStorage.getItem('eduflow_student_dashboard_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.courses && Array.isArray(parsed.courses) && parsed.courses.length > 0) {
          setCourses(parsed.courses);
          setLoading(false);
        }
        if (parsed.analytics) {
          setAnalytics(parsed.analytics);
        }
        if (parsed.timeline) {
          setTimeline(parsed.timeline);
        }
      }
    } catch (e) {
      // ignore parse errors
    }
  }, []);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login');
    } else if (!isLoading && user && (user.role === 'PROFESSOR' || user.role === 'ADMIN')) {
      router.replace('/dashboard/teacher');
    }
  }, [user, isLoading, router]);

  const loadData = async () => {
    try {
      courseApi.list().then((coursesRes) => {
        if (coursesRes.success) {
          setCourses(coursesRes.data.courses);
          setLoading(false);
          try {
            const cached = JSON.parse(localStorage.getItem('eduflow_student_dashboard_cache') || '{}');
            localStorage.setItem('eduflow_student_dashboard_cache', JSON.stringify({ ...cached, courses: coursesRes.data.courses }));
          } catch (e) {}
        }
      }).catch(console.error);

      analyticsApi.getStudentAnalytics().then((analyticsRes) => {
        if (analyticsRes.success) {
          setAnalytics(analyticsRes.data.analytics);
          try {
            const cached = JSON.parse(localStorage.getItem('eduflow_student_dashboard_cache') || '{}');
            localStorage.setItem('eduflow_student_dashboard_cache', JSON.stringify({ ...cached, analytics: analyticsRes.data.analytics }));
          } catch (e) {}
        }
      }).catch(console.error);

      assignmentApi.getTimeline().then((timeRes) => {
        if (timeRes.success) {
          setTimeline(timeRes.data.timeline);
          try {
            const cached = JSON.parse(localStorage.getItem('eduflow_student_dashboard_cache') || '{}');
            localStorage.setItem('eduflow_student_dashboard_cache', JSON.stringify({ ...cached, timeline: timeRes.data.timeline }));
          } catch (e) {}
        }
      }).catch(console.error);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  };

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await courseApi.create(courseForm);
    if (res.success) {
      setActionMsg({ type: 'success', text: `Course ${courseForm.code} created successfully.` });
      setShowCreateModal(false);
      setCourseForm({ code: '', title: '', description: '' });
      loadData();
    } else {
      setActionMsg({ type: 'error', text: res.error });
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = enrollCode.trim().toUpperCase();
    if (!code) {
      setEnrollError('Please enter a course code (e.g. CS101).');
      return;
    }

    setEnrollLoading(true);
    setEnrollError(null);
    setEnrollSuccess(null);

    const res = await courseApi.enroll(code);
    if (res.success) {
      setEnrollSuccess(res.data.message);
      setActionMsg({ type: 'success', text: res.data.message });
      setEnrollCode('');
      await loadData();
      setTimeout(() => {
        setShowEnrollModal(false);
        setEnrollSuccess(null);
      }, 1200);
    } else {
      setEnrollError(res.error);
    }
    setEnrollLoading(false);
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0a0f1d] text-slate-500 dark:text-slate-400 flex items-center justify-center">
        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Synchronizing EduFlow workspace...</span>
        </div>
      </div>
    );
  }

  const isProfessor = user.role === 'PROFESSOR';
  const pendingAssignments = timeline.filter((t) => t.status !== 'Submitted');

  return (
    <AppLayout>
      <div className="min-h-full bg-slate-50 dark:bg-[#0a0f1d] transition-colors">
        <div
          style={{
            maxWidth: '1360px',
            margin: '0 auto',
          }}
          className="space-y-7 w-full px-4 sm:px-6 lg:px-8 py-8"
        >
          {/* ================= GREETING & WORKSPACE HEADER ================= */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/90 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  STUDENT WORKSPACE • ACADEMIC YEAR 2026–27
                </span>
              </div>
              <h1 className="text-slate-900 dark:text-white font-semibold tracking-tight text-2xl">
                Welcome back, {user.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                You are enrolled in <span className="font-semibold text-slate-900 dark:text-white">{courses.length}</span> {courses.length === 1 ? 'course' : 'courses'} with{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{pendingAssignments.length}</span> pending {pendingAssignments.length === 1 ? 'deadline' : 'deadlines'}.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-shrink-0">
              {isProfessor ? (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm active:scale-[0.98] transition-all px-4 py-2 rounded-lg text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Course</span>
                </button>
              ) : (
                <button
                  onClick={() => setShowEnrollModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm active:scale-[0.98] transition-all px-4 py-2 rounded-lg text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enroll in Course</span>
                </button>
              )}
            </div>
          </div>

          {/* Action feedback message */}
          {actionMsg && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                actionMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              }`}
            >
              <span className="font-medium">{actionMsg.text}</span>
              <button
                onClick={() => setActionMsg(null)}
                className="hover:opacity-75 cursor-pointer font-bold ml-2"
              >
                ✕
              </button>
            </div>
          )}

          {/* ================= EDITORIAL METRICS STRIP ================= */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full">
            {/* 1. Enrolled Courses */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Enrolled</span>
                <BookOpen className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                  {courses.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Active syllabi
                </div>
              </div>
            </div>

            {/* 2. Quizzes Attempted */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Evaluations</span>
                <CheckSquare className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                  {analytics?.quizzesAttempted ?? 0}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Quizzes completed
                </div>
              </div>
            </div>

            {/* 3. Average Score */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mean Mastery</span>
                <TrendingUp className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                  {analytics && analytics.quizzesAttempted > 0 ? `${analytics.averageScore}%` : '—'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Cumulative score
                </div>
              </div>
            </div>

            {/* 4. Topics to Revise */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Review Topics</span>
                <Target className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              </div>
              <div>
                <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
                  {analytics?.weakTopics?.length ?? 0}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Needs reinforcement
                </div>
              </div>
            </div>
          </div>

          {/* ================= MAIN DASHBOARD 2-COLUMN STRUCTURE (62% Left, 38% Right) ================= */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start w-full">
            {/* ================= LEFT COLUMN: MY COURSES (7 of 12 columns) ================= */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-4">
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                    Enrolled Courses
                  </h2>
                  <span className="text-xs font-mono px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800">
                    {courses.length}
                  </span>
                </div>
                <Link
                  href="/dashboard/courses"
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>View catalog</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl h-56 animate-pulse" />
                  ))}
                </div>
              ) : courses.length === 0 ? (
                /* Editorial zero-course card */
                <div className="bg-white dark:bg-[#111827] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 sm:p-10 text-center space-y-4">
                  <div className="w-10 h-10 rounded-lg mx-auto flex items-center justify-center font-mono font-bold text-sm bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                    <BookOpen className="w-5 h-5 opacity-70" />
                  </div>
                  <div className="max-w-md mx-auto space-y-1.5">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      No active course enrollments
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Enter the academic course code provided by your instructor to access lecture notes, grounded AI tutoring, summaries, and quizzes.
                    </p>
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => setShowEnrollModal(true)}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm active:scale-[0.98] transition-all px-4 py-2 rounded-lg text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Enroll in Course</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Course Cards Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                  {courses.map((course) => (
                    <StudentCourseCard key={course.id} course={course} />
                  ))}
                </div>
              )}
            </div>

            {/* ================= RIGHT COLUMN: ADVISORY, DEADLINES & RECENT ACTIVITY (5 of 12 columns) ================= */}
            <div className="lg:col-span-5 xl:col-span-4 space-y-5">
              {/* 1. Academic Study Advisory (Recommendations) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Study Advisory
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    Evaluation Feedback
                  </span>
                </div>

                {analytics && analytics.recommendations.length > 0 ? (
                  <div className="space-y-3">
                    {analytics.recommendations.map((rec, i) => (
                      <div
                        key={i}
                        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                            <Target className="w-3.5 h-3.5 text-amber-500" />
                            <span>{rec.topic}</span>
                          </span>
                          <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-mono px-2 py-0.5 rounded">
                            {rec.courseCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-normal">
                          {rec.advice}
                        </p>
                        <div className="pt-2.5 mt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                          <Link
                            href="/dashboard/tutor"
                            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1"
                          >
                            <span>Review with Tutor</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                          <Link
                            href="/dashboard/quizzes"
                            className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            Practice Quiz
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm text-center text-xs space-y-2">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-normal">
                      No immediate revision flags. Recommendations automatically update as you complete evaluations.
                    </p>
                    <Link
                      href="/dashboard/quizzes"
                      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-block"
                    >
                      Take a Practice Quiz
                    </Link>
                  </div>
                )}
              </div>

              {/* 2. Upcoming Academic Deadlines */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Upcoming Deadlines
                    </h2>
                  </div>
                  <Link
                    href="/dashboard/timeline"
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Timeline →
                  </Link>
                </div>

                {pendingAssignments.length > 0 ? (
                  <div className="space-y-2.5">
                    {pendingAssignments.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-200 dark:hover:border-slate-700 transition-colors text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold">
                            {item.courseCode}
                          </span>
                          <span
                            className={`font-mono text-[10px] font-medium ${
                              item.status === 'Overdue' ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.countdown}
                          </span>
                        </div>

                        <h3 className="font-medium text-slate-900 dark:text-white truncate text-xs">
                          {item.title}
                        </h3>

                        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Due {item.deadlineFormatted}</span>
                          <Link
                            href={`/dashboard/courses/${item.courseId}?tab=assignments`}
                            className="font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                          >
                            <span>Submit</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg text-center text-xs space-y-1 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
                    <p className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1.5 text-xs">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>No pending deliverables</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">All course assignments are submitted.</p>
                  </div>
                )}
              </div>

              {/* 3. Evaluation Ledger (Recent Activity) */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Evaluation Ledger
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    Recent Results
                  </span>
                </div>

                {analytics && analytics.recentActivity.length > 0 ? (
                  <div className="space-y-2">
                    {analytics.recentActivity.map((act) => (
                      <div
                        key={act.id}
                        className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between text-xs hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="overflow-hidden pr-2">
                          <div className="font-medium text-slate-900 dark:text-white truncate text-xs">
                            {act.title}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {act.courseCode} • {act.topic}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                            {act.score}/{act.maxScore} ({act.percentage}%)
                          </span>
                          <div className="font-mono text-[9px] text-slate-400 dark:text-slate-500 mt-1">
                            {new Date(act.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg text-center text-xs bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-800">
                    <span>No evaluation records logged yet.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= MODALS ================= */}
        {/* Create Course Modal */}
        {showCreateModal && (
          <div
            style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)' }}
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
          >
            <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Create New Academic Course
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <form onSubmit={handleCreateCourse} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Course Code
                  </label>
                  <input
                    className="w-full px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white uppercase font-mono placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="e.g. CS201"
                    value={courseForm.code}
                    onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Course Title
                  </label>
                  <input
                    className="w-full px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="e.g. Data Structures & Algorithms"
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Syllabus Description
                  </label>
                  <textarea
                    className="w-full px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 resize-none h-20"
                    placeholder="Overview of course topics, prerequisites, and learning objectives..."
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm active:scale-[0.98] transition-all px-4 py-2 rounded-lg text-xs flex-1 cursor-pointer"
                  >
                    Create Course
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Enroll Course Modal */}
        {showEnrollModal && (
          <div
            style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)' }}
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
          >
            <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Enroll in Course
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Enter the course code provided by your instructor (e.g. <span className="font-mono">CS101</span>, <span className="font-mono">CSET201</span>).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowEnrollModal(false);
                    setEnrollError(null);
                    setEnrollSuccess(null);
                  }}
                  disabled={enrollLoading}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Error Message inside modal */}
              {enrollError && (
                <div className="p-3 rounded-lg text-xs flex items-center gap-2 border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{enrollError}</span>
                </div>
              )}

              {/* Success Message inside modal */}
              {enrollSuccess && (
                <div className="p-3 rounded-lg text-xs flex items-center gap-2 border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{enrollSuccess}</span>
                </div>
              )}

              <form onSubmit={handleEnroll} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                    Course Code
                  </label>
                  <input
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm font-mono uppercase tracking-wider border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                    placeholder="e.g. CS101"
                    value={enrollCode}
                    onChange={(e) => {
                      setEnrollCode(e.target.value.toUpperCase());
                      if (enrollError) setEnrollError(null);
                    }}
                    disabled={enrollLoading}
                    required
                    autoFocus
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEnrollModal(false);
                      setEnrollError(null);
                      setEnrollSuccess(null);
                    }}
                    disabled={enrollLoading}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={enrollLoading || !enrollCode.trim()}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm active:scale-[0.98] transition-all px-4 py-2 rounded-lg text-xs flex-1 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {enrollLoading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <span>Enroll Now</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
