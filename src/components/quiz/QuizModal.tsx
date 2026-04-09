"use client";

/**
 * ZEDU – QuizModal Component
 *
 * Supports:
 *  - MCQ, True/False, and Short Answer question types
 *  - Animated transitions (Framer Motion)
 *  - Progress bar
 *  - Hint and Feedback sections
 *  - Guest Mode: stores results locally in Dexie until the student logs in
 *
 * State machine:
 *   idle → loading → question ⇄ hint → feedback → [next question | review] → completed
 */

import React, { useCallback, useEffect, useReducer } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  X,
  XCircle,
} from "lucide-react";
import type {
  Assignment,
  Question,
  QuizAnswer,
  QuizSession,
  QuizState,
} from "@/types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface QuizModalProps {
  assignment: Assignment;
  /** If undefined the quiz runs in Guest Mode */
  studentId?: string;
  onClose: () => void;
  onComplete?: (session: QuizSession) => void;
}

interface QuizModalState {
  uiState: QuizState;
  currentIndex: number;
  answers: QuizAnswer[];
  showHint: boolean;
  showFeedback: boolean;
  selectedValue: string;
  session: QuizSession | null;
}

type QuizAction =
  | { type: "START" }
  | { type: "SELECT_ANSWER"; value: string }
  | { type: "SUBMIT_ANSWER"; question: Question }
  | { type: "TOGGLE_HINT" }
  | { type: "NEXT_QUESTION" }
  | { type: "SHOW_REVIEW" }
  | { type: "COMPLETE" };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return Math.random().toString(36).slice(2, 11);
}

function checkAnswer(question: Question, value: string): boolean {
  if (!question.correctAnswer) return false;
  return (
    value.trim().toLowerCase() ===
    question.correctAnswer.trim().toLowerCase()
  );
}

