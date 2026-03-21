"use client";

export default function ReviewError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-gray-50">
      <div className="bg-white border border-red-200 rounded-2xl p-6 max-w-lg w-full shadow-sm">
        <h2 className="font-semibold text-red-700 mb-3">Something went wrong</h2>
        <p className="text-sm font-mono text-red-600 break-all bg-red-50 rounded-lg p-3 mb-3">
          {error.message || "Unknown error"}
        </p>
        {error.stack && (
          <pre className="text-xs text-gray-500 overflow-auto max-h-48 bg-gray-50 rounded-lg p-3 mb-4 whitespace-pre-wrap">
            {error.stack}
          </pre>
        )}
        <div className="flex gap-3">
          <button
            onClick={reset}
            className="text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Try again
          </button>
          <a href="/" className="text-sm text-gray-500 px-4 py-2 hover:underline">
            ← Go home
          </a>
        </div>
      </div>
    </div>
  );
}
