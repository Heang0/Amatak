export default function AdminLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-56 bg-gray-200 dark:bg-white/10 rounded-xl" />
        <div className="h-4 w-80 bg-gray-100 dark:bg-white/5 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-[#111111] p-6 border border-gray-200/80 dark:border-white/10 rounded-xl shadow-sm dark:shadow-none space-y-3"
          >
            <div className="h-4 w-24 bg-gray-200 dark:bg-white/10 rounded-xl" />
            <div className="h-8 w-20 bg-gray-200 dark:bg-white/10 rounded-xl" />
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-[#121212] border border-gray-200/80 dark:border-white/10 rounded-xl p-6 space-y-4">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-12 w-full bg-gray-100 dark:bg-white/5 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
