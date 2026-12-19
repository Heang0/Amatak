export default function ProductLoading() {
  return (
    <div className="min-h-[70vh] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 aspect-square bg-gray-200 dark:bg-white/10 rounded-3xl" />
        <div className="lg:col-span-6 space-y-5">
          <div className="h-9 w-3/4 bg-gray-200 dark:bg-white/10 rounded" />
          <div className="h-7 w-1/3 bg-gray-200 dark:bg-white/10 rounded" />
          <div className="h-14 w-full bg-gray-200 dark:bg-white/10 rounded-2xl" />
          <div className="h-14 w-full bg-gray-200 dark:bg-white/10 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