function calculateScore(questions: Question[], answers: QuizAnswer[]): number {
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  if (totalMarks === 0) return 0;
  const earned = answers.reduce((sum, ans) => {
    const q = questions.find((q) => q.id === ans.questionId);
    if (!q || !ans.isCorrect) return sum;
    return sum + q.marks;
  }, 0);
  return Math.round((earned / totalMarks) * 100);
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

function quizReducer(
  state: QuizModalState,
  action: QuizAction
): QuizModalState {
  switch (action.type) {
    case "START":
      return { ...state, uiState: "question" };

    case "SELECT_ANSWER":
      return { ...state, selectedValue: action.value, showFeedback: false };

    case "SUBMIT_ANSWER": {
      const isCorrect = checkAnswer(action.question, state.selectedValue);
      const newAnswer: QuizAnswer = {
        questionId: action.question.id,
        value: state.selectedValue,
        isCorrect,
        answeredAt: Date.now(),
      };
      return {
        ...state,
        answers: [...state.answers, newAnswer],
        showFeedback: true,
        uiState: "feedback",
      };
    }

    case "TOGGLE_HINT":
      return {
        ...state,
        showHint: !state.showHint,
        uiState: state.showHint ? "question" : "hint",
      };

    case "NEXT_QUESTION":
      return {
        ...state,
        currentIndex: state.currentIndex + 1,
        selectedValue: "",
        showFeedback: false,
        showHint: false,
        uiState: "question",
      };

    case "SHOW_REVIEW":
      return { ...state, uiState: "review" };

    case "COMPLETE":
      return { ...state, uiState: "completed" };

    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Animation variants
// ---------------------------------------------------------------------------

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 400 : -400,
    opacity: 0,
  }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({
    x: direction < 0 ? 400 : -400,
    opacity: 0,
  }),
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ProgressBar({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="w-full">
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>
          Question {current} of {total}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-primary-600 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

function McqOptions({
  options,
  selected,
  onSelect,
  disabled,
}: {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-3">
      {options.map((opt) => (
        <button
          key={opt.value}
          disabled={disabled}
          onClick={() => onSelect(opt.value)}
          className={[
            "w-full text-left px-4 py-3 rounded-lg border-2 text-sm font-medium transition-colors",
            selected === opt.value
              ? "border-primary-600 bg-primary-50 text-primary-700"
              : "border-gray-200 hover:border-primary-300 hover:bg-gray-50",
            disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
          ].join(" ")}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function TrueFalseOptions({
  selected,
  onSelect,
  disabled,
}: {
  selected: string;
  onSelect: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex gap-4">
      {["True", "False"].map((v) => (
        <button
          key={v}
          disabled={disabled}
          onClick={() => onSelect(v.toLowerCase())}
          className={[
            "flex-1 py-3 rounded-lg border-2 text-sm font-semibold transition-colors",
            selected === v.toLowerCase()
              ? "border-primary-600 bg-primary-50 text-primary-700"
              : "border-gray-200 hover:border-primary-300",
            disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
          ].join(" ")}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

function ShortAnswerInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <textarea
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Type your answer here…"
      rows={3}
      className="w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-primary-500 disabled:opacity-70 disabled:cursor-not-allowed resize-none"
    />
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function QuizModal({
  assignment,
  studentId,
  onClose,
  onComplete,
}: QuizModalProps) {
  const questions: Question[] = assignment.questions ?? [];
  const isGuestMode = !studentId;

  const initialState: QuizModalState = {
    uiState: "idle",
    currentIndex: 0,
    answers: [],
    showHint: false,
    showFeedback: false,
    selectedValue: "",
    session: null,
  };

  const [state, dispatch] = useReducer(quizReducer, initialState);
  const directionRef = React.useRef(1);

  const currentQuestion = questions[state.currentIndex];
  const isLast = state.currentIndex === questions.length - 1;

  // Save session to Dexie when quiz completes (guest mode stores locally)
  useEffect(() => {
    if (state.uiState !== "completed") return;

    const score = calculateScore(questions, state.answers);
    const session: QuizSession = {
      id: generateId(),
      assignmentId: assignment.id,
      studentId,
      answers: state.answers,
      startedAt: Date.now() - state.answers.length * 30_000,
      completedAt: Date.now(),
      score,
    };

    if (isGuestMode) {
      import("@/lib/db")
        .then(({ getDb }) => {
          const db = getDb();
          return db.quizSessions.put(session);
        })
        .catch(console.error);
    }

    onComplete?.(session);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.uiState]);

  const handleSubmitAnswer = useCallback(() => {
    if (!currentQuestion || !state.selectedValue) return;
    dispatch({ type: "SUBMIT_ANSWER", question: currentQuestion });
  }, [currentQuestion, state.selectedValue]);

  const handleNext = useCallback(() => {
    directionRef.current = 1;
    if (isLast) {
      dispatch({ type: "SHOW_REVIEW" });
    } else {
      dispatch({ type: "NEXT_QUESTION" });
    }
  }, [isLast]);

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const renderOptions = () => {
    if (!currentQuestion) return null;
    const disabled = state.showFeedback;

    switch (currentQuestion.type) {
      case "MCQ":
        return (
          <McqOptions
            options={currentQuestion.options ?? []}
            selected={state.selectedValue}
            onSelect={(v) => dispatch({ type: "SELECT_ANSWER", value: v })}
            disabled={disabled}
          />
        );
      case "TRUE_FALSE":
        return (
          <TrueFalseOptions
            selected={state.selectedValue}
            onSelect={(v) => dispatch({ type: "SELECT_ANSWER", value: v })}
            disabled={disabled}
          />
        );
      case "SHORT_ANSWER":
        return (
          <ShortAnswerInput
            value={state.selectedValue}
            onChange={(v) => dispatch({ type: "SELECT_ANSWER", value: v })}
            disabled={disabled}
          />
        );
      default:
        return null;
    }
  };

  const renderFeedback = () => {
    if (!state.showFeedback || !currentQuestion) return null;
    const lastAnswer = state.answers[state.answers.length - 1];
    const isCorrect = lastAnswer?.isCorrect ?? false;

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={[
          "mt-4 p-4 rounded-lg flex items-start gap-3",
          isCorrect ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200",
        ].join(" ")}
      >
        {isCorrect ? (
          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
        ) : (
          <XCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
        )}
        <div>
          <p className={["text-sm font-semibold", isCorrect ? "text-green-700" : "text-red-700"].join(" ")}>
            {isCorrect ? "Correct!" : "Incorrect"}
          </p>
          {currentQuestion.feedback && (
            <p className="text-sm text-gray-600 mt-1">{currentQuestion.feedback}</p>
          )}
          {!isCorrect && currentQuestion.correctAnswer && (
            <p className="text-sm text-gray-500 mt-1">
              Correct answer:{" "}
              <span className="font-medium">{currentQuestion.correctAnswer}</span>
            </p>
          )}
        </div>
      </motion.div>
    );
  };

  const renderReview = () => {
    const score = calculateScore(questions, state.answers);
    return (
      <div className="space-y-4">
        <div className="text-center py-6">
          <p className="text-5xl font-bold text-primary-600">{score}%</p>
          <p className="text-gray-500 mt-2">
            {state.answers.filter((a) => a.isCorrect).length} /{" "}
            {questions.length} correct
          </p>
        </div>

        <div className="space-y-2">
          {questions.map((q, i) => {
            const ans = state.answers.find((a) => a.questionId === q.id);
            return (
              <div
                key={q.id}
                className={[
                  "flex items-center gap-3 p-3 rounded-lg border",
                  ans?.isCorrect
                    ? "border-green-200 bg-green-50"
                    : "border-red-200 bg-red-50",
                ].join(" ")}
              >
                {ans?.isCorrect ? (
                  <CheckCircle className="w-4 h-4 text-green-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span className="text-sm text-gray-700 line-clamp-1">
                  Q{i + 1}: {q.text}
                </span>
              </div>
            );
          })}
        </div>

        {isGuestMode && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-700">
            <HelpCircle className="w-4 h-4 inline mr-1" />
            You are in <strong>Guest Mode</strong>. Your results have been
            saved locally. Log in to sync your progress.
          </div>
        )}

        <button
          onClick={() => dispatch({ type: "COMPLETE" })}
          className="w-full bg-primary-600 hover:bg-primary-700 text-white py-3 rounded-lg font-medium transition-colors"
        >
          Finish
        </button>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // Main render
  // ---------------------------------------------------------------------------

  return (
    <div
      role="dialog"
      aria-modal
      aria-label={assignment.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">
              {isGuestMode ? "Guest Mode · " : ""}Quiz
            </p>
            <h2 className="text-base font-semibold text-gray-900 truncate">
              {assignment.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close quiz"
            className="ml-3 p-1.5 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {/* ---- IDLE ---- */}
          {state.uiState === "idle" && (
            <div className="text-center py-8 space-y-4">
              <p className="text-gray-600">
                {questions.length} question{questions.length !== 1 ? "s" : ""} ·{" "}
                {assignment.instructions ?? "Answer all questions to the best of your ability."}
              </p>
              <button
                onClick={() => dispatch({ type: "START" })}
                className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-lg font-medium transition-colors"
              >
                Start Quiz
              </button>
            </div>
          )}

          {/* ---- QUESTION / HINT / FEEDBACK ---- */}
          {(state.uiState === "question" ||
            state.uiState === "hint" ||
            state.uiState === "feedback") &&
            currentQuestion && (
              <>
                <ProgressBar
                  current={state.currentIndex + 1}
                  total={questions.length}
                />

                <AnimatePresence mode="wait" custom={directionRef.current}>
                  <motion.div
                    key={currentQuestion.id}
                    custom={directionRef.current}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="mt-5 space-y-4"
                  >
                    {/* Question text */}
                    <p className="text-gray-900 font-medium leading-relaxed">
                      {currentQuestion.text}
                    </p>

                    {/* Hint section */}
                    {currentQuestion.hint && (
                      <div>
                        <button
                          onClick={() => dispatch({ type: "TOGGLE_HINT" })}
                          className="flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-700 font-medium"
                        >
                          <Lightbulb className="w-4 h-4" />
                          {state.showHint ? "Hide hint" : "Show hint"}
                        </button>
                        <AnimatePresence>
                          {state.showHint && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                                {currentQuestion.hint}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* Answer options */}
                    {renderOptions()}

                    {/* Feedback */}
                    {renderFeedback()}

                    {/* Action buttons */}
                    <div className="flex justify-between items-center pt-2">
                      <span className="text-xs text-gray-400">
                        {currentQuestion.marks}{" "}
                        {currentQuestion.marks === 1 ? "mark" : "marks"}
                      </span>

                      {!state.showFeedback ? (
                        <button
                          onClick={handleSubmitAnswer}
                          disabled={!state.selectedValue}
                          className="bg-primary-600 hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
                        >
                          Submit
                        </button>
                      ) : (
                        <button
                          onClick={handleNext}
                          className="flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
                        >
                          {isLast ? "Review" : "Next"}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </>
            )}

          {/* ---- REVIEW ---- */}
          {state.uiState === "review" && renderReview()}

          {/* ---- COMPLETED ---- */}
          {state.uiState === "completed" && (
            <div className="text-center py-10 space-y-3">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
              <h3 className="text-xl font-bold text-gray-900">
                Quiz Completed!
              </h3>
              <p className="text-gray-500">
                Score:{" "}
                <span className="font-semibold text-primary-600">
                  {calculateScore(questions, state.answers)}%
                </span>
              </p>
              <button
                onClick={onClose}
                className="mt-4 bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-lg font-medium transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default QuizModal;
