'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppLayout from '@/components/AppLayout';
import CoursePatternBanner from '@/components/CoursePatternBanner';
import { teacherApi, courseApi, assignmentApi, TeacherDashboardData, TeacherWeakTopicItem, TeacherCourseOverviewItem, TimelineItem } from '@/lib/api';
import {
  Users,
  GraduationCap,
  BookOpen,
  FileText,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  Plus,
  ArrowRight,
  ExternalLink,
  Search,
  Filter,
  Sparkles,
  HelpCircle,
  Eye,
  RefreshCw,
  Clock,
  Layers,
  MoreVertical,
  Edit3,
  Trash2,
  X,
  AlertCircle,
  ClipboardList,
} from 'lucide-react';

export default function TeacherDashboardPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Student filter
  const [studentFilter, setStudentFilter] = useState<'ALL' | 'NEEDS_SUPPORT' | 'GOOD' | 'NO_ATTEMPTS'>('ALL');
  const [studentSearch, setStudentSearch] = useState('');

  // Course modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [courseForm, setCourseForm] = useState({ code: '', title: '', description: '' });
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Weak topic detail modal
  const [selectedTopic, setSelectedTopic] = useState<TeacherWeakTopicItem | null>(null);

  // Edit course state
  const [courseToEdit, setCourseToEdit] = useState<TeacherCourseOverviewItem | null>(null);
  const [editCourseForm, setEditCourseForm] = useState({ code: '', title: '', description: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete course state
  const [courseToDelete, setCourseToDelete] = useState<TeacherCourseOverviewItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Active three-dot menu ID
  const [activeCourseMenuId, setActiveCourseMenuId] = useState<string | null>(null);

  // Hydrate instantly from cache on mount (Stale-While-Revalidate)
  useEffect(() => {
    try {
      const cached = localStorage.getItem('eduflow_teacher_dashboard_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.data) {
          setData(parsed.data);
          setLoading(false);
        }
        if (parsed.timeline) {
          setTimeline(parsed.timeline);
        }
      }
    } catch (e) {
      // ignore JSON parse errors
    }
  }, []);

  // Close course dropdown when clicking outside
  useEffect(() => {
    const handleCloseMenu = () => setActiveCourseMenuId(null);
    window.addEventListener('click', handleCloseMenu);
    return () => window.removeEventListener('click', handleCloseMenu);
  }, []);

  const handleOpenEditCourse = (course: TeacherCourseOverviewItem) => {
    setCourseToEdit(course);
    setEditCourseForm({
      code: course.code,
      title: course.title,
      description: course.description || '',
    });
    setEditError(null);
    setActiveCourseMenuId(null);
  };

  const handleSaveEditedCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseToEdit) return;

    if (!editCourseForm.code.trim()) {
      setEditError('Course code is required.');
      return;
    }
    if (!editCourseForm.title.trim()) {
      setEditError('Course title is required.');
      return;
    }

    setEditLoading(true);
    setEditError(null);

    const res = await courseApi.update(courseToEdit.id, {
      code: editCourseForm.code.trim().toUpperCase(),
      title: editCourseForm.title.trim(),
      description: editCourseForm.description.trim(),
    });

    if (res.success) {
      setCourseToEdit(null);
      await loadDashboard();
    } else {
      setEditError(res.error || 'Failed to update course.');
    }
    setEditLoading(false);
  };

  const handleDeleteCourse = async () => {
    if (!courseToDelete) return;
    setDeleteLoading(true);
    setDeleteError(null);

    const res = await courseApi.delete(courseToDelete.id);
    if (res.success) {
      setCourseToDelete(null);
      await loadDashboard();
    } else {
      setDeleteError(res.error || 'Failed to delete course.');
    }
    setDeleteLoading(false);
  };

  // Protect route
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push('/auth/login');
      } else if (user.role === 'STUDENT') {
        router.push('/dashboard');
      }
    }
  }, [user, isLoading, router]);

  const loadDashboard = async () => {
    try {
      setRefreshing(true);
      teacherApi.getDashboard().then((res) => {
        if (res.success) {
          setData(res.data);
          setLoading(false);
          try {
            const cached = JSON.parse(localStorage.getItem('eduflow_teacher_dashboard_cache') || '{}');
            localStorage.setItem(
              'eduflow_teacher_dashboard_cache',
              JSON.stringify({ ...cached, data: res.data })
            );
          } catch (e) {}
        }
      }).catch(console.error);

      assignmentApi.getTimeline().then((timeRes) => {
        if (timeRes.success) {
          setTimeline(timeRes.data.timeline);
          try {
            const cached = JSON.parse(localStorage.getItem('eduflow_teacher_dashboard_cache') || '{}');
            localStorage.setItem(
              'eduflow_teacher_dashboard_cache',
              JSON.stringify({ ...cached, timeline: timeRes.data.timeline })
            );
          } catch (e) {}
        }
      }).catch(console.error);
    } catch (err) {
      console.error('Failed to load teacher dashboard:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (user && (user.role === 'PROFESSOR' || user.role === 'ADMIN')) {
      loadDashboard();
    }
  }, [user]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await courseApi.create(courseForm);
    if (res.success) {
      setActionMsg({ type: 'success', text: `Course ${courseForm.code} created successfully.` });
      setShowCreateModal(false);
      setCourseForm({ code: '', title: '', description: '' });
      loadDashboard();
    } else {
      setActionMsg({ type: 'error', text: res.error });
    }
  };

  if (isLoading || !data) {
    return (
      <AppLayout>
        <div className="min-h-screen flex items-center justify-center text-gray-400">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <span>Loading Teacher Workspace & Class Analytics...</span>
          </div>
        </div>
      </AppLayout>
    );
  }

  const { summary, courses, students, weakTopics, quizzes } = data;

  // Filter students
  const filteredStudents = students.filter((s) => {
    const matchesTab =
      studentFilter === 'ALL' ||
      (studentFilter === 'NEEDS_SUPPORT' && s.status === 'NEEDS_SUPPORT') ||
      (studentFilter === 'GOOD' && s.status === 'GOOD') ||
      (studentFilter === 'NO_ATTEMPTS' && s.status === 'NO_ATTEMPTS');

    const matchesSearch =
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(studentSearch.toLowerCase());

    return matchesTab && matchesSearch;
  });

  return (
    <AppLayout>
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
        {/* Header with Title and Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-color)]">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]/30">
                Professor Workspace
              </span>
              <span className="text-xs text-[var(--text-muted)]">· {user?.name}</span>
            </div>
            <h1 className="text-2xl font-black text-[var(--text-main)] mt-1">Instructor Analytics & Course Control</h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Live monitoring of student mastery, material indexing, quiz outcomes, and identified learning gaps.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={loadDashboard}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
              title="Refresh dashboard metrics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Course</span>
            </button>
          </div>
        </div>

        {/* Action Alerts */}
        {actionMsg && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
              actionMsg.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* SECTION 1: TOP SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Enrolled Students */}
          <div className="p-5 rounded-2xl app-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total Students</span>
              <div className="p-2 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]/30">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-[var(--text-main)]">{summary.totalStudents}</div>
              <div className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1">
                <span>Across {summary.totalCourses} course{summary.totalCourses === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>

          {/* Card 2: Average Quiz Score */}
          <div className="p-5 rounded-2xl app-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Class Average Score</span>
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-[var(--text-main)]">
                {summary.averageQuizScore}%
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                From {summary.totalAttempts} verified student submission{summary.totalAttempts === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          {/* Card 3: Students Needing Support */}
          <div className="p-5 rounded-2xl app-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Needs Attention</span>
              <div className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-rose-600 dark:text-rose-400">
                {summary.studentsNeedingSupportCount}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                Scoring below 60% on quiz attempts
              </div>
            </div>
          </div>

          {/* Card 4: Total Materials & Quizzes */}
          <div className="p-5 rounded-2xl app-card flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Course Assets</span>
              <div className="p-2 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-500/30">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-[var(--text-main)]">
                {summary.totalMaterials} <span className="text-sm font-normal text-[var(--text-muted)]">/</span> {summary.totalQuizzes}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                {summary.totalMaterials} Lecture PDFs · {summary.totalQuizzes} Active Quizzes
              </div>
            </div>
          </div>
        </div>

        {/* Calculation details notice */}
        <div className="px-4 py-2.5 rounded-xl app-card-subtle flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
          <HelpCircle className="w-4 h-4 text-[var(--primary)] flex-shrink-0" />
          <span>
            <strong>Calculation Method:</strong> Class Average Score is calculated from actual server-evaluated points scored divided by total available points. Students with zero quiz attempts are categorized separately as &quot;No Attempts&quot; rather than marked as failing.
          </span>
        </div>

        {/* SECTION 2: COURSE OVERVIEW & MANAGEMENT */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--primary)]" />
                <span>My Active Courses ({courses.length})</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Courses you manage, teach, and provide AI learning materials for.
              </p>
            </div>
          </div>

          {courses.length === 0 ? (
            <div className="p-8 text-center app-card rounded-2xl text-xs text-[var(--text-muted)] space-y-3">
              <BookOpen className="w-8 h-8 opacity-40 mx-auto" />
              <p>You have not created any courses yet.</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="btn-primary text-xs cursor-pointer"
              >
                Create First Course
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {courses.map((course) => (
                <div
                  key={course.id}
                  className="rounded-2xl app-card overflow-hidden flex flex-col justify-between hover:shadow-md transition-all"
                >
                  {/* Top Geometric Artwork Banner */}
                  <div className="relative h-28 w-full overflow-hidden">
                    <CoursePatternBanner
                      courseId={course.id}
                      courseCode={course.code}
                      title={course.title}
                    />
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 pointer-events-none">
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded backdrop-blur-md shadow-xs border text-white tracking-wider uppercase"
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.72)',
                          borderColor: 'rgba(255, 255, 255, 0.25)',
                        }}
                      >
                        {course.code}
                      </span>
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded backdrop-blur-md shadow-xs border text-white"
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.72)',
                          borderColor: 'rgba(255, 255, 255, 0.25)',
                        }}
                      >
                        {course.classAverage !== null ? `Avg: ${course.classAverage}%` : 'New'}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <h3 className="text-base font-bold text-[var(--text-main)]">{course.title}</h3>

                        {/* Course Card Three-dot Menu */}
                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveCourseMenuId(activeCourseMenuId === course.id ? null : course.id);
                            }}
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                            title="Course options"
                            aria-label="Course options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {activeCourseMenuId === course.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 mt-1 w-44 rounded-xl shadow-2xl py-1 z-30"
                              style={{
                                backgroundColor: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                              }}
                            >
                              <button
                                onClick={() => handleOpenEditCourse(course)}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium hover:bg-[var(--primary-light)] text-left transition-colors cursor-pointer"
                                style={{ color: 'var(--text-main)' }}
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[var(--primary)]" />
                                <span>Edit Course</span>
                              </button>
                              <div className="h-px my-1" style={{ backgroundColor: 'var(--border-color)' }} />
                              <button
                                onClick={() => {
                                  setCourseToDelete(course);
                                  setDeleteError(null);
                                  setActiveCourseMenuId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-red-500 hover:bg-red-500/10 text-left transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                <span>Delete Course</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {course.description && (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2 mb-3 leading-relaxed">
                          {course.description}
                        </p>
                      )}

                      <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[var(--border-subtle)] my-3 text-center">
                        <div>
                          <div className="text-sm font-bold text-[var(--text-main)]">{course.enrollmentCount}</div>
                          <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Students</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--text-main)]">{course.materialCount}</div>
                          <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Materials</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--text-main)]">{course.quizCount}</div>
                          <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Quizzes</div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <Link
                        href={`/dashboard/courses/${course.id}`}
                        className="btn-primary w-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Open Workspace</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>

                      <div className="grid grid-cols-4 gap-1.5">
                        <Link
                          href={`/dashboard/courses/${course.id}?tab=materials`}
                          className="py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded text-[11px] font-medium text-center border border-[var(--border-color)] transition-colors"
                        >
                          Materials
                        </Link>
                        <Link
                          href={`/dashboard/courses/${course.id}?tab=assignments`}
                          className="py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded text-[11px] font-medium text-center border border-[var(--border-color)] transition-colors"
                        >
                          Tasks
                        </Link>
                        <Link
                          href={`/dashboard/teacher/students?course=${course.id}`}
                          className="py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded text-[11px] font-medium text-center border border-[var(--border-color)] transition-colors"
                        >
                          Roster
                        </Link>
                        <Link
                          href={`/dashboard/teacher/quizzes?course=${course.id}`}
                          className="py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded text-[11px] font-medium text-center border border-[var(--border-color)] transition-colors"
                        >
                          Quizzes
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SECTION: ASSIGNMENT TIMELINE & SUBMISSION PROGRESS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[var(--primary)]" />
                <span>Assignment Deadlines & Submission Progress</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Real-time tracking of coursework deadlines, submission rates, and recent student hand-ins.
              </p>
            </div>
            <Link
              href="/dashboard/teacher/assignments"
              className="text-xs text-[var(--primary)] hover:opacity-80 font-semibold flex items-center gap-1"
            >
              <span>Manage Assignments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {timeline.length === 0 ? (
            <div className="p-8 text-center app-card rounded-2xl text-xs text-[var(--text-muted)] space-y-2">
              <ClipboardList className="w-8 h-8 text-[var(--primary)] mx-auto opacity-50" />
              <p>No assignments created yet. Create assignments inside your courses to track submissions.</p>
              <Link
                href="/dashboard/teacher/assignments"
                className="btn-primary text-xs font-semibold inline-flex items-center gap-1.5 mt-1"
              >
                <span>Create Assignment</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {timeline.slice(0, 6).map((item) => {
                const subCount = item.submittedCount ?? 0;
                const total = item.totalEnrolled ?? 0;
                const percent = total > 0 ? Math.round((subCount / total) * 100) : 0;

                return (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl app-card space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]/30">
                          {item.courseCode}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            item.timelineStatus === 'Overdue'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                              : item.timelineStatus === 'Completed'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]/30'
                          }`}
                        >
                          {item.timelineStatus}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-[var(--text-main)] line-clamp-1">{item.title}</h3>

                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <Clock className="w-3.5 h-3.5 text-[var(--primary)] flex-shrink-0" />
                        <span className="truncate">Due: {item.deadlineFormatted}</span>
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)]">{item.countdown}</p>
                    </div>

                    {/* Submission Progress Bar */}
                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--text-muted)]">Handed in</span>
                        <span className="font-semibold text-[var(--text-main)]">
                          {subCount} / {total} ({percent}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--primary)] transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <Link
                          href={`/dashboard/courses/${item.courseId}?tab=assignments`}
                          className="text-xs text-[var(--primary)] hover:opacity-80 font-semibold"
                        >
                          Track Submissions →
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 3: WEAK-TOPIC ANALYTICS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Class Weak Topics & Struggling Concepts</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Automatically identified from student answers across all course quiz submissions.
              </p>
            </div>
            <Link
              href="/dashboard/teacher/analytics"
              className="text-xs text-[var(--primary)] hover:opacity-80 font-semibold flex items-center gap-1"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {weakTopics.length === 0 ? (
            <div className="p-8 text-center app-card rounded-2xl text-xs text-[var(--text-muted)] space-y-2">
              <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto" />
              <p>No weak topics detected. Either students are scoring above 60% or quizzes have not been attempted yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {weakTopics.map((topic, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl app-card space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      Accuracy: {topic.accuracyRate}%
                    </span>
                    <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                      {topic.affectedStudentsCount} student{topic.affectedStudentsCount === 1 ? '' : 's'} struggling
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-main)] leading-snug">{topic.topic}</h3>
                    <div className="text-xs text-[var(--primary)] flex items-center gap-1.5 mt-1">
                      <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">Source PDF: {topic.materialFileName}</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                      <span>Concept Mastery</span>
                      <span>{topic.accuracyRate}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          topic.accuracyRate < 50
                            ? 'bg-rose-500'
                            : topic.accuracyRate < 70
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(5, topic.accuracyRate)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] flex justify-between">
                      <span>{topic.incorrectCount} mistakes out of {topic.totalAnswers} answers</span>
                      <span>Quiz: {topic.quizTitle}</span>
                    </div>
                  </div>

                  {/* Inspect questions button */}
                  <button
                    onClick={() => setSelectedTopic(topic)}
                    className="w-full py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-lg text-xs font-medium border border-[var(--border-color)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect Struggled Questions ({topic.sampleQuestions.length})</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SECTION 4: STUDENT ROSTER & PERFORMANCE */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--primary)]" />
                <span>Enrolled Students Performance ({students.length})</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Real-time tracking of student attempts, average scores, and attention alerts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search box */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter by name..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="pl-8 pr-3 py-1 app-input text-xs w-44"
                />
              </div>

              {/* Status tabs */}
              <div className="flex rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-color)] p-0.5 text-xs">
                <button
                  onClick={() => setStudentFilter('ALL')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    studentFilter === 'ALL' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  All ({students.length})
                </button>
                <button
                  onClick={() => setStudentFilter('NEEDS_SUPPORT')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    studentFilter === 'NEEDS_SUPPORT' ? 'bg-rose-600 text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Needs Attention ({summary.studentsNeedingSupportCount})
                </button>
                <button
                  onClick={() => setStudentFilter('GOOD')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    studentFilter === 'GOOD' ? 'bg-emerald-600 text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  Good (
                  {students.filter((s) => s.status === 'GOOD').length})
                </button>
                <button
                  onClick={() => setStudentFilter('NO_ATTEMPTS')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    studentFilter === 'NO_ATTEMPTS' ? 'bg-gray-600 text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  No Attempts (
                  {students.filter((s) => s.status === 'NO_ATTEMPTS').length})
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl app-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-semibold bg-[var(--bg-subtle)]">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Courses</th>
                    <th className="py-3 px-4">Quiz Attempts</th>
                    <th className="py-3 px-4">Average Score</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                        No students match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-[var(--primary)] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                              {st.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-[var(--text-main)]">{st.name}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{st.email}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {st.courses?.map((c) => (
                              <span
                                key={c.courseId}
                                className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-color)]"
                              >
                                {c.courseCode}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-4 font-medium text-[var(--text-main)]">
                          {st.totalAttempts} attempt{st.totalAttempts === 1 ? '' : 's'}
                        </td>

                        <td className="py-3 px-4">
                          {st.averageScore !== null ? (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    st.averageScore < 60 ? 'bg-rose-500' : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${st.averageScore}%` }}
                                />
                              </div>
                              <span
                                className={`font-bold ${
                                  st.averageScore < 60 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {st.averageScore}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-[var(--text-subtle)] italic">No score yet</span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {st.status === 'GOOD' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                              On Track
                            </span>
                          )}
                          {st.status === 'NEEDS_SUPPORT' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1 w-max">
                              <AlertTriangle className="w-3 h-3 text-rose-500" />
                              <span>Needs Attention</span>
                            </span>
                          )}
                          {st.status === 'NO_ATTEMPTS' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-color)]">
                              No Attempts
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-[var(--text-muted)] text-[11px]">
                          {st.lastActivity ? new Date(st.lastActivity).toLocaleDateString() : 'N/A'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* SECTION 5: QUIZ RESULTS OVERVIEW */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>Class Quiz Results & Completion ({quizzes.length})</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Summary of attempts, average performance, and score distribution.
              </p>
            </div>
            <Link
              href="/dashboard/teacher/quizzes"
              className="text-xs text-[var(--primary)] hover:opacity-80 font-semibold flex items-center gap-1"
            >
              <span>Detailed Breakdown</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {quizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="p-5 rounded-2xl app-card flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider bg-[var(--primary-light)] text-[var(--primary)] border border-[var(--primary)]/30">
                      {quiz.courseCode}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{quiz.questionCount} Questions</span>
                  </div>

                  <h3 className="text-sm font-bold text-[var(--text-main)] mb-1.5">{quiz.title}</h3>
                  <div className="text-xs text-[var(--primary)] flex items-center gap-1 mb-3">
                    <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">Source: {quiz.materialFileName || quiz.topic}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-2 mb-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-muted)]">Total Submissions:</span>
                      <span className="font-bold text-[var(--text-main)]">{quiz.attemptsCount}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-muted)]">Class Average:</span>
                      <span className={`font-bold ${quiz.averageScore !== null && quiz.averageScore >= 60 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                        {quiz.averageScore !== null ? `${quiz.averageScore}%` : 'No attempts'}
                      </span>
                    </div>

                    {quiz.scoreDistribution && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                        <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">Score Spread</div>
                        <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
                          <div className="p-1 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            &lt;50%: {quiz.scoreDistribution.below50}
                          </div>
                          <div className="p-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            50-70%: {quiz.scoreDistribution.from50to70}
                          </div>
                          <div className="p-1 rounded bg-[var(--primary-light)] text-[var(--primary)]">
                            70-90%: {quiz.scoreDistribution.from70to90}
                          </div>
                          <div className="p-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            &gt;90%: {quiz.scoreDistribution.above90}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Link
                  href={`/dashboard/teacher/quizzes`}
                  className="w-full py-1.5 bg-[var(--bg-subtle)] hover:bg-[var(--primary-light)] text-[var(--text-secondary)] hover:text-[var(--primary)] rounded-lg text-xs font-semibold text-center border border-[var(--border-color)] transition-colors"
                >
                  View Question Breakdown →
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* WEAK TOPIC DETAIL MODAL */}
        {selectedTopic && (
          <div
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(4px)' }}
            className="fixed inset-0 flex items-center justify-center p-4 z-50"
          >
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
              className="border rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div
                style={{ borderColor: 'var(--border-color)' }}
                className="flex items-center justify-between pb-3 border-b"
              >
                <div>
                  <span className="text-xs font-bold text-amber-500 dark:text-amber-400 uppercase tracking-wider">Struggled Concept</span>
                  <h3 style={{ color: 'var(--text-main)' }} className="text-base font-bold mt-0.5">{selectedTopic.topic}</h3>
                  <p style={{ color: 'var(--text-muted)' }} className="text-xs">PDF: {selectedTopic.materialFileName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTopic(null)}
                  style={{ color: 'var(--text-muted)' }}
                  className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.08)',
                  borderColor: 'rgba(245, 158, 11, 0.25)',
                }}
                className="p-3 rounded-xl border text-xs text-amber-700 dark:text-amber-300"
              >
                <strong>Concept Diagnostic:</strong> {selectedTopic.incorrectCount} incorrect responses out of {selectedTopic.totalAnswers} student answers ({selectedTopic.accuracyRate}% accuracy). Below are the questions where students faced difficulty:
              </div>

              <div className="space-y-3">
                {selectedTopic.sampleQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                    className="p-4 rounded-xl border space-y-2"
                  >
                    <div className="flex justify-between items-start text-xs" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-bold" style={{ color: 'var(--text-main)' }}>Question {idx + 1}</span>
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">{q.incorrectCount} student mistake(s)</span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)' }} className="text-xs leading-relaxed">{q.text}</p>
                    {q.pageReference && (
                      <div className="text-[11px] font-medium" style={{ color: 'var(--primary)' }}>
                        Referenced in lecture on Page {q.pageReference}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ borderColor: 'var(--border-color)' }} className="pt-3 border-t flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedTopic(null)}
                  className="btn-primary"
                >
                  Close Diagnostic
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CREATE COURSE MODAL */}
        {showCreateModal && (
          <div
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(4px)' }}
            className="fixed inset-0 flex items-center justify-center p-4 z-50"
          >
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
              className="border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            >
              <div
                style={{ borderColor: 'var(--border-color)' }}
                className="flex items-center justify-between pb-3 border-b"
              >
                <h3 style={{ color: 'var(--text-main)' }} className="text-base font-bold">Create New Course</h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ color: 'var(--text-muted)' }}
                  className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateCourse} className="space-y-4">
                <div>
                  <label style={{ color: 'var(--text-muted)' }} className="block text-xs font-semibold mb-1 uppercase tracking-wider">
                    Course Code (Unique)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CS401 or CCSET301"
                    value={courseForm.code}
                    onChange={(e) => setCourseForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    className="app-input uppercase tracking-wider font-mono text-xs"
                  />
                </div>

                <div>
                  <label style={{ color: 'var(--text-muted)' }} className="block text-xs font-semibold mb-1 uppercase tracking-wider">
                    Course Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Advanced Operating Systems"
                    value={courseForm.title}
                    onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
                    className="app-input text-xs"
                  />
                </div>

                <div>
                  <label style={{ color: 'var(--text-muted)' }} className="block text-xs font-semibold mb-1 uppercase tracking-wider">
                    Description (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Brief description of course syllabus..."
                    value={courseForm.description}
                    onChange={(e) => setCourseForm((p) => ({ ...p, description: e.target.value }))}
                    className="app-textarea text-xs"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary text-xs"
                  >
                    Create Course
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* EDIT COURSE MODAL */}
        {courseToEdit && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div
              className="w-full max-w-md app-card rounded-2xl p-6 shadow-2xl space-y-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
                    <Edit3 className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold" style={{ color: 'var(--text-main)' }}>Edit Course</h3>
                </div>
                <button
                  onClick={() => setCourseToEdit(null)}
                  className="p-1.5 rounded-lg transition-colors cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {editError && (
                <div className="p-3 rounded-lg text-xs bg-red-950/40 border border-red-800/50 text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{editError}</span>
                </div>
              )}

              <form onSubmit={handleSaveEditedCourse} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                    Course Code <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CS401"
                    value={editCourseForm.code}
                    onChange={(e) => setEditCourseForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    disabled={editLoading}
                    className="w-full px-3 py-2 rounded-lg text-xs uppercase font-mono font-medium focus:outline-none focus:border-indigo-500"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                    Course Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Advanced Operating Systems"
                    value={editCourseForm.title}
                    onChange={(e) => setEditCourseForm((p) => ({ ...p, title: e.target.value }))}
                    disabled={editLoading}
                    className="w-full px-3 py-2 rounded-lg text-xs font-medium focus:outline-none focus:border-indigo-500"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                    Description & Syllabus (Optional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Brief description of course syllabus..."
                    value={editCourseForm.description}
                    onChange={(e) => setEditCourseForm((p) => ({ ...p, description: e.target.value }))}
                    disabled={editLoading}
                    className="w-full px-3 py-2 rounded-lg text-xs resize-none focus:outline-none focus:border-indigo-500 leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => setCourseToEdit(null)}
                    disabled={editLoading}
                    className="px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/20 cursor-pointer"
                  >
                    {editLoading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Changes</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE COURSE CONFIRMATION MODAL */}
        {courseToDelete && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div
              className="w-full max-w-md app-card rounded-2xl p-6 shadow-2xl space-y-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-red-500/10 text-red-400 shrink-0">
                  <AlertTriangle className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-red-400">Delete Course</h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Permanent action: All materials and student records will be removed.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div className="p-3 rounded-lg text-xs bg-red-950/40 border border-red-800/50 text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{deleteError}</span>
                </div>
              )}

              <div
                className="p-3.5 rounded-xl text-xs space-y-2 border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
              >
                <p style={{ color: 'var(--text-main)' }}>
                  Are you sure you want to delete <strong className="font-semibold" style={{ color: 'var(--text-main)' }}>{courseToDelete.title}</strong>{' '}
                  (<span className="font-mono text-indigo-400 font-bold">{courseToDelete.code}</span>)?
                </p>
                <div className="pt-2 border-t text-[11px] space-y-1" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
                  <p className="font-semibold text-red-400">This will permanently delete:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>All materials & AI lecture embeddings</li>
                    <li>All quizzes and student attempt records</li>
                    <li>All course enrollments</li>
                  </ul>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCourseToDelete(null)}
                  disabled={deleteLoading}
                  className="px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-main)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteCourse}
                  disabled={deleteLoading}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-red-600/20 cursor-pointer"
                >
                  {deleteLoading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Course</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
