'use client';
import React from 'react';
import Link from 'next/link';
import { CourseWithMeta } from '@/lib/api';
import CoursePatternBanner from './CoursePatternBanner';
import {
  FileText,
  CheckSquare,
  ArrowRight,
  User,
} from 'lucide-react';

interface StudentCourseCardProps {
  course: CourseWithMeta;
}

export default function StudentCourseCard({ course }: StudentCourseCardProps) {
  const progressPct = course.progress !== undefined ? course.progress : 0;
  const materialsCount = course._count?.materials ?? (course.materials?.length || 0);
  const quizzesCount = course._count?.quizzes ?? 0;

  return (
    <Link
      href={`/dashboard/courses/${course.id}`}
      style={{ textDecoration: 'none' }}
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 flex flex-col group cursor-pointer block"
    >
      {/* 1. TOP GEOMETRIC ARTWORK BANNER */}
      <div className="relative h-28 sm:h-32 w-full overflow-hidden">
        <CoursePatternBanner
          courseId={course.id}
          courseCode={course.code}
          title={course.title}
        />

        {/* Floating Badges overlaying banner */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 pointer-events-none">
          {/* Course Code Pill */}
          <span className="backdrop-blur-md bg-black/40 text-white font-mono text-xs px-2.5 py-1 rounded-md border border-white/10 shadow-sm">
            {course.code}
          </span>

          {/* Role Pill */}
          <span className="backdrop-blur-md bg-black/40 text-white font-mono text-xs px-2.5 py-1 rounded-md border border-white/10 shadow-sm">
            {course.myRoleInCourse}
          </span>
        </div>
      </div>

      {/* 2. CARD CONTENT BODY */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Course Title */}
          <h3 className="text-base font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {course.title}
          </h3>

          {/* Instructor line */}
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
            <User className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
            <span className="truncate">{course.professor || 'Faculty Instructor'}</span>
          </div>

          {/* Course Description */}
          {course.description && (
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-2 leading-relaxed">
              {course.description}
            </p>
          )}
        </div>

        {/* 3. CARD FOOTER: PROGRESS & STATS */}
        <div className="mt-4">
          {/* Progress Bar & Label */}
          <div>
            <div className="flex justify-between items-baseline text-xs mb-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Syllabus Completion</span>
              <span className="text-xs font-bold font-mono text-slate-700 dark:text-slate-300">{progressPct}%</span>
            </div>
            <div className="bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden mt-1">
              <div
                style={{ width: `${progressPct}%` }}
                className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-500"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3 mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5" title="Course Materials">
                <FileText className="w-3.5 h-3.5 opacity-70" />
                <span className="font-mono text-[11px]">{materialsCount}</span>
                <span className="text-[11px]">{materialsCount === 1 ? 'doc' : 'docs'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5" title="Practice Quizzes">
                <CheckSquare className="w-3.5 h-3.5 opacity-70" />
                <span className="font-mono text-[11px]">{quizzesCount}</span>
                <span className="text-[11px]">{quizzesCount === 1 ? 'quiz' : 'quizzes'}</span>
              </span>
            </div>

            <div className="font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 group-hover:translate-x-0.5 transition-transform flex-shrink-0">
              <span>Enter</span>
              <ArrowRight className="w-3 h-3" />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
